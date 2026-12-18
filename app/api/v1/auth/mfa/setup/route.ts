import { NextResponse } from 'next/server';
import { getAuthSession } from '@/lib/auth-helpers';
import { prisma } from '@/lib/prisma';
import { generateMfaSetup } from '@/lib/utils/mfa';

export async function POST(request: Request) {
  try {
    const session = await getAuthSession(request);
    if (!session?.user?.id || !session.user.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const user = await prisma.user.findUnique({
      where: { id: session.user.id }
    });

    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }
    if (user.twoFactorEnabled) return NextResponse.json({ error: 'Disable the existing authenticator before setting up another.' }, { status: 409 });

    // Generate new secret & QR code
    const setupData = await generateMfaSetup(user.email || 'user@bachat.app', 'Bachat');

    // Save temporary secret to user record (enabled stays false until verified)
    await prisma.user.update({
      where: { id: user.id },
      data: {
        twoFactorSecret: setupData.secret
      }
    });

    return NextResponse.json({
      success: true,
      secret: setupData.secret,
      otpauthUrl: setupData.otpauthUrl,
      qrCodeDataUrl: setupData.qrCodeDataUrl
    });

  } catch (error: any) {
    console.error('MFA setup error:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to initialize MFA setup.' },
      { status: 500 }
    );
  }
}
