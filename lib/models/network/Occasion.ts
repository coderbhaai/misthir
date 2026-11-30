import mongoose, { Schema, Document, Types, model } from "mongoose";

export interface OccasionDoc extends Document<Types.ObjectId> {
  name: string;
  slug: string;
  content?: string;
  defaultRecurring: boolean;
  media_id?: Types.ObjectId;
  status: boolean;
  displayOrder?: number;
  createdAt: Date;
  updatedAt: Date;
}

const OccasionSchema = new Schema<OccasionDoc>({
    name: { type: String, required: true, trim: true, unique: true },
    slug: { type: String, required: true, trim: true, lowercase: true, unique: true, },
    content: { type: String, trim: true },
    defaultRecurring: { type: Boolean, default: true },
    media_id: { type: Schema.Types.ObjectId, ref: 'Media' },
    status: { type: Boolean, default: true },
    displayOrder: { type: Number, default: 0 },
  }, { timestamps: true, toJSON: { virtuals: true }, toObject: { virtuals: true } });

export default mongoose.models?.Occasion || model<OccasionDoc>("Occasion", OccasionSchema);