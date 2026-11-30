import path from 'path';
import fs from "fs";
import sharp from 'sharp';
import Media from 'lib/models/basic/Media';
import { v4 as uuidv4 } from 'uuid';
import { type File } from 'formidable';
import mongoose, { isValidObjectId, Model, Types } from 'mongoose';
import { NextApiRequest, NextApiResponse } from 'next';
import MediaHub, { MediaHubDoc } from 'lib/models/basic/MediaHub';
import { createApiHandler } from '../apiHandler';
import { APIHandlers } from '../../../lib/server/middleware';
import { buildFilterQuery } from 'lib/server/plugins/buildFilterQuery';
import type { File as FormidableFile } from "formidable";
import { AnyModel } from 'lib/models';
import { safeParse, sanitizeText } from 'lib/services/dataService';
import { logError } from 'lib/services/errorService';
import { syncMediaHub, uploadMedia } from 'lib/services/mediaService';

interface ExtendedRequest extends NextApiRequest {
  file?: File;
  files?: { [key: string]: File | File[] };
}

export async function get_filtered_media(req: NextApiRequest, res: NextApiResponse) {
  try {
    const { filters = {}, page = 0, limit = 10 } = req.body || {};
    const { matchQuery, skip, limit: safeLimit } = buildFilterQuery(filters, { page, limit, defaultLimit: 10, maxLimit: 100, searchableFields: ["path"] });
    const total = await Media.countDocuments(matchQuery);

    const data = await Media.find(matchQuery).populate('user_id').skip(skip).limit(safeLimit).sort({ createdAt: -1 });
    return res.status(200).json({ message: 'Fetched all Media', data, pagination: { total, page, limit: safeLimit, pages: Math.ceil(total / safeLimit) } })

  } catch (error) { await logError(error, { function: "get_filtered_media", payload: req.body }); }
}

export async function get_all_media(req: NextApiRequest, res: NextApiResponse) {
  try {
    const { seller_id, mediaLimit } = req.body;
    const filter: any = {};
    if (seller_id && seller_id !== "null" && mongoose.isValidObjectId(seller_id)) {
      filter.user_id = new mongoose.Types.ObjectId(seller_id as string);
    }

    const data = await Media.find(filter).populate('user_id').sort({ createdAt: -1 }).limit(mediaLimit).exec();
    return res.status(200).json({ message: 'Fetched all Media', data })

  } catch (error) { await logError(error, { function: "get_all_media", payload: req.body }); }
}

export async function get_single_media(req: NextApiRequest, res: NextApiResponse){
  try{
    const id = (req.method === "GET" ? req.query.id : req.body.id) as string;
    if (!id || !Types.ObjectId.isValid(id)) { return res.status(400).json({ message: 'Invalid or missing ID' }); }
    
    const data = await Media.findById(id).populate('user_id').exec();
    if(!data) { return res.status(404).json({message:`Media meta with ID ${id} not found`}); }
    
    return res.status(200).json({ message: '✅ Single Entry Fetched', data });
  }catch (error) { await logError(error, { function: "get_single_media", payload: req.body }); }
};

export async function create_update_media(req: ExtendedRequest, res: NextApiResponse) { 
  try {
    const data = req.body;  
    if (!data?.alt) { return res.status(400).json({ message: 'Required fields missing' }); }

    const modelId = typeof data._id === 'string' || data._id instanceof Types.ObjectId ? data._id : null;

    let media_id: string | null = null;
    if (data._id && isValidObjectId(data._id)) { media_id = data._id; }
    const file = Array.isArray(req.files?.image) ? req.files.image[0] : req.files?.image;
    
    if (file) {
      await uploadMedia({ file, name: data.alt, pathType: data.path, media_id: media_id ?? null, user_id:data.user_id });
    }else if(media_id){
      await Media.findByIdAndUpdate(
        media_id,
        { alt: data.alt },
        { new: true }
      );
    }

    const entry = await Media.findById(media_id).exec();
    
    return res.status(201).json({ message: '✅ Entry created successfully', data: entry });
  } catch (error) { await logError(error, { function: "create_update_media", payload: req.body }); }
}

export async function create_update_media_library(req: ExtendedRequest, res: NextApiResponse) { 
  try {
    if (req.method !== "POST") { return res.status(405).json({ message: "Method Not Allowed" }); }

    const data = req.body;
    const files = Array.isArray(req.files?.["images[]"]) ? req.files?.["images[]"] : req.files?.image ? [req.files.image] : [];
    if (!files.length) { return res.status(400).json({ message: "No files uploaded" }); }

    const results: any[] = [];

    for (const file of files) {
      const media_id = data._id && isValidObjectId(data._id) ? data._id : null;
      const uploaded = await uploadMedia({ file, name: 'Image', pathType: data.module, media_id, user_id: data.user_id });
      results.push(uploaded);
    }

    return res.status(201).json({ message: "✅ Files uploaded successfully", data: results });
  } catch (error) { await logError(error, { function: "create_update_media_library", payload: req.body }); return res.status(500).json({ message: "Server error", error });}
}

export async function get_selected_media(req: ExtendedRequest, res: NextApiResponse) { 
  try {
    let { module, module_id } = req.body;
    if( !module || !module_id ){ return res.status(200).json({ message: "Module or ModuleId Not Found", data: true }); }

    const hubData = await MediaHub.find({ module, module_id, status: true }).populate({ path: "media_id", model: "Media" }).sort({ displayOrder: 1, createdAt: -1 }).lean<MediaHubDoc[]>().exec();
    const media = hubData.map((item: { media_id?: any }) => item.media_id).filter(Boolean);
    return res.status(200).json({ message: "Media fetched successfully", data: media });    
  } catch (error) { await logError(error, { function: "get_selected_media", payload: req.body }); return res.status(500).json({ message: "Server error", error });}
}

export async function downloadFile(req: NextApiRequest, res: NextApiResponse) {
  try {
    let { filePath } = req.body;

    if (!filePath || Array.isArray(filePath)) {
      return res.status(400).json({ message: "Invalid file path" });
    }

    // 🧹 Clean filePath — remove leading slashes or backslashes
    filePath = filePath.replace(/^[/\\]+/, "");

    const baseDir = path.join(process.cwd(), "private");
    const resolvedPath = path.join(baseDir, filePath);

    if (!resolvedPath.startsWith(baseDir)) {
      return res.status(403).json({ message: "Access denied" });
    }

    if (!fs.existsSync(resolvedPath)) {
      return res.status(404).json({ message: "File not found" });
    }

    const fileBuffer = fs.readFileSync(resolvedPath);
    const base64 = Buffer.from(fileBuffer).toString("base64");
    const filename = path.basename(resolvedPath);
    const mimetype = "application/octet-stream";

    return res.status(200).json({
      message: "File ready for download",
      data: { base64, filename, mimetype },
    });
  } catch (error) {
    console.error("❌ Download error:", error);
    return res.status(500).json({ message: "Internal server error" });
  }
}

export async function attach_media(req: NextApiRequest, res: NextApiResponse) {
  try {
    const data = req.body;
    if (!data.module || !data.module_id) { 
      return res.status(200).json({ message: "Module or ModuleId Not Found", data: true }); 
    }

    const parsedMedia = safeParse(data.mediaArray || []);
    const mediaArray: string[] = parsedMedia.map((id: any) => id.toString());

    await syncMediaHub({ module: data.module, module_id: data.module_id, mediaArray });

    return res.status(200).json({ message: "Media Updated", data: true });
  } catch (error) { 
    await logError(error, { function: "attach_media", payload: req.body }); 
    return res.status(500).json({ message: "Internal Server Error", data: false });
  }
}

export async function detach_media(req: NextApiRequest, res: NextApiResponse) {
  try {
    const data = req.body;
    if (!data.module || !data.module_id) { 
      return res.status(200).json({ message: "Module or ModuleId Not Found", data: true }); 
    }

    const parsedMedia = safeParse(data.mediaArray || []);
    const mediaArray: string[] = parsedMedia.map((id: any) => id.toString());

    await syncMediaHub({ module: data.module, module_id: data.module_id, mediaArray });

    return res.status(200).json({ message: "Media Updated", data: true });
  } catch (error) { 
    // Fixed log function name to match detach_media
    await logError(error, { function: "detach_media", payload: req.body }); 
    return res.status(500).json({ message: "Internal Server Error", data: false });
  }
}

export async function attach_media_to_module(req: NextApiRequest, res: NextApiResponse) {
  try {
    const { module, module_id } = req.body;
    const rawMediaIds = typeof req.body.media_ids === "string" 
      ? safeParse(req.body.media_ids) 
      : req.body.media_ids;

    if (!module || !module_id || !Array.isArray(rawMediaIds)) { 
      console.warn("⚠️ [DEBUG] Validation failed: Missing module, module_id, or media_ids is not an array");
      return res.status(400).json({ message: "module, module_id and media_ids[] are required" }); 
    }

    const objectModuleId = typeof module_id === "string" ? new Types.ObjectId(module_id) : module_id;

    const mediaIds = rawMediaIds.map((id: string) => {
      const converted = typeof id === "string" ? new Types.ObjectId(id) : id;
      return converted;
    });

    const deleteResult = await MediaHub.deleteMany({
      module,
      module_id: objectModuleId,
      media_id: { $nin: mediaIds },
    });
    
    const upsertResults = await Promise.all(
      mediaIds.map((mediaId, index) => {
        return MediaHub.findOneAndUpdate(
          {
            module,
            module_id: objectModuleId,
            media_id: mediaId,
          },
          {
            $set: {
              status: true,
              primary: index === 0,
              displayOrder: index + 1,
              updatedAt: new Date(),
            },
            $setOnInsert: {
              createdAt: new Date(),
            },
          },
          { upsert: true, new: true, runValidators: true }
        );
      })
    );
    return res.status(200).json({ message: 'Media Attached to Module', data: true });
  } catch (error) { await logError(error, { function: "attach_media_to_module", payload: req.body }); }
}

export async function detach_media_to_module(req: NextApiRequest, res: NextApiResponse) {
  try {
    const { module, module_id } = req.body;
    if (!module || !module_id ) { return res.status(400).json({ message: "module, module_id are required" }); }

    const objectModuleId = typeof module_id === "string" ? new Types.ObjectId(module_id) : module_id;
    await MediaHub.deleteMany({ module, module_id: objectModuleId });

    return res.status(200).json({ message: 'Media Detached to Module', data: true })
  } catch (error) { await logError(error, { function: "get_filtered_video", payload: req.body }); }
}

export async function detach_single_media_to_module(req: NextApiRequest, res: NextApiResponse) {
  try {
    const { module, module_id, media_id } = req.body;
    if (!module || !module_id ) { return res.status(400).json({ message: "module, module_id and mdeia_id are required" }); }

    const objectModuleId = typeof module_id === "string" ? new Types.ObjectId(module_id) : module_id;
    await MediaHub.deleteMany({ module, module_id: objectModuleId, media_id });

    return res.status(200).json({ message: 'Media Detached to Module', data: true })
  } catch (error) { await logError(error, { function: "get_filtered_video", payload: req.body }); }
}

export const deleteLocalFile = async (filePath: string) => {
  try {
    if (!filePath) return;

    const absolutePath = path.isAbsolute(filePath)? path.join(process.cwd(), filePath) : path.join(process.cwd(), filePath);

    if (fs.existsSync(absolutePath)) {
      fs.unlinkSync(absolutePath);
    }

  } catch (error) {
    console.error("❌ File delete failed:", error);
  }
};

export const functions: APIHandlers = {
  get_all_media : { middlewares: [ "checkUserId" ] },
  get_filtered_media : { middlewares: [ "checkUserId", "checkPostMethod" ] },
  get_single_media : { middlewares: [ "checkUserId", "checkPostMethod" ] },
  create_update_media : { middlewares: [ "checkUserId", "checkPostMethod" ] },
  create_update_media_library : { middlewares: [ "checkUserId", "checkPostMethod" ] },
  get_selected_media : { middlewares: [ "checkUserId", "checkPostMethod" ] },
  attach_media : { middlewares: [ "checkUserId", "checkPostMethod" ] },
  detach_media : { middlewares: [ "checkUserId", "checkPostMethod" ] },
  downloadFile : { middlewares: [ "checkPostMethod" ] },

  attach_media_to_module : { middlewares: [ "checkUserId", "checkPostMethod" ] },
  detach_media_to_module : { middlewares: [ "checkUserId", "checkPostMethod" ] },
  detach_single_media_to_module : { middlewares: [ "checkUserId", "checkPostMethod" ] },
}

export const mediaHandlers = {
  get_all_media,
  get_filtered_media,
  get_single_media,
  create_update_media,
  create_update_media_library,
  get_selected_media,
  attach_media,
  detach_media,
  downloadFile,

  attach_media_to_module,
  detach_media_to_module,
  detach_single_media_to_module,
};

export const config = { api: { bodyParser: false } };
export default createApiHandler(functions, mediaHandlers);