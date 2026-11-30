import { NextRequest } from 'next/server';
import { logoutController } from '@/controllers/authController';

export async function POST(req: NextRequest) {
  return logoutController(req);
}
