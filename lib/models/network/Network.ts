import mongoose, { Schema, Types, Document, model } from "mongoose";

interface NetworkDoc extends Document<Types.ObjectId> {
  user_id?: Types.ObjectId;
  name: string;
  email?: string;
  phone: string;
  status: boolean;
  displayOrder?: number;
  createdAt: Date;
  updatedAt: Date;
}

const NetworkSchema = new Schema<NetworkDoc>({
    user_id: { type: Schema.Types.ObjectId, ref: "User" },
    name: { type: String, required: true },
    email: { type: String, required: false },
    phone: { type: String, required: true, unique: true },
    status: { type: Boolean, required: true },
    displayOrder: { type: Number, required: false, },
  }, { timestamps: true, toJSON: { virtuals: true }, toObject: { virtuals: true } }
);

NetworkSchema.virtual("occasions", { ref: "UserNetworkOccasion", localField: "_id", foreignField: "network_id", justOne: false, });
export default mongoose.models.Network || model<NetworkDoc>("Network", NetworkSchema);