import { NextRequest, NextResponse } from 'next/server';
import dbConnect from '@/lib/db';
import User from '@/models/User';
import { AUTH_COOKIE_NAME, JWTPayload, shouldUseSecureCookie, signToken } from '@/lib/auth';
import { ensureSeededIfEmpty } from '@/lib/seedData';

export async function loginController(req: NextRequest): Promise<NextResponse> {
  try {
    const body = await req.json();
    const email = String(body?.email || '').trim().toLowerCase();
    const password = String(body?.password || '');

    if (!email || !password) {
      return NextResponse.json({ error: 'Email and password are required' }, { status: 400 });
    }

    await dbConnect();
    await ensureSeededIfEmpty();

    const user = await User.findOne({ email }).select('+password');
    if (!user || !user.active) {
      return NextResponse.json({ error: 'Invalid login details or inactive account' }, { status: 401 });
    }

    const isValid = await user.comparePassword(password);
    if (!isValid) {
      return NextResponse.json({ error: 'Invalid login details or inactive account' }, { status: 401 });
    }

    const payload: JWTPayload = {
      id: String(user._id),
      role: user.role,
      name: user.name,
      email: user.email,
      employeeId: user.employeeId || '',
    };

    const token = await signToken(payload);
    const res = NextResponse.json({
      user: {
        _id: String(user._id),
        name: user.name,
        email: user.email,
        phone: user.phone || '',
        role: user.role,
        employeeId: user.employeeId || '',
        active: user.active,
        joiningDate: user.joiningDate || '',
        createdAt: user.createdAt.toISOString(),
      },
    });

    res.cookies.set(AUTH_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: shouldUseSecureCookie(req),
      path: '/',
      maxAge: 60 * 60 * 24 * 7,
    });

    return res;
  } catch (error) {
    console.error('loginController error:', error);
    return NextResponse.json({ error: 'Unable to sign in. Check database connection.' }, { status: 500 });
  }
}

export async function logoutController(req: NextRequest): Promise<NextResponse> {
  const res = NextResponse.json({ ok: true });
  res.cookies.set(AUTH_COOKIE_NAME, '', {
    httpOnly: true,
    sameSite: 'lax',
    secure: shouldUseSecureCookie(req),
    path: '/',
    maxAge: 0,
  });
  return res;
}

export async function meController(user: JWTPayload): Promise<NextResponse> {
  await dbConnect();
  const dbUser = await User.findById(user.id).lean();
  if (!dbUser || !dbUser.active) {
    return NextResponse.json({ error: 'Account inactive or not found' }, { status: 401 });
  }

  return NextResponse.json({
    user: {
      _id: String(dbUser._id),
      name: dbUser.name,
      email: dbUser.email,
      phone: dbUser.phone || '',
      role: dbUser.role,
      employeeId: dbUser.employeeId || '',
      active: dbUser.active,
      joiningDate: dbUser.joiningDate || '',
      createdAt: dbUser.createdAt ? new Date(dbUser.createdAt).toISOString() : '',
    },
  });
}
