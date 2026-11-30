import { NextRequest, NextResponse } from 'next/server';
import { AUTH_COOKIE_NAME, JWTPayload, verifyToken } from '@/lib/auth';
import dbConnect from '@/lib/db';
import User from '@/models/User';
import { Role } from '@/types';

export interface AuthContext {
  user: JWTPayload;
}

type RouteContext = {
  params: Promise<Record<string, string>>;
};

export type AuthenticatedHandler = (
  req: NextRequest,
  context: { params: Record<string, string>; user: JWTPayload }
) => Promise<NextResponse>;

/**
 * Higher-Order Function middleware for Next.js App Router API routes.
 * Validates the httpOnly JWT cookie, verifies the user exists and is active in MongoDB,
 * and enforces optional role-based access control.
 */
export function withAuth(handler: AuthenticatedHandler, allowedRoles?: Role[]) {
  return async (req: NextRequest, routeContext: RouteContext): Promise<NextResponse> => {
    try {
      const token = req.cookies.get(AUTH_COOKIE_NAME)?.value;
      if (!token) {
        return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
      }

      const payload = await verifyToken(token);
      if (!payload) {
        return NextResponse.json({ error: 'Invalid or expired session' }, { status: 401 });
      }

      await dbConnect();
      const dbUser = await User.findById(payload.id).lean();
      if (!dbUser || !dbUser.active) {
        return NextResponse.json({ error: 'Account inactive or not found' }, { status: 401 });
      }

      const freshUser: JWTPayload = {
        id: String(dbUser._id),
        role: dbUser.role,
        name: dbUser.name,
        email: dbUser.email,
        employeeId: dbUser.employeeId || '',
      };

      if (allowedRoles && allowedRoles.length > 0 && !allowedRoles.includes(freshUser.role)) {
        return NextResponse.json({ error: 'Forbidden: insufficient role permissions' }, { status: 403 });
      }

      const resolvedParams = routeContext?.params ? await routeContext.params : {};
      return await handler(req, { params: resolvedParams, user: freshUser });
    } catch (error) {
      console.error('API Auth Middleware Error:', error);
      return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
    }
  };
}
