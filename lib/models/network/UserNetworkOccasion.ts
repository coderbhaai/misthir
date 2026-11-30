import mongoose, { Schema, Document, Types, model } from "mongoose";

export interface UserNetworkOccasionDoc extends Document<Types.ObjectId> {
  user_network_id: Types.ObjectId;
  user_id: Types.ObjectId;
  network_id: Types.ObjectId;
  occasion_id: Types.ObjectId;
  date: Date;
  content?: string;
  createdAt: Date;
  updatedAt: Date;
}

const UserNetworkOccasionSchema = new Schema<UserNetworkOccasionDoc>({
    user_network_id: { type: Schema.Types.ObjectId, ref: "UserNetwork", required: true, index: true },
    user_id: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    network_id: { type: Schema.Types.ObjectId, ref: "Network", required: true, index: true },
    occasion_id: { type: Schema.Types.ObjectId, ref: "Occasion", required: true, index: true },
    date: { type: Date, required: true, index: true },
    content: { type: String, trim: true },
  }, { timestamps: true, toJSON: { virtuals: true }, toObject: { virtuals: true } });
  
UserNetworkOccasionSchema.index({ user_network_id: 1, date: 1 });
UserNetworkOccasionSchema.index({ user_id: 1, occasion_id: 1, date: 1 });

export default mongoose.models?.UserNetworkOccasion || model<UserNetworkOccasionDoc>("UserNetworkOccasion", UserNetworkOccasionSchema);