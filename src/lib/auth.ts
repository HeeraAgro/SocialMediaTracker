import { SignJWT, jwtVerify } from 'jose';
import { Role } from '@/types';

export const AUTH_COOKIE_NAME = 'agro_token';

function getSecretKey(): Uint8Array {
  const secret = process.env.JWT_SECRET || 'agro-media-flow-dev-secret-key-change-in-prod-2026';
  return new TextEncoder().encode(secret);
}

export interface JWTPayload {
  id: string;
  role: Role;
  name: string;
  email: string;
  employeeId?: string;
}

export async function signToken(payload: JWTPayload): Promise<string> {
  return new SignJWT({
    id: payload.id,
    role: payload.role,
    name: payload.name,
    email: payload.email,
    employeeId: payload.employeeId || '',
  })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('7d')
    .sign(getSecretKey());
}

export async function verifyToken(token: string): Promise<JWTPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getSecretKey());
    if (!payload.id || !payload.role || !payload.email) return null;
    return {
      id: String(payload.id),
      role: payload.role as Role,
      name: String(payload.name || ''),
      email: String(payload.email),
      employeeId: payload.employeeId ? String(payload.employeeId) : '',
    };
  } catch {
    return null;
  }
}

export function shouldUseSecureCookie(req?: Request): boolean {
  if (process.env.COOKIE_SECURE === 'true') return true;
  if (process.env.COOKIE_SECURE === 'false') return false;
  if (!req) return process.env.VERCEL === '1';
  const proto = req.headers.get('x-forwarded-proto');
  if (proto) return proto.split(',')[0].trim() === 'https';
  return req.url.startsWith('https://');
}
