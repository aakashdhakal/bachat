import { NextResponse } from 'next/server';
import { getAuthSession } from '@/lib/auth-helpers';
import { prisma } from '@/lib/prisma';

export async function GET(request: Request) {
  try {
    const session = await getAuthSession(request);
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const unreadCount = await prisma.notification.count({
      where: {
        userId: session.user.id,
        status: 'unread',
      },
    });

    return NextResponse.json({ unreadCount, count: unreadCount });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
