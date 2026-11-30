import bcrypt from 'bcryptjs';
import dbConnect from '@/lib/db';
import User from '@/models/User';
import Video from '@/models/Video';
import Task from '@/models/Task';
import Log from '@/models/Log';
import { invalidateVerifiedActiveUser } from '@/lib/authUserCache';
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

declare global {
  var _agroSeedChecked: boolean | undefined;
  var _agroSeedPromise: Promise<boolean> | undefined;
}

async function insertSeedUsersBulk(): Promise<void> {
  const uniquePasswords = Array.from(new Set(DEMO_SEED_USERS.map((u) => u.password)));
  const hashEntries = await Promise.all(
    uniquePasswords.map(async (plain) => {
      const salt = await bcrypt.genSalt(10);
      const hashed = await bcrypt.hash(plain, salt);
      return [plain, hashed] as const;
    })
  );
  const passwordHashes = new Map<string, string>(hashEntries);

  const docsToInsert = DEMO_SEED_USERS.map((u) => ({
    ...u,
    password: passwordHashes.get(u.password)!,
  }));

  try {
    await User.insertMany(docsToInsert, { ordered: false });
  } catch (err) {
    const msg = err instanceof Error ? err.message : '';
    const code = err && typeof err === 'object' && 'code' in err ? (err as { code?: number }).code : undefined;
    if (code !== 11000 && !msg.includes('E11000')) {
      throw err;
    }
  }
}

export async function ensureSeededIfEmpty(): Promise<boolean> {
  if (global._agroSeedChecked) return false;
  if (global._agroSeedPromise) return global._agroSeedPromise;

  global._agroSeedPromise = (async () => {
    await dbConnect();
    const hasUser = await User.exists({});
    if (hasUser) {
      global._agroSeedChecked = true;
      return false;
    }

    await insertSeedUsersBulk();
    global._agroSeedChecked = true;
    return true;
  })().finally(() => {
    global._agroSeedPromise = undefined;
  });

  return global._agroSeedPromise;
}

export async function resetDemoDatabase(): Promise<void> {
  await dbConnect();
  global._agroSeedChecked = false;
  invalidateVerifiedActiveUser();
  await Promise.all([
    Video.deleteMany({}),
    Task.deleteMany({}),
    Log.deleteMany({}),
    User.deleteMany({}),
  ]);
  await insertSeedUsersBulk();
  global._agroSeedChecked = true;
}
