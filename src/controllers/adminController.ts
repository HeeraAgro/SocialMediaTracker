import { NextResponse } from 'next/server';
import { resetDemoDatabase } from '@/lib/seedData';

export async function resetDemoController(): Promise<NextResponse> {
  try {
    await resetDemoDatabase();
    return NextResponse.json({ ok: true, message: 'Demo data reset successfully' });
  } catch (error) {
    console.error('resetDemoController error:', error);
    return NextResponse.json({ error: 'Failed to reset demo data' }, { status: 500 });
  }
}
