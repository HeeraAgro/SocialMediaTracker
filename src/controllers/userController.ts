import mongoose from 'mongoose';
import { NextRequest, NextResponse } from 'next/server';
import dbConnect from '@/lib/db';
import User from '@/models/User';
import { EMPLOYEE_ROLES } from '@/lib/constants';
import { JWTPayload } from '@/lib/auth';
import { invalidateVerifiedActiveUser } from '@/lib/authUserCache';
import { Role } from '@/types';

export function serializeUser(u: {
  _id: unknown;
  name: string;
  email: string;
  phone?: string;
  role: Role;
  employeeId?: string;
  active: boolean;
  joiningDate?: string;
  createdAt?: Date | string;
}) {
  return {
    _id: String(u._id),
    name: u.name,
    email: u.email,
    phone: u.phone || '',
    role: u.role,
    employeeId: u.employeeId || '',
    active: u.active,
    joiningDate: u.joiningDate || '',
    createdAt: u.createdAt ? new Date(u.createdAt).toISOString() : '',
  };
}

export async function listUsersController(req: NextRequest): Promise<NextResponse> {
  await dbConnect();
  const { searchParams } = new URL(req.url);
  const role = searchParams.get('role');
  const activeOnly = searchParams.get('activeOnly') === 'true';

  const filter: Record<string, unknown> = {};
  if (role) filter.role = role;
  if (activeOnly) filter.active = true;

  const users = await User.find(filter).sort({ createdAt: 1 }).lean();
  return NextResponse.json({ users: users.map(serializeUser) });
}

export async function createUserController(req: NextRequest): Promise<NextResponse> {
  try {
    const body = await req.json();
    const name = String(body?.name || '').trim();
    const email = String(body?.email || '').trim().toLowerCase();
    const password = String(body?.password || '');
    const phone = String(body?.phone || '').trim();
    const role = String(body?.role || '') as Role;
    const employeeId = String(body?.employeeId || '').trim().toUpperCase();
    const joiningDate = String(body?.joiningDate || '').trim();
    const active = body?.active !== false;

    if (!name || !email || !password || !role) {
      return NextResponse.json({ error: 'Name, email, password, and role are required' }, { status: 400 });
    }
    if (password.length < 6) {
      return NextResponse.json({ error: 'Password must be at least 6 characters' }, { status: 400 });
    }
    if (!EMPLOYEE_ROLES.includes(role)) {
      return NextResponse.json({ error: 'Invalid employee role' }, { status: 400 });
    }
    if (role === 'Shooting' && !employeeId) {
      return NextResponse.json({ error: 'Employee ID is required for Shooting role' }, { status: 400 });
    }

    await dbConnect();

    const existingEmail = await User.findOne({ email }).lean();
    if (existingEmail) {
      return NextResponse.json({ error: 'Email already exists' }, { status: 409 });
    }

    if (role === 'Shooting' && employeeId) {
      const existingEmpId = await User.findOne({ employeeId }).lean();
      if (existingEmpId) {
        return NextResponse.json({ error: 'Shooting ID already exists' }, { status: 409 });
      }
    }

    const created = await User.create({
      name,
      email,
      password,
      phone,
      role,
      employeeId: role === 'Shooting' ? employeeId : '',
      joiningDate,
      active,
    });

    return NextResponse.json({ user: serializeUser(created.toObject()) }, { status: 201 });
  } catch (error) {
    console.error('createUserController error:', error);
    return NextResponse.json({ error: 'Failed to create employee' }, { status: 500 });
  }
}

export async function toggleUserActiveController(
  id: string,
  currentUser: JWTPayload
): Promise<NextResponse> {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    return NextResponse.json({ error: 'Invalid employee ID' }, { status: 400 });
  }
  await dbConnect();
  if (id === currentUser.id) {
    return NextResponse.json({ error: 'Cannot deactivate your own Admin account' }, { status: 400 });
  }

  const user = await User.findById(id);
  if (!user) {
    return NextResponse.json({ error: 'Employee not found' }, { status: 404 });
  }

  user.active = !user.active;
  await user.save();
  invalidateVerifiedActiveUser(id);

  return NextResponse.json({ user: serializeUser(user.toObject()) });
}

export async function updateUserController(
  id: string,
  req: NextRequest,
  currentUser: JWTPayload
): Promise<NextResponse> {
  try {
    const body = await req.json();
    const name = String(body?.name || '').trim();
    const email = String(body?.email || '').trim().toLowerCase();
    const password = String(body?.password || '');
    const phone = String(body?.phone || '').trim();
    const role = String(body?.role || '') as Role;
    const employeeId = String(body?.employeeId || '').trim().toUpperCase();
    const joiningDate = String(body?.joiningDate || '').trim();
    const active = body?.active !== false;

    if (!name || !email || !role) {
      return NextResponse.json({ error: 'Name, email, and role are required' }, { status: 400 });
    }
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json({ error: 'Invalid employee ID' }, { status: 400 });
    }
    if (password && password.length < 6) {
      return NextResponse.json({ error: 'Password must be at least 6 characters' }, { status: 400 });
    }
    if (!EMPLOYEE_ROLES.includes(role)) {
      return NextResponse.json({ error: 'Invalid employee role' }, { status: 400 });
    }
    if (role === 'Shooting' && !employeeId) {
      return NextResponse.json({ error: 'Employee ID is required for Shooting role' }, { status: 400 });
    }
    if (id === currentUser.id && !active) {
      return NextResponse.json({ error: 'Cannot deactivate your own Admin account' }, { status: 400 });
    }

    await dbConnect();
    const user = await User.findById(id);
    if (!user) {
      return NextResponse.json({ error: 'Employee not found' }, { status: 404 });
    }
    if (user.role === 'Admin') {
      return NextResponse.json({ error: 'Cannot modify Admin role from team list' }, { status: 400 });
    }

    const existingEmail = await User.findOne({ email, _id: { $ne: id } }).lean();
    if (existingEmail) {
      return NextResponse.json({ error: 'Email already exists' }, { status: 409 });
    }

    if (role === 'Shooting' && employeeId) {
      const existingEmpId = await User.findOne({ employeeId, _id: { $ne: id } }).lean();
      if (existingEmpId) {
        return NextResponse.json({ error: 'Shooting ID already exists' }, { status: 409 });
      }
    }

    user.name = name;
    user.email = email;
    user.phone = phone;
    user.role = role;
    user.employeeId = role === 'Shooting' ? employeeId : '';
    user.joiningDate = joiningDate;
    user.active = active;
    if (password) {
      user.password = password;
    }

    await user.save();
    invalidateVerifiedActiveUser(id);
    return NextResponse.json({ user: serializeUser(user.toObject()) });
  } catch (error) {
    console.error('updateUserController error:', error);
    return NextResponse.json({ error: 'Failed to update employee' }, { status: 500 });
  }
}
