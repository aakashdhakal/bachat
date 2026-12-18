import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function GET() {
  try {
    const userCount = await prisma.user.count();
    const isFirstUser = userCount === 0;

    // Check if registration is enabled (stored in settings or default false if user exists)
    let registrationEnabled = isFirstUser; // Always allow first super admin creation

    if (!isFirstUser) {
      // Find super admin or system settings if registration is allowed
      const superAdmin = await prisma.user.findFirst({
        where: { role: 'SUPER_ADMIN' },
        include: { settings: true }
      });
      // By default, public signups are disabled after super admin is setup unless explicitly allowed
      registrationEnabled = false;
    }

    return NextResponse.json({
      isFirstUser,
      registrationEnabled,
      userCount
    });
  } catch (err: any) {
    return NextResponse.json(
      { isFirstUser: false, registrationEnabled: false, userCount: 0 },
      { status: 200 }
    );
  }
}
