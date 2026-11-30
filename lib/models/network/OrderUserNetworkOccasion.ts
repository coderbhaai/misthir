import mongoose, { Schema, Document, Types, model } from "mongoose";

export interface OrderUserNetworkOccasionDoc extends Document<Types.ObjectId> {
  order_id: Types.ObjectId;
  user_network_occasion_id: Types.ObjectId;
  user_id: Types.ObjectId;
  network_id: Types.ObjectId;
  occasion_id?: Types.ObjectId;
  giftMessage?: string;
  createdAt: Date;
  updatedAt: Date;
}

const OrderUserNetworkOccasionSchema = new Schema<OrderUserNetworkOccasionDoc>({
    order_id: { type: Schema.Types.ObjectId, ref: "Order", required: true, index: true, },
    user_network_occasion_id: { type: Schema.Types.ObjectId, ref: "UserNetworkOccasion", required: true, index: true, },
    user_id: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true, },
    network_id: { type: Schema.Types.ObjectId, ref: "Network", required: true, index: true, },
    occasion_id: { type: Schema.Types.ObjectId, ref: "Occasion", index: true, }, giftMessage: { type: String, trim: true },
  }, { timestamps: true, toJSON: { virtuals: true }, toObject: { virtuals: true } }
);

OrderUserNetworkOccasionSchema.index({ order_id: 1, user_network_occasion_id: 1 }, { unique: true });
OrderUserNetworkOccasionSchema.index({ user_network_occasion_id: 1, createdAt: -1 });

export default mongoose.models?.OrderUserNetworkOccasion || model<OrderUserNetworkOccasionDoc>("OrderUserNetworkOccasion",OrderUserNetworkOccasionSchema);