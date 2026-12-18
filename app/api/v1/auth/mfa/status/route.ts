import { NextResponse } from 'next/server';
import { getAuthSession } from '@/lib/auth-helpers';
import { prisma } from '@/lib/prisma';

export async function GET(request: Request) {
  try {
    const session = await getAuthSession(request);
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const user = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: {
        twoFactorEnabled: true
      }
    });

    return NextResponse.json({
      enabled: Boolean(user?.twoFactorEnabled)
    });

  } catch (error: any) {
    console.error('MFA status error:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to check MFA status.' },
      { status: 500 }
    );
  }
}
