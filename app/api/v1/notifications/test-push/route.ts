import { NextResponse } from 'next/server';
import { getAuthSession } from '@/lib/auth-helpers';
import { sendPushNotificationToUser } from '@/lib/server/push-service';
import { prisma } from '@/lib/prisma';

export async function POST(request: Request) {
  try {
    const session = await getAuthSession(request);
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const userId = session.user.id;
    const count = await prisma.pushSubscription.count({ where: { userId } });

    // Always create an in-app notification so the notification center immediately reflects the test
    await prisma.notification.create({
      data: {
        userId,
        title: 'Bachat Test Notification',
        message: 'Notifications are working! You will receive timely alerts for unpaid bills and due recurring items.',
        type: 'SYSTEM',
        status: 'unread',
        actionUrl: '/transactions',
      },
    });

    let res = { successCount: 0, failureCount: 0 };
    if (count > 0) {
      res = await sendPushNotificationToUser(userId, {
        title: 'Bachat Test Notification',
        body: 'Push notifications are working perfectly on this device!',
        url: '/notifications',
        type: 'SYSTEM',
      });
    }

    return NextResponse.json({
      success: true,
      result: res,
      message: count > 0
        ? `Sent test push notification to ${count} registered device(s).`
        : 'Created test notification in your Notification Center.',
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
