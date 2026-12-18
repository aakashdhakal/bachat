import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import bcrypt from 'bcryptjs';
import { signJwtToken } from '@/lib/auth-helpers';
import { verifyMfaToken } from '@/lib/utils/mfa';
import { createMobileSession } from '@/lib/server/mobile-session';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { email, password, totpCode } = body;
    const isNativeSession = body.sessionType === 'native';

    if (!email || !password) {
      return NextResponse.json(
        { error: 'Email and password are required' },
        { status: 400 }
      );
    }

    const normalizedEmail = String(email).trim().toLowerCase();

    const user = await prisma.user.findUnique({
      where: { email: normalizedEmail },
      include: { settings: true }
    });

    if (!user || !user.password) {
      return NextResponse.json({ error: 'Invalid credentials' }, { status: 401 });
    }

    const isValid = await bcrypt.compare(password, user.password);
    if (!isValid) {
      return NextResponse.json({ error: 'Invalid credentials' }, { status: 401 });
    }

    // Native sessions use password-only login; other sessions retain MFA.
    if (user.twoFactorEnabled && !isNativeSession) {
      if (!totpCode) {
        return NextResponse.json({
          mfaRequired: true,
          message: 'Two-factor authentication code required',
        }, { status: 200 });
      }
      const isTotpValid = verifyMfaToken(String(totpCode), user.twoFactorSecret || '');
      if (!isTotpValid) {
        return NextResponse.json({ error: 'Invalid 2FA verification code' }, { status: 401 });
      }
    }

    // Generate JWT token for mobile / API client
    const nativeSession = isNativeSession ? await createMobileSession(user.id) : null;
    const token = nativeSession?.token ?? await signJwtToken({
      id: user.id,
      email: user.email || normalizedEmail,
      name: user.name || null,
      role: user.role || 'USER',
    });

    return NextResponse.json({
      message: 'Authentication successful',
      token,
      expiresAt: nativeSession?.expiresAt,
      sessionType: nativeSession ? 'native' : 'jwt',
      user: {
        id: user.id,
        email: user.email,
        name: user.name || user.email?.split('@')[0] || '',
        full_name: user.name || user.email?.split('@')[0] || '',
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
