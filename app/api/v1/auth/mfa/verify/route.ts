import { NextResponse } from 'next/server';
import { getAuthSession } from '@/lib/auth-helpers';
import { prisma } from '@/lib/prisma';
import { verifyMfaToken } from '@/lib/utils/mfa';

export async function POST(request: Request) {
  try {
    const session = await getAuthSession(request);
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json().catch(() => ({}));
    const { token } = body;

    if (!token || String(token).trim().length < 6) {
      return NextResponse.json(
        { error: 'Please provide a valid 6-digit verification code.' },
        { status: 400 }
      );
    }

    const user = await prisma.user.findUnique({
      where: { id: session.user.id }
    });

    if (!user || !user.twoFactorSecret) {
      return NextResponse.json(
        { error: 'No pending MFA setup found. Please start setup again.' },
        { status: 400 }
      );
    }

    const isValid = verifyMfaToken(String(token), user.twoFactorSecret);
    if (!isValid) {
      return NextResponse.json(
        { error: 'Invalid verification code. Please check your authenticator app and try again.' },
        { status: 400 }
      );
    }

    // Enable 2FA on the account
    await prisma.user.update({
      where: { id: user.id },
      data: {
        twoFactorEnabled: true
      }
    });

    return NextResponse.json({
      success: true,
      message: 'Two-factor authentication has been enabled successfully!'
    });

  } catch (error: any) {
    console.error('MFA verify error:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to verify MFA token.' },
      { status: 500 }
    );
  }
}
