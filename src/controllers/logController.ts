import { NextRequest, NextResponse } from 'next/server';
import dbConnect from '@/lib/db';
import Log from '@/models/Log';

export async function listLogsController(req?: NextRequest): Promise<NextResponse> {
  await dbConnect();

  const url = req ? new URL(req.url) : null;
  const pageParam = Number(url?.searchParams.get('page') || 1);
  const limitParam = Number(url?.searchParams.get('limit') || 20);
  const search = String(url?.searchParams.get('search') || '').trim();

  const page = Number.isFinite(pageParam) && pageParam > 0 ? Math.floor(pageParam) : 1;
  const limit =
    Number.isFinite(limitParam) && limitParam > 0
      ? Math.min(100, Math.floor(limitParam))
      : 20;

  const filter: Record<string, unknown> = {};
  if (search) {
    const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(escaped, 'i');
    filter.$or = [
      { videoId: regex },
      { action: regex },
      { by: regex },
      { detail: regex },
    ];
  }

  const [total, logs] = await Promise.all([
    Log.countDocuments(filter),
    Log.find(filter)
      .sort({ at: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
  ]);

  const totalPages = Math.max(1, Math.ceil(total / limit));

  return NextResponse.json({
    logs: logs.map((l) => ({
      ...l,
      _id: String(l._id),
      at: new Date(l.at).toISOString(),
    })),
    pagination: {
      page,
      limit,
      total,
      totalPages,
    },
  });
}
