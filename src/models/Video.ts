import mongoose, { Schema, Model } from 'mongoose';
import { STAGES } from '@/lib/constants';
import { Stage, VideoStatus, Role } from '@/types';

export interface VideoDoc {
  _id: mongoose.Types.ObjectId;
  videoId: string;
  title: string;
  cutTitle?: string;
  category?: string;
  language?: string;
  shootDate?: string;
  duration?: string;
  type: 'Main' | 'Child';
  parentId?: string | null;
  createdBy: string;
  shootingEmployee?: string;
  assignedTo?: string | null;
  openForRole?: Role | null;
  stage: Stage;
  status: VideoStatus;
  stageAssignments: Record<string, unknown>;
  stageAcceptances: Record<string, unknown>;
  acceptanceHistory: Array<{
    stage: Stage;
    userId: string;
    userName: string;
    at: string;
    mode: 'single' | 'open';
    isRework?: boolean;
  }>;
  reworkHistory: Array<{
    remark: string;
    by: string;
    byName: string;
    at: string;
  }>;
  lastReworkRemark?: string;
  lastReworkBy?: string;
  lastReworkAt?: string;
  isRework?: boolean;
  parts: string[];
  outputUrl?: string;
  youtubeUrl?: string;
  fileUrl?: string;
  thumbnailUrl?: string;
  publishTitle?: string;
  channelName?: string;
  publishDate?: string;
  scheduledDate?: string;
  stageRemarks?: string;
  remarks?: string;
  history: Array<{
    userId: string;
    userName?: string;
    action: string;
    detail?: string;
    at: string;
  }>;
  publishedAt?: string;
  cuttingCompletedAt?: string;
  createdAt: Date;
  updatedAt: Date;
}

const AcceptanceEntrySchema = new Schema(
  {
    stage: { type: String, required: true },
    userId: { type: String, required: true },
    userName: { type: String, required: true },
    at: { type: String, required: true },
    mode: { type: String, enum: ['single', 'open'], default: 'open' },
    isRework: { type: Boolean, default: false },
  },
  { _id: false }
);

const ReworkEntrySchema = new Schema(
  {
    remark: { type: String, default: '' },
    by: { type: String, required: true },
    byName: { type: String, required: true },
    at: { type: String, required: true },
  },
  { _id: false }
);

const HistoryEntrySchema = new Schema(
  {
    userId: { type: String, required: true },
    userName: { type: String, default: '' },
    action: { type: String, required: true },
    detail: { type: String, default: '' },
    at: { type: String, required: true },
  },
  { _id: false }
);

const VideoSchema = new Schema<VideoDoc>(
  {
    videoId: { type: String, required: true, unique: true, uppercase: true, trim: true },
    title: { type: String, required: true, trim: true },
    cutTitle: { type: String, default: '' },
    category: { type: String, default: '', trim: true },
    language: { type: String, default: '', trim: true },
    shootDate: { type: String, default: '' },
    duration: { type: String, default: '', trim: true },
    type: { type: String, enum: ['Main', 'Child'], default: 'Main' },
    parentId: { type: String, default: null, index: true },
    createdBy: { type: String, required: true },
    shootingEmployee: { type: String, default: '' },
    assignedTo: { type: String, default: null, index: true },
    openForRole: { type: String, default: null },
    stage: { type: String, enum: STAGES, default: 'Shooting', index: true },
    status: {
      type: String,
      enum: ['Open', 'Pending', 'In Progress', 'Rework', 'Completed', 'Published'],
      default: 'Pending',
      index: true,
    },
    stageAssignments: { type: Schema.Types.Mixed, default: {} },
    stageAcceptances: { type: Schema.Types.Mixed, default: {} },
    acceptanceHistory: { type: [AcceptanceEntrySchema], default: [] },
    reworkHistory: { type: [ReworkEntrySchema], default: [] },
    lastReworkRemark: { type: String, default: '' },
    lastReworkBy: { type: String, default: '' },
    lastReworkAt: { type: String, default: '' },
    isRework: { type: Boolean, default: false },
    parts: { type: [String], default: [] },
    outputUrl: { type: String, default: '' },
    youtubeUrl: { type: String, default: '' },
    fileUrl: { type: String, default: '' },
    thumbnailUrl: { type: String, default: '' },
    publishTitle: { type: String, default: '' },
    channelName: { type: String, default: '' },
    publishDate: { type: String, default: '' },
    scheduledDate: { type: String, default: '' },
    stageRemarks: { type: String, default: '' },
    remarks: { type: String, default: '' },
    history: { type: [HistoryEntrySchema], default: [] },
    publishedAt: { type: String, default: '' },
    cuttingCompletedAt: { type: String, default: '' },
  },
  {
    timestamps: true,
    minimize: false,
    toJSON: {
      transform(_doc, ret: Record<string, unknown>) {
        ret._id = String(ret._id);
        delete ret.__v;
        return ret;
      },
    },
  }
);

VideoSchema.index({ type: 1, createdAt: -1 });
VideoSchema.index({ openForRole: 1, status: 1 });
VideoSchema.index({ createdBy: 1, createdAt: -1 });
VideoSchema.index({ shootingEmployee: 1, shootDate: -1 });

const Video: Model<VideoDoc> = mongoose.models.Video || mongoose.model<VideoDoc>('Video', VideoSchema);

export default Video;
