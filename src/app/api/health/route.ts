import { NextResponse } from 'next/server';

export async function GET() {
  return NextResponse.json({ ok: true, service: 'agro-media-flow', timestamp: new Date().toISOString() });
}
