import mongoose, { Schema, Model } from 'mongoose';

export interface LogDoc {
  _id: mongoose.Types.ObjectId;
  videoId?: string;
  action: string;
  by: string;
  byUserId?: string;
  detail?: string;
  at: Date;
}

const LogSchema = new Schema<LogDoc>(
  {
    videoId: { type: String, default: '', index: true },
    action: { type: String, required: true },
    by: { type: String, required: true },
    byUserId: { type: String, default: '' },
    detail: { type: String, default: '' },
    at: { type: Date, default: Date.now, index: true },
  },
  {
    toJSON: {
      transform(_doc, ret: Record<string, unknown>) {
        ret._id = String(ret._id);
        delete ret.__v;
        return ret;
      },
    },
  }
);

LogSchema.index({ at: -1 });
LogSchema.index({ videoId: 1, at: -1 });

const Log: Model<LogDoc> = mongoose.models.Log || mongoose.model<LogDoc>('Log', LogSchema);

export default Log;
