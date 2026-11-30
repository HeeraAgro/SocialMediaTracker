import mongoose from 'mongoose';

interface MongooseCache {
  conn: typeof mongoose | null;
  promise: Promise<typeof mongoose> | null;
  loggedConnected: boolean;
}

declare global {
  var _mongooseCache: MongooseCache | undefined;
}

const cached: MongooseCache = global._mongooseCache || {
  conn: null,
  promise: null,
  loggedConnected: false,
};

if (!global._mongooseCache) {
  global._mongooseCache = cached;
}

function hasExplicitDbName(uri: string): boolean {
  const withoutQuery = uri.split('?')[0];
  const schemeIdx = withoutQuery.indexOf('://');
  if (schemeIdx === -1) return false;
  const afterScheme = withoutQuery.slice(schemeIdx + 3);
  const atIdx = afterScheme.lastIndexOf('@');
  const hostAndPath = atIdx >= 0 ? afterScheme.slice(atIdx + 1) : afterScheme;
  const slashIdx = hostAndPath.indexOf('/');
  if (slashIdx === -1) return false;
  return hostAndPath.slice(slashIdx + 1).trim().length > 0;
}

export default async function dbConnect(): Promise<typeof mongoose> {
  if (cached.conn) return cached.conn;

  const uri = process.env.MONGODB_URI;
  if (!uri) {
    throw new Error(
      'MONGODB_URI environment variable is not set. Add it in .env.local or deployment settings.'
    );
  }

  if (!cached.promise) {
    cached.promise = mongoose.connect(uri, {
      autoIndex: process.env.NODE_ENV !== 'production',
      bufferCommands: false,
      maxPoolSize: 10,
      serverSelectionTimeoutMS: 10000,
      ...(hasExplicitDbName(uri) ? {} : { dbName: 'agro-media-flow' }),
    });
  }

  try {
    cached.conn = await cached.promise;
    if (!cached.loggedConnected) {
      cached.loggedConnected = true;
      const dbName = cached.conn.connection.name || 'default';
      const host = cached.conn.connection.host || 'unknown-host';
      console.log(`[DB] MongoDB connected -> db: "${dbName}" @ ${host}`);
    }
  } catch (err) {
    cached.promise = null;
    cached.loggedConnected = false;
    const msg = err instanceof Error ? err.message : String(err);
    console.error(`[DB] MongoDB connection failed -> ${msg}`);
    throw err;
  }

  return cached.conn;
}
