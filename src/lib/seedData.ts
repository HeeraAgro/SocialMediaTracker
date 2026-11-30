import dbConnect from '@/lib/db';
import User from '@/models/User';
import Video from '@/models/Video';
import Task from '@/models/Task';
import Log from '@/models/Log';
import { Role } from '@/types';

export interface SeedUserDef {
  name: string;
  email: string;
  password: string;
  role: Role;
  employeeId: string;
  active: boolean;
}

export const DEMO_SEED_USERS: SeedUserDef[] = [
  { name: 'Main Admin', email: 'admin@agromedia.demo', password: 'admin123', role: 'Admin', employeeId: '', active: true },
  { name: 'Rahul Sharma', email: 'shoot@agromedia.demo', password: '123456', role: 'Shooting', employeeId: 'NS', active: true },
  { name: 'Amit Patil', email: 'editor@agromedia.demo', password: '123456', role: 'Editor', employeeId: '', active: true },
  { name: 'Sneha Kulkarni', email: 'editor2@agromedia.demo', password: '123456', role: 'Editor', employeeId: '', active: true },
  { name: 'Sagar More', email: 'checker@agromedia.demo', password: '123456', role: 'Checker', employeeId: '', active: true },
  { name: 'Priya Deshmukh', email: 'checker2@agromedia.demo', password: '123456', role: 'Checker', employeeId: '', active: true },
  { name: 'Kiran Jadhav', email: 'cutting@agromedia.demo', password: '123456', role: 'Video Cutting', employeeId: '', active: true },
  { name: 'Vikram Joshi', email: 'cutting2@agromedia.demo', password: '123456', role: 'Video Cutting', employeeId: '', active: true },
  { name: 'Rohit Patil', email: 'publish@agromedia.demo', password: '123456', role: 'Publisher', employeeId: '', active: true },
  { name: 'Pooja Shinde', email: 'publish2@agromedia.demo', password: '123456', role: 'Publisher', employeeId: '', active: true },
];

export async function ensureSeededIfEmpty(): Promise<void> {
  await dbConnect();
  const count = await User.countDocuments();
  if (count > 0) return;

  for (const u of DEMO_SEED_USERS) {
    try {
      await User.create(u);
    } catch {
      // Ignore duplicate email race conditions during concurrent cold-start calls
    }
  }
}

export async function resetDemoDatabase(): Promise<void> {
  await dbConnect();
  await Promise.all([
    Video.deleteMany({}),
    Task.deleteMany({}),
    Log.deleteMany({}),
    User.deleteMany({}),
  ]);
  for (const u of DEMO_SEED_USERS) {
    await User.create(u);
  }
}
