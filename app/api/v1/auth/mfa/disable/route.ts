import { NextResponse } from 'next/server';
import { getAuthSession } from '@/lib/auth-helpers';
import { prisma } from '@/lib/prisma';
import bcrypt from 'bcryptjs';

export async function POST(request: Request) {
  try {
    const session = await getAuthSession(request);
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json().catch(() => ({}));
    const { password } = body;

    const user = await prisma.user.findUnique({
      where: { id: session.user.id }
    });

    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    // If user has a password set, verify it for security before disabling 2FA
    if (user.password) {
      if (!password) {
        return NextResponse.json(
          { error: 'Please enter your current account password to disable 2FA.' },
          { status: 400 }
        );
      }
      const isPasswordValid = await bcrypt.compare(password, user.password);
      if (!isPasswordValid) {
        return NextResponse.json(
          { error: 'Incorrect account password.' },
          { status: 400 }
        );
      }
    }

    // Disable 2FA and remove secret
    await prisma.user.update({
      where: { id: user.id },
      data: {
        twoFactorEnabled: false,
        twoFactorSecret: null
      }
    });

    return NextResponse.json({
      success: true,
      message: 'Two-factor authentication has been disabled.'
    });

  } catch (error: any) {
    console.error('MFA disable error:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to disable 2FA.' },
      { status: 500 }
    );
  }
}
