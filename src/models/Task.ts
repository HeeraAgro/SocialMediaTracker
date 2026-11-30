import mongoose, { Schema, Model } from 'mongoose';
import { ROLES, STAGES } from '@/lib/constants';
import { Role, Stage, VideoStatus, AssignmentMode } from '@/types';

export interface TaskDoc {
  _id: mongoose.Types.ObjectId;
  videoId: string;
  stage: Stage;
  assignedTo?: string | null;
  assignedRole: Role;
  assignmentMode: AssignmentMode;
  acceptedBy?: string | null;
  acceptedAt?: Date | null;
  isRework: boolean;
  reworkRemark?: string;
  reworkAt?: Date | null;
  completedAt?: Date | null;
  status: VideoStatus;
  createdAt: Date;
  updatedAt: Date;
}

const TaskSchema = new Schema<TaskDoc>(
  {
    videoId: { type: String, required: true, index: true, uppercase: true, trim: true },
    stage: { type: String, enum: STAGES, required: true },
    assignedTo: { type: String, default: null, index: true },
    assignedRole: { type: String, enum: ROLES, required: true },
    assignmentMode: { type: String, enum: ['single', 'open'], required: true },
    acceptedBy: { type: String, default: null },
    acceptedAt: { type: Date, default: null },
    isRework: { type: Boolean, default: false },
    reworkRemark: { type: String, default: '' },
    reworkAt: { type: Date, default: null },
    completedAt: { type: Date, default: null },
    status: {
      type: String,
      enum: ['Open', 'Pending', 'In Progress', 'Rework', 'Completed', 'Published'],
      default: 'Pending',
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret: Record<string, unknown>) {
        ret._id = String(ret._id);
        delete ret.__v;
        return ret;
      },
    },
  }
);

TaskSchema.index({ videoId: 1, stage: 1, status: 1 });
TaskSchema.index({ status: 1, assignedRole: 1, assignedTo: 1 });
TaskSchema.index({ assignmentMode: 1, assignedRole: 1, acceptedBy: 1 });
TaskSchema.index({ assignedTo: 1, status: 1 });
TaskSchema.index({ stage: 1, completedAt: -1 });

const Task: Model<TaskDoc> = mongoose.models.Task || mongoose.model<TaskDoc>('Task', TaskSchema);

export default Task;
