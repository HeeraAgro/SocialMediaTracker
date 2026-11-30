import { NextRequest, NextResponse } from 'next/server';
import { AUTH_COOKIE_NAME, verifyToken } from '@/lib/auth';

const PUBLIC_PATHS = ['/login', '/api/auth/login', '/api/auth/logout', '/api/health'];

function noStoreRedirect(url: URL): NextResponse {
  const res = NextResponse.redirect(url);
  res.headers.set('Cache-Control', 'no-store, must-revalidate');
  return res;
}

export async function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;

  if (
    pathname.startsWith('/_next') ||
    pathname.startsWith('/favicon.ico') ||
    pathname.match(/\.(svg|png|jpg|jpeg|gif|webp|ico|css|js)$/)
  ) {
    return NextResponse.next();
  }

  const token = req.cookies.get(AUTH_COOKIE_NAME)?.value;
  const session = token ? await verifyToken(token) : null;

  const isPublic = PUBLIC_PATHS.some((p) => pathname === p || pathname.startsWith(p + '/'));

  if (pathname === '/login') {
    if (session) {
      return noStoreRedirect(new URL('/dashboard', req.url));
    }
    return NextResponse.next();
  }

  if (isPublic) {
    return NextResponse.next();
  }

  if (!session) {
    if (pathname.startsWith('/api/')) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const loginUrl = new URL('/login', req.url);
    return noStoreRedirect(loginUrl);
  }

  // Admin-only pages guard
  const adminOnlyPages = ['/team', '/reports', '/activity', '/settings'];
  if (
    adminOnlyPages.some((p) => pathname === p || pathname.startsWith(p + '/')) &&
    session.role !== 'Admin'
  ) {
    return noStoreRedirect(new URL('/dashboard', req.url));
  }

  // My Tasks is for downstream production roles only (not Admin or Shooting)
  if (
    (pathname === '/tasks' || pathname.startsWith('/tasks/')) &&
    (session.role === 'Admin' || session.role === 'Shooting')
  ) {
    return noStoreRedirect(new URL('/dashboard', req.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};
