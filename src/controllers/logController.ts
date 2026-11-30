import { NextResponse } from 'next/server';
import dbConnect from '@/lib/db';
import Log from '@/models/Log';

export async function listLogsController(): Promise<NextResponse> {
  await dbConnect();
  const logs = await Log.find({}).sort({ at: -1 }).limit(300).lean();
  return NextResponse.json({
    logs: logs.map((l) => ({
      ...l,
      _id: String(l._id),
      at: new Date(l.at).toISOString(),
    })),
  });
}
