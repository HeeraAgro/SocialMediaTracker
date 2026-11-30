import mongoose, { Schema, Model } from 'mongoose';
import bcrypt from 'bcryptjs';
import { ROLES } from '@/lib/constants';
import { Role } from '@/types';

export interface UserDoc {
  _id: mongoose.Types.ObjectId;
  name: string;
  email: string;
  password: string;
  phone?: string;
  role: Role;
  employeeId?: string;
  active: boolean;
  joiningDate?: string;
  createdAt: Date;
  updatedAt: Date;
  comparePassword(candidate: string): Promise<boolean>;
}

const UserSchema = new Schema<UserDoc>(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    password: { type: String, required: true, select: false },
    phone: { type: String, default: '', trim: true },
    role: { type: String, enum: ROLES, required: true },
    employeeId: { type: String, default: '', uppercase: true, trim: true },
    active: { type: Boolean, default: true },
    joiningDate: { type: String, default: '' },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret: Record<string, unknown>) {
        ret._id = String(ret._id);
        delete ret.password;
        delete ret.__v;
        return ret;
      },
    },
  }
);

UserSchema.index({ role: 1, active: 1 });
UserSchema.index({ employeeId: 1 });

UserSchema.pre('save', async function () {
  if (!this.isModified('password')) return;
  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password, salt);
});

UserSchema.methods.comparePassword = async function (candidate: string): Promise<boolean> {
  return bcrypt.compare(candidate, this.password);
};

const User: Model<UserDoc> = mongoose.models.User || mongoose.model<UserDoc>('User', UserSchema);

export default User;
