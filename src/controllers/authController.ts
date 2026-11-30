import bcrypt from 'bcryptjs';
import { NextRequest, NextResponse } from 'next/server';
import dbConnect from '@/lib/db';
import User from '@/models/User';
import { AUTH_COOKIE_NAME, JWTPayload, shouldUseSecureCookie, signToken } from '@/lib/auth';
import { getVerifiedActiveUser, primeVerifiedActiveUser } from '@/lib/authUserCache';
import { ensureSeededIfEmpty } from '@/lib/seedData';
import { IUser } from '@/types';

const LOGIN_USER_PROJECTION = 'name email phone role employeeId active joiningDate createdAt password';

export async function loginController(req: NextRequest): Promise<NextResponse> {
  try {
    const body = await req.json();
    const email = String(body?.email || '').trim().toLowerCase();
    const password = String(body?.password || '');

    if (!email || !password) {
      return NextResponse.json({ error: 'Email and password are required' }, { status: 400 });
    }

    await dbConnect();

    let user = await User.findOne({ email }).select(LOGIN_USER_PROJECTION).lean();
    if (!user) {
      const didSeed = await ensureSeededIfEmpty();
      if (didSeed) {
        user = await User.findOne({ email }).select(LOGIN_USER_PROJECTION).lean();
      }
    }

    if (!user || !user.active) {
      return NextResponse.json({ error: 'Invalid login details or inactive account' }, { status: 401 });
    }

    const isValid = await bcrypt.compare(password, user.password);
    if (!isValid) {
      return NextResponse.json({ error: 'Invalid login details or inactive account' }, { status: 401 });
    }

    const serializedUser: IUser = {
      _id: String(user._id),
      name: user.name,
      email: user.email,
      phone: user.phone || '',
      role: user.role,
      employeeId: user.employeeId || '',
      active: user.active,
      joiningDate: user.joiningDate || '',
      createdAt: user.createdAt ? new Date(user.createdAt).toISOString() : '',
    };

    const payload: JWTPayload = {
      id: serializedUser._id,
      role: serializedUser.role,
      name: serializedUser.name,
      email: serializedUser.email,
      employeeId: serializedUser.employeeId || '',
    };

    primeVerifiedActiveUser(serializedUser);

    const token = await signToken(payload);
    const res = NextResponse.json({ user: serializedUser });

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
  const verifiedUser = await getVerifiedActiveUser(user.id);
  if (!verifiedUser) {
    return NextResponse.json({ error: 'Account inactive or not found' }, { status: 401 });
  }

  return NextResponse.json({ user: verifiedUser });
}
