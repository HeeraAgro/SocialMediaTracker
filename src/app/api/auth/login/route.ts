import { NextRequest } from 'next/server';
import { loginController } from '@/controllers/authController';

export async function POST(req: NextRequest) {
  return loginController(req);
}
