import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const { email } = body;

    if (!email) {
      return NextResponse.json({ requires2fa: false });
    }

    const user = await prisma.user.findUnique({
      where: { email: String(email).trim() },
      select: { twoFactorEnabled: true }
    });

    return NextResponse.json({
      requires2fa: Boolean(user?.twoFactorEnabled)
    });
  } catch (error) {
    return NextResponse.json({ requires2fa: false });
  }
}
