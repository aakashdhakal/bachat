import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import bcrypt from 'bcryptjs';
import { signJwtToken } from '@/lib/auth-helpers';
import { STATIC_CATEGORIES } from '@/lib/constants';

export async function GET() {
  try {
    const userCount = await prisma.user.count();
    return NextResponse.json({
      isFirstUser: userCount === 0,
      registrationEnabled: userCount === 0,
      userCount,
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err.message || 'Internal server error', isFirstUser: false, registrationEnabled: false, userCount: 0 },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { email, password, full_name, name, currency } = body;

    if (!email || !password) {
      return NextResponse.json(
        { error: 'Email and password are required.' },
        { status: 400 }
      );
    }

    const userCount = await prisma.user.count();

    // If not first user, check if registration is restricted
    if (userCount > 0) {
      return NextResponse.json(
        { error: 'Public user registration is disabled by the Super Admin.' },
        { status: 403 }
      );
    }

    const existingUser = await prisma.user.findUnique({
      where: { email: String(email).trim().toLowerCase() },
    });

    if (existingUser) {
      return NextResponse.json(
        { error: 'User with this email already exists.' },
        { status: 400 }
      );
    }

    const role = 'SUPER_ADMIN';
    const hashedPassword = await bcrypt.hash(password, 10);

    const user = await prisma.user.create({
      data: {
        email: String(email).trim().toLowerCase(),
        password: hashedPassword,
        name: full_name || name || 'Super Admin',
        role,
        settings: {
          create: {
            currency: currency || 'NPR',
            dateSystem: 'BS'
          },
        },
      },
      include: {
        settings: true,
      }
    });

    const token = await signJwtToken({
      id: user.id,
      email: user.email || String(email),
      name: user.name,
      role: user.role,
    });

    return NextResponse.json({
      message: 'Super Admin created successfully.',
      token,
      user: {
        id: user.id,
        email: user.email || String(email),
        name: user.name,
        role: user.role,
        currency: user.settings?.currency || 'NPR',
        dateSystem: user.settings?.dateSystem || 'BS',
      }
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err.message || 'Internal server error' },
      { status: 500 }
    );
  }
}
