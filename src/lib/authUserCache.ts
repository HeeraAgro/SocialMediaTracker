import dbConnect from '@/lib/db';
import User from '@/models/User';
import { IUser } from '@/types';

const USER_CACHE_TTL_MS = 15_000;
const MAX_CACHE_ENTRIES = 500;

interface CachedUserEntry {
  user: IUser;
  expiresAt: number;
}

declare global {
  var _agroAuthUserCache: Map<string, CachedUserEntry> | undefined;
  var _agroAuthUserInflight: Map<string, Promise<IUser | null>> | undefined;
}

const userCache = global._agroAuthUserCache ?? new Map<string, CachedUserEntry>();
if (!global._agroAuthUserCache) global._agroAuthUserCache = userCache;

const inflightLookups = global._agroAuthUserInflight ?? new Map<string, Promise<IUser | null>>();
if (!global._agroAuthUserInflight) global._agroAuthUserInflight = inflightLookups;

function setCachedUser(user: IUser): void {
  if (!user.active || !user._id) return;
  if (userCache.size >= MAX_CACHE_ENTRIES) {
    const now = Date.now();
    for (const [k, v] of userCache.entries()) {
      if (v.expiresAt <= now) userCache.delete(k);
    }
    if (userCache.size >= MAX_CACHE_ENTRIES) {
      const oldestKey = userCache.keys().next().value;
      if (oldestKey) userCache.delete(oldestKey);
    }
  }
  userCache.set(user._id, {
    user,
    expiresAt: Date.now() + USER_CACHE_TTL_MS,
  });
}

export function primeVerifiedActiveUser(user: IUser): void {
  setCachedUser(user);
}

export function invalidateVerifiedActiveUser(userId?: string): void {
  if (userId) {
    userCache.delete(userId);
    return;
  }
  userCache.clear();
}

export async function getVerifiedActiveUser(userId: string): Promise<IUser | null> {
  if (!userId) return null;

  const cached = userCache.get(userId);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.user;
  }

  const existing = inflightLookups.get(userId);
  if (existing) return existing;

  const lookupPromise = (async (): Promise<IUser | null> => {
    try {
      await dbConnect();
      const dbUser = await User.findById(userId)
        .select('name email phone role employeeId active joiningDate createdAt')
        .lean();

      if (!dbUser || !dbUser.active) {
        userCache.delete(userId);
        return null;
      }

      const verified: IUser = {
        _id: String(dbUser._id),
        name: dbUser.name,
        email: dbUser.email,
        phone: dbUser.phone || '',
        role: dbUser.role,
        employeeId: dbUser.employeeId || '',
        active: dbUser.active,
        joiningDate: dbUser.joiningDate || '',
        createdAt: dbUser.createdAt ? new Date(dbUser.createdAt).toISOString() : '',
      };

      setCachedUser(verified);
      return verified;
    } finally {
      inflightLookups.delete(userId);
    }
  })();

  inflightLookups.set(userId, lookupPromise);
  return lookupPromise;
}
