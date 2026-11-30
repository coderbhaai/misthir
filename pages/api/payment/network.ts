import { isValidObjectId, Types } from 'mongoose';
import { createApiHandler, ExtendedRequest } from '../apiHandler';
import { NextApiRequest, NextApiResponse } from 'next';
import { APIHandlers } from 'lib/server/middleware';
import { logError } from 'lib/services/errorService';
import Network from 'lib/models/network/Network';
import { buildFilterQuery } from 'lib/server/plugins/buildFilterQuery';
import { getUserIdFromToken, resolveUserId } from 'lib/services/authService';
import Occasion from 'lib/models/network/Occasion';
import { uploadMedia } from 'lib/services/mediaService';
import { checkNullValue, ensurePivotEntry, numberOrDefault, safeParse } from 'lib/services/dataService';
import UserNetwork from 'lib/models/network/UserNetwork';
import UserNetworkOccasion from 'lib/models/network/UserNetworkOccasion';

// Network
export async function get_filtered_network(
  req: ExtendedRequest,
  res: NextApiResponse
) {
  try {
    const { filters = {}, page = 0, limit = 10 } = req.body || {};
    const pageNum = Math.max(Number(page ?? 0), 0);
    const limitNum = Math.min(Math.max(Number(limit ?? 10), 1), 100);

    const { user_id: filterUserId, ...restFilters } = filters;
    const effectiveFilters: Record<string, any> = { ...restFilters };

    let targetUserObjectId: Types.ObjectId | null = null;

    if (filterUserId) {
      if (!isValidObjectId(filterUserId)) {
        return res.status(400).json({ message: "❌ Invalid user_id filter" });
      }

      targetUserObjectId = new Types.ObjectId(filterUserId);

      const mappedRows = await UserNetwork.find({ user_id: targetUserObjectId })
        .select("network_id")
        .lean<{ network_id: Types.ObjectId }[]>();

      const mappedNetworkIds = mappedRows
        .map((row) => row.network_id)
        .filter((id): id is Types.ObjectId => Boolean(id));

      if (mappedNetworkIds.length === 0) {
        return res.status(200).json({
          message: "Fetched all Networks",
          data: [],
          pagination: { total: 0, page: pageNum, limit: limitNum, pages: 0 },
        });
      }

      effectiveFilters._id = { $in: mappedNetworkIds };
    }

    const { matchQuery, skip, limit: safeLimit } = buildFilterQuery(
      effectiveFilters,
      {
        page: pageNum,
        limit: limitNum,
        defaultLimit: 10,
        maxLimit: 100,
        searchableFields: ["name", "email", "phone"],
      }
    );

    const occasionMatch = targetUserObjectId
      ? { user_id: targetUserObjectId }
      : {};

    const total = await Network.countDocuments(matchQuery);

    const networks = await Network.find(matchQuery)
      .populate([
        {
          path: "occasions",
          match: occasionMatch,
          options: { sort: { date: 1 } },
          populate: { path: "occasion_id", select: "name slug media_id" },
        },
      ])
      .skip(skip)
      .limit(safeLimit)
      .sort({ createdAt: -1 })
      .lean();

    const networkIds = networks.map((n: any) => n._id);

    const links = await UserNetwork.find({ network_id: { $in: networkIds } })
      .populate([{ path: "user_id" }])
      .lean();

    const usersByNetwork = new Map<string, any[]>();
    for (const link of links as any[]) {
      const key = String(link.network_id);
      const userObj =
        link.user_id && typeof link.user_id === "object"
          ? {
              ...link.user_id,
              nickname: link.nickname,
              relationship: link.relationship,
            }
          : null;

      if (userObj) {
        const list = usersByNetwork.get(key) || [];
        const alreadyAdded = list.some(
          (u) => String(u._id) === String(userObj._id)
        );
        if (!alreadyAdded) {
          list.push(userObj);
        }
        usersByNetwork.set(key, list);
      }
    }

    const data = networks.map((net: any) => ({
      ...net,
      users: usersByNetwork.get(String(net._id)) || [],
    }));

    return res.status(200).json({
      message: "Fetched all Networks",
      data,
      pagination: {
        total,
        page: pageNum,
        limit: safeLimit,
        pages: Math.ceil(total / safeLimit),
      },
    });
  } catch (error) {
    return await logError(error, {
      function: "get_filtered_network",
      payload: req.body,
    });
  }
}

export async function get_single_network(req: NextApiRequest, res: NextApiResponse){
  try{
    const id = (req.method === 'GET' ? req.query.id : req.body.id) as string;
    if (!id || !Types.ObjectId.isValid(id)) { return res.status(400).json({ message: 'Invalid or missing ID' }); }  

    const user_id = await getUserIdFromToken(req);
    const occasionMatch = user_id && isValidObjectId(user_id) ? { user_id: new Types.ObjectId(user_id) } : {};
  
    const entry = await Network.findById(id).populate([
        { path: "user_id" },
        { path: "occasions", match: occasionMatch, options: { sort: { date: 1 } }, populate: { path: "occasion_id", select: "name slug media_id" } },
      ]).exec();  
    if (!entry) { return res.status(404).json({ message: `Network with ID ${id} not found` }); }
  
    return res.status(200).json({ message: '✅ Single Entry Fetched', data: entry });
  }catch (error) { return await logError(error, { function: "get_single_network", payload: req.body }); }
};

export async function create_update_network(req: ExtendedRequest, res: NextApiResponse) {
  try {
    const data = req.body;
    if (!data?.name || data?.status === undefined || data?.status === null) {
      return res.status(400).json({ message: "❌ Required fields missing" });
    }

    const user_id = await getUserIdFromToken(req);
    const statusBool = data.status === true || data.status === "true";
    const occasions = safeParse(data.occasions);
    const modelId = typeof data._id === "string" || data._id instanceof Types.ObjectId ? data._id : null;

    if (modelId && isValidObjectId(modelId)) {
      try {
        const existingNetwork = await Network.findById(modelId);
        if (!existingNetwork) { return res.status(404).json({ message: "❌ Network not found" }); }

        const updatePayload: Record<string, any> = {
          name: data.name,
          email: data.email,
          phone: data.phone,
          status: statusBool,
          displayOrder: checkNullValue(data.displayOrder),
          updatedAt: new Date(),
        };

        if (!existingNetwork.user_id) {
          const resolvedUserId = await resolveUserId(data.email, data.phone);
          if (resolvedUserId) {
            updatePayload.user_id = resolvedUserId;
          }
        }

        const updated = await Network.findByIdAndUpdate( modelId, updatePayload, { new: true });

        if (user_id && isValidObjectId(user_id)) {
          const userNetworkEntry = await ensurePivotEntry( UserNetwork, user_id, updated._id, "user_id", "network_id" );

          if (userNetworkEntry?._id) {
            await saveNetworkOccasions({
              userNetworkId: userNetworkEntry._id,
              userId: new Types.ObjectId(user_id),
              networkId: updated._id,
              occasions,
            });
          }
        }

        return res.status(200).json({ message: "✅ Entry updated successfully", data: updated });
      } catch (error) { return await logError(error, { function: "create_update_network", payload: req.body, }); }
    }

    let networkEntry = data.phone ? await Network.findOne({ phone: String(data.phone).trim() }) : null;

    if (!networkEntry) {
      const resolvedUserId = await resolveUserId(data.email, data.phone);

      networkEntry = new Network({
        ...(resolvedUserId ? { user_id: resolvedUserId } : {}),
        name: data.name,
        email: data.email,
        phone: data.phone,
        status: statusBool,
        displayOrder: checkNullValue(data.displayOrder),
        createdAt: new Date(),
      });

      await networkEntry.save();
    }

    if (user_id && isValidObjectId(user_id)) {
      const userNetworkEntry = await ensurePivotEntry( UserNetwork, user_id, networkEntry._id, "user_id", "network_id" );

      if (userNetworkEntry?._id) {
        await saveNetworkOccasions({
          userNetworkId: userNetworkEntry._id,
          userId: new Types.ObjectId(user_id),
          networkId: networkEntry._id,
          occasions,
        });
      }
    }

    return res.status(201).json({ message: "✅ Entry created successfully", data: networkEntry });
  } catch (error) { return await logError(error, { function: "create_update_network", payload: req.body }); }
}

export async function get_user_filtered_network(req: ExtendedRequest, res: NextApiResponse) {
  try {
    const { filters = {}, page = 0, limit = 10 } = req.body || {};

    const user_id = await getUserIdFromToken(req);
    const occasionMatch = user_id && isValidObjectId(user_id) ? { user_id: new Types.ObjectId(user_id) } : {};
    const mappedRows = await UserNetwork.find({ user_id }).select("network_id").lean<{ network_id: Types.ObjectId }[]>();
    const mappedNetworkIds = mappedRows.map((row) => row.network_id).filter((id): id is Types.ObjectId => Boolean(id));
    const pageNum = Math.max(Number(page ?? 0), 0);
    const limitNum = Math.min(Math.max(Number(limit ?? 10), 1), 100);

    if (mappedNetworkIds.length === 0) {
      return res.status(200).json({ message: "Fetched all Networks", data: [], pagination: { total: 0, page: pageNum, limit: limitNum, pages: 0 },
      });
    }

    const { user_id: _ignoredUserId, ...restFilters } = filters;
    const { matchQuery, skip, limit: safeLimit } = buildFilterQuery({ ...restFilters, _id: { $in: mappedNetworkIds } }, {
        page: pageNum,
        limit: limitNum,
        defaultLimit: 10,
        maxLimit: 100,
        searchableFields: ["name", "email", "phone"],
      });
      
    const total = await Network.countDocuments(matchQuery);
    const data = await Network.find(matchQuery).populate([
        { path: "user_id" },
        { path: "occasions", match: occasionMatch, options: { sort: { date: 1 } }, populate: { path: "occasion_id", select: "name slug media_id" }, },
      ]).skip(skip).limit(safeLimit).sort({ createdAt: -1 });

    return res.status(200).json({ message: "Fetched all Networks", data, pagination: { total, page: pageNum, limit: safeLimit, pages: Math.ceil(total / safeLimit) } });
  } catch (error) { return await logError(error, { function: "get_user_filtered_network", payload: req.body }); }
}
// Network

// Ocasion
export async function get_filtered_occasion(req: NextApiRequest, res: NextApiResponse) {
  try {
    const { filters = {}, page = 0, limit = 10 } = req.body || {};
    const { matchQuery, skip, limit: safeLimit } = buildFilterQuery(filters, { page, limit, defaultLimit: 10, maxLimit: 100, searchableFields: ["name", "email", "phone"] });
    const total = await Occasion.countDocuments(matchQuery);

    const data = await Occasion.find(matchQuery).populate([ { path: "media_id" } ]).skip(skip).limit(safeLimit).sort({ createdAt: -1 });
    return res.status(200).json({ message: 'Fetched all Occasions', data, pagination: { total, page, limit: safeLimit, pages: Math.ceil(total / safeLimit) } });
  } catch (error) { return await logError(error, { function: "get_filtered_occasion", payload: req.body }); }
}

export async function get_single_occasion(req: NextApiRequest, res: NextApiResponse){
  try{
    const id = (req.method === 'GET' ? req.query.id : req.body.id) as string;
    if (!id || !Types.ObjectId.isValid(id)) { return res.status(400).json({ message: 'Invalid or missing ID' }); }  
  
    const entry = await Occasion.findById(id).populate([ { path: "media_id" } ]).exec();  
    if (!entry) { return res.status(404).json({ message: `Occasion with ID ${id} not found` }); }
  
    return res.status(200).json({ message: '✅ Single Entry Fetched', data: entry });
  }catch (error) { return await logError(error, { function: "get_single_occasion", payload: req.body }); }
};

export async function create_update_occasion(req: ExtendedRequest, res: NextApiResponse) {
  try {
    const data = req.body;
    const modelId = typeof data._id === 'string' || data._id instanceof Types.ObjectId ? data._id : null;

    let media_id: string | null = null;
    if (data.media_id && isValidObjectId(data.media_id)) { media_id = data.media_id; }
    const file = Array.isArray(req.files?.image) ? req.files.image[0] : req.files?.image;
    if (file) { media_id = await uploadMedia({ file, name: data.name, pathType: data.path, media_id: data.media_id ?? null, user_id: null }); }

    if (modelId && isValidObjectId(modelId)) {
      try {
        const updated = await Occasion.findByIdAndUpdate(modelId, {
            name: data.name,
            slug: data.slug,
            description: data.description,
            defaultRecurring: data.defaultRecurring,
            media_id: media_id ?? undefined,
            content: data.content,
            status: data.status,
            displayOrder: checkNullValue(data.displayOrder),
            updatedAt: new Date(),
          }, { new: true });

        if (!updated) { return res.status(404).json({ message: '❌ Entry not found for update' }); }
        return res.status(200).json({ message: '✅ Entry updated successfully', data: updated });
      } catch (error) { await logError(error, { function: "create_update_occasion", payload: req.body }); }
    }

    const newEntry = new Occasion({
      name: data.name,
      slug: data.slug,
      description: data.description,
      defaultRecurring: data.defaultRecurring,
      media_id: media_id ?? undefined,
      content: data.content,
      status: data.status,
      displayOrder: checkNullValue(data.displayOrder),
      createdAt: new Date(),
    });

    await newEntry.save();
    return res.status(201).json({ message: '✅ Entry created successfully', data: newEntry });
  } catch (error) { return await logError(error, { function: "create_update_occasion", payload: req.body }); }
}

export async function get_all_occasions(req: NextApiRequest, res: NextApiResponse) {
  try {
    const data = await Occasion.find({ status: true }).select("_id name ").sort({ name: -1 });
    return res.status(200).json({ message: 'Fetched all Occasions', data });
  } catch (error) { return await logError(error, { function: "get_all_occasion", payload: req.body }); }
}
// Ocasion

interface OccasionPayloadItem {
  _id?: string;
  occasion_id: string;
  date: string;
  content?: string;
}

function parseOccasions(raw: unknown): OccasionPayloadItem[] {
  if (!raw) return [];
  if (Array.isArray(raw)) return raw;
  if (typeof raw === "string") {
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  return [];
}

async function saveNetworkOccasions(params: {
  userNetworkId: Types.ObjectId;
  userId: Types.ObjectId;
  networkId: Types.ObjectId;
  occasions: OccasionPayloadItem[];
}): Promise<void> {
  const { userNetworkId, userId, networkId, occasions } = params;

  const validItems = occasions.filter(
    (item) =>
      item?.occasion_id &&
      isValidObjectId(item.occasion_id) &&
      item?.date &&
      !Number.isNaN(new Date(item.date).getTime())
  );

  // Remove occasions that the user deleted in the modal
  const activeIds = validItems
    .filter((item) => item._id && isValidObjectId(item._id))
    .map((item) => new Types.ObjectId(item._id));

  await UserNetworkOccasion.deleteMany({
    user_network_id: userNetworkId,
    ...(activeIds.length > 0 ? { _id: { $nin: activeIds } } : {}),
  });

  for (const item of validItems) {
    const docFields = {
      user_network_id: userNetworkId,
      user_id: userId,
      network_id: networkId,
      occasion_id: new Types.ObjectId(item.occasion_id),
      date: new Date(item.date),
      content: item.content?.trim() || "",
    };

    if (item._id && isValidObjectId(item._id)) {
      await UserNetworkOccasion.findOneAndUpdate(
        { _id: new Types.ObjectId(item._id), user_network_id: userNetworkId },
        { $set: { ...docFields, updatedAt: new Date() } }
      );
    } else {
      await UserNetworkOccasion.create({
        ...docFields,
        createdAt: new Date(),
      });
    }
  }
}

export const functions: APIHandlers = {
  get_filtered_network : { middlewares: ["checkUserId", "checkPostMethod"] },
  get_single_network : { middlewares: ["checkUserId", "checkPostMethod"] },
  create_update_network : { middlewares: ["checkUserId", "checkPostMethod"] },

  get_user_filtered_network : { middlewares: ["checkUserId", "checkPostMethod"] },
  
  get_filtered_occasion : { middlewares: ["checkUserId", "checkPostMethod"] },
  get_all_occasions : { middlewares: ["checkUserId", "checkPostMethod"] },
  get_single_occasion : { middlewares: ["checkUserId", "checkPostMethod"] },
  create_update_occasion : { middlewares: ["checkUserId", "checkPostMethod"] },
}

export const networkHandlers = {
  get_filtered_network,
  get_single_network,
  create_update_network,

  get_user_filtered_network,
  get_all_occasions,

  get_filtered_occasion,
  get_single_occasion,
  create_update_occasion,
};

export const config = { api: { bodyParser: false } };
export default createApiHandler(functions, networkHandlers);