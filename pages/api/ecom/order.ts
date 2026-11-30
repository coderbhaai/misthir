import { APIHandlers } from "lib/server/middleware";
import { createApiHandler } from "../apiHandler";
import { NextApiRequest, NextApiResponse } from "next";
import Order from "lib/models/ecom/Order";
import { logError } from "lib/services/errorService";
import mongoose, { PipelineStage, Types } from "mongoose";
import OrderSku from "lib/models/ecom/OrderSku";
import { getGenericContent } from "lib/services/dataService";
import { getUserIdFromToken } from "lib/services/authService";
import { buildFilterQuery } from "lib/server/plugins/buildFilterQuery";
import { sellerFilter } from "lib/server/plugins/sellerFilter";
import { getSellerIdFromToken } from "lib/services/ecomService";

const ORDER_SKU_FILTER_KEYS = [ "seller_id", "product_id", "sku_id", "flavor_id", ] as const;

const ORDER_POPULATE = [
  { path: "orderCharges" },
  { path: "orderCoupon" },
  { path: "orderSellerCharges" },
  { path: "user_id" },
  { path: "orderSkus",
    populate: [
      { path: "sku_id" },
      { path: "seller_id", select: "name email phone" },
      { path: "flavor_id", select: "name" },
      { path: "orderSkuDiscount" },
      { path: "details", populate: { path: "module_id" } },
      {
        path: "product_id",
        select: "name slug url seller_id",
        populate: { path: "seller_id", select: "name email phone" },
      },
    ],
  },
];

export async function get_filtered_orders(req: NextApiRequest, res: NextApiResponse) {
  try {
    const { filters = {}, page = 0, limit = 10 } = req.body || {};

    const orderSkuMatch: Record<string, any> = {};
    for (const key of ORDER_SKU_FILTER_KEYS) {
      const value = filters[key];
      if (!value) continue;

      if (Array.isArray(value) && value.length > 0) {
        orderSkuMatch[key] = { $in: value.map((id: string) => new Types.ObjectId(id)) };
      } else if (typeof value === "string") {
        orderSkuMatch[key] = new Types.ObjectId(value);
      }
    }

    const hasSkuFilters = Object.keys(orderSkuMatch).length > 0;
    const { matchQuery, skip, limit: safeLimit } = buildFilterQuery( filters, { page, limit, defaultLimit: 10, maxLimit: 100, ignoreKeys: [...ORDER_SKU_FILTER_KEYS] } );
    
    const { sellerId, error } = await getSellerIdFromToken(req);
    if (error) { return res.status(error.status).json({ message: error.message }); }
    if (sellerId) { matchQuery.seller_id = new mongoose.Types.ObjectId(sellerId); }

    const pipeline: PipelineStage[] = [];

    if (Object.keys(matchQuery).length > 0) {
      pipeline.push({ $match: matchQuery });
    }

    if (hasSkuFilters) {
      pipeline.push(
        {
          $lookup: {
            from: "orderskus",
            let: { orderId: "$_id" },
            pipeline: [
              {
                $match: {
                  $expr: { $eq: ["$order_id", "$$orderId"] },
                  ...orderSkuMatch,
                },
              },
              { $limit: 1 },
            ],
            as: "_matchedSkus",
          },
        },
        {
          $match: {
            "_matchedSkus.0": { $exists: true },
          },
        },
        {
          $project: {
            _matchedSkus: 0,
          },
        }
      );
    }

    pipeline.push(
      { $sort: { createdAt: -1 } },
      { $facet: {
          metadata: [{ $count: "total" }],
          docs: [{ $skip: skip }, { $limit: safeLimit }],
      }}
    );

    const [result] = await Order.aggregate(pipeline);
    const total = result?.metadata?.[0]?.total ?? 0;
    const rawDocs = result?.docs ?? [];
    const hydratedDocs = rawDocs.map((doc: any) => Order.hydrate(doc));
    const data = await Order.populate(hydratedDocs, ORDER_POPULATE);
    return res.status(200).json({ message: "Fetched all Orders", data, pagination: { total, page, limit: safeLimit, pages: Math.ceil(total / safeLimit) } });
  } catch (error) { return await logError(error, { function: "get_filtered_orders", payload: req.body, }); }
}

export async function get_seller_orders(req: NextApiRequest, res: NextApiResponse) {
  try {
    const { seller_id } = req.body;

    if (!seller_id || !mongoose.Types.ObjectId.isValid(seller_id as string)) {
      return res.status(400).json({ message: "Invalid seller_id", data: [] });
    }

    const selllerObjectId = new mongoose.Types.ObjectId(seller_id as string);
    
    const orderSkus = await OrderSku.find({ seller_id: selllerObjectId }).select("order_id").exec();
    const orderIds = orderSkus.map((s) => s.order_id);

    if (orderIds.length === 0) { return res.status(200).json({ message: "No orders found for this Seller", data: [] }); }
    
    const orders = await Order.find({ _id: { $in: orderIds } })
      .populate([
        { path: "orderCharges" }, { path: "user_id" },
        {
          path: "orderSkus",
          match: { seller_id: selllerObjectId },
          populate: [
            { path: "sku_id" },
            {
              path: "product_id",
              populate: [
                { path: "mediaHubs", populate: { path: "media_id" } }
              ]
            }
          ]
        }
      ])
      .exec();

    return res.status(200).json({ message: "Seller orders fetched", data: orders });
  } catch (error) { return await logError(error, { function: "get_seller_orders", payload: req.body }); }
}

export async function get_single_order(req: NextApiRequest, res: NextApiResponse) {
  try {
    const { order_id } = req.body;
    if ( !order_id ) { return res.status(400).json({ message: 'Invalid or missing Id' }); }
    const objectId = new mongoose.Types.ObjectId(order_id);

    const data = await Order.findById(objectId).populate([ 
      { path: 'orderCharges' }, 
      { path: 'orderCoupon' }, 
      { path: 'orderSellerCharges' }, 
      { path: 'billing_address_id' }, 
      { path: 'shipping_address_id' }, 
      { path: "orderSkus",
        populate: [
          { path: "sku_id" },
          { path: "seller_id", select: "name" },
          { path: "orderSkuDiscount" },
          { path: "product_id",
            populate: [
              { path: "seller_id", select: "name" },
              { path: "mediaHubs", populate: { path: "media_id" } },
            ]},
        ]},
    ]).exec();
    const relatedContent = await getGenericContent();

    return res.status(200).json({ message: 'Single Order Fetched', data, relatedContent });
  } catch (error) { return await logError(error, { function: "get_single_order", payload: req.body }); }
}

export async function get_user_orders(req: NextApiRequest, res: NextApiResponse) {
  try {
    const user_id = await getUserIdFromToken(req);

    if (!user_id || !mongoose.Types.ObjectId.isValid(user_id as string)) {
      return res.status(400).json({ message: "Invalid user_id", data: [] });
    }
    
    const orders = await Order.find({ user_id })
      .populate([
        { path: "orderCharges" }, { path: "user_id" },
        {
          path: "orderSkus",
          populate: [
            { path: "sku_id" },
            {
              path: "product_id",
              populate: [
                { path: "mediaHubs", populate: { path: "media_id" } }
              ]
            }
          ]
        }
      ])
      .exec();

    return res.status(200).json({ message: "User orders fetched", data: orders });
  } catch (error) { return await logError(error, { function: "get_user_orders", payload: req.body }); }
}

export const functions: APIHandlers = {
  get_filtered_orders : { middlewares: [] },
  get_seller_orders : { middlewares: [] },
  get_single_order : { middlewares: ["checkPostMethod"] },
  
  get_user_orders : { middlewares: [] },
}

export const orderHandlers = {
  get_filtered_orders,
  get_seller_orders,
  get_single_order,

  get_user_orders,
};

export const config = { api: { bodyParser: false } };
export default createApiHandler(functions, orderHandlers);