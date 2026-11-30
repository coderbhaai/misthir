import mongoose, { Schema, Document, Types } from "mongoose";

export interface UserNetworkDoc extends Document<Types.ObjectId> {
  user_id: Types.ObjectId;
  network_id: Types.ObjectId;
  nickname?: string;
  relationship?: string;
}

const UserNetworkSchema = new Schema<UserNetworkDoc>({
  user_id: { type: Schema.Types.ObjectId, ref: "User", required: true },
  network_id: { type: Schema.Types.ObjectId, ref: "Network", required: true },
  nickname: { type: String, trim: true },
  relationship: { type: String, trim: true },
}, { timestamps: true });

export default mongoose.models?.UserNetwork || mongoose.model<UserNetworkDoc>("UserNetwork", UserNetworkSchema);