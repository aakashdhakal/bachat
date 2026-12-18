import { NextResponse } from 'next/server';
import { getAuthSession } from '@/lib/auth-helpers';
import { prisma } from '@/lib/prisma';
import {
  getUserNotifications,
  checkAndGenerateNotifications,
  markNotificationAsRead,
  markAllNotificationsAsRead,
  deleteNotificationById,
  clearAllNotifications,
} from '@/lib/server/notifications-service';

export async function GET(request: Request) {
  try {
    const session = await getAuthSession(request);
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const userId = session.user.id;
    const url = new URL(request.url);
    const shouldCheck = url.searchParams.get('check') !== '0';
    const status = url.searchParams.get('status');
    const category = url.searchParams.get('category');
    const page = parseInt(url.searchParams.get('page') || '1', 10);
    const limitParam = url.searchParams.get('limit');
    const limit = limitParam ? parseInt(limitParam, 10) : 50;
    const skip = (Math.max(1, page) - 1) * limit;

    if (shouldCheck) {
      await checkAndGenerateNotifications(userId).catch((err) =>
        console.error('[Notification Check Error]:', err)
      );
    }

    const where: any = { userId };
    if (status && status !== 'all') {
      where.status = status;
    } else {
      where.status = { not: 'archived' };
    }

    const [total, notifications, unreadCount] = await Promise.all([
      prisma.notification.count({ where }),
      prisma.notification.findMany({
        where,
        orderBy: { created_at: 'desc' },
        take: limit,
        skip,
      }),
      prisma.notification.count({
        where: { userId, status: 'unread' },
      }),
    ]);

    // Optional category filter in-memory if stored in data.category
    const filteredNotifications = category && category !== 'all'
      ? notifications.filter((n) => (n.data as any)?.category === category)
      : notifications;

    return NextResponse.json({
      notifications: filteredNotifications,
      unreadCount,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const session = await getAuthSession(request);
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const userId = session.user.id;
    const { action, id } = await request.json();

    switch (action) {
      case 'markRead': {
        if (!id) return NextResponse.json({ error: 'Notification ID required' }, { status: 400 });
        await markNotificationAsRead(userId, id);
        return NextResponse.json({ success: true });
      }
      case 'markAllRead': {
        await markAllNotificationsAsRead(userId);
        return NextResponse.json({ success: true });
      }
      case 'delete': {
        if (!id) return NextResponse.json({ error: 'Notification ID required' }, { status: 400 });
        await deleteNotificationById(userId, id);
        return NextResponse.json({ success: true });
      }
      case 'clearAll': {
        await clearAllNotifications(userId);
        return NextResponse.json({ success: true });
      }
      case 'check': {
        await checkAndGenerateNotifications(userId);
        const notifications = await getUserNotifications(userId);
        const unreadCount = notifications.filter((n) => n.status === 'unread').length;
        return NextResponse.json({ success: true, notifications, unreadCount });
      }
      default:
        return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
    }
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const session = await getAuthSession(request);
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const url = new URL(request.url);
    const id = url.searchParams.get('id');

    if (id) {
      await deleteNotificationById(session.user.id, id);
      return NextResponse.json({ success: true, message: 'Notification deleted' });
    }

    await clearAllNotifications(session.user.id);
    return NextResponse.json({ success: true, message: 'All notifications cleared' });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

