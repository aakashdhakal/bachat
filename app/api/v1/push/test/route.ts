import { NextResponse } from 'next/server';
import { getAuthSession } from '@/lib/auth-helpers';
import { emitNotification } from '@/lib/server/notifications/hub';
import { getUserPushDeviceTargets } from '@/lib/server/notifications/devices';
import { getActiveNotificationProvider } from '@/lib/server/notifications/providers/provider.factory';

export async function POST(request: Request) {
  try {
    const session = await getAuthSession(request);
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const userId = session.user.id;
    const devices = await getUserPushDeviceTargets(userId);
    const provider = await getActiveNotificationProvider();

    const notif = await emitNotification({
      userId,
      title: 'Bachat Test Notification',
      message: 'Push notifications are working properly on your device!',
      type: 'SYSTEM',
      category: 'system',
      actionUrl: '/settings',
      data: { test: true, timestamp: Date.now() },
    });

    return NextResponse.json({
      success: true,
      provider: provider.name,
      registeredDevicesCount: devices.length,
      notification: notif,
      message:
        devices.length > 0
          ? `Dispatched test notification to ${devices.length} registered device(s) via ${provider.name.toUpperCase()}.`
          : 'Created in-app test notification (no active mobile push devices currently registered).',
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
