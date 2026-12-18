import { NextResponse } from 'next/server';
import { getAuthSession } from '@/lib/auth-helpers';
import { registerPushDevice } from '@/lib/server/notifications/devices';
import { prisma } from '@/lib/prisma';

export async function GET(request: Request) {
  try {
    const session = await getAuthSession(request);
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const devices = await prisma.pushDevice.findMany({
      where: {
        userId: session.user.id,
      },
      select: {
        id: true,
        deviceId: true,
        platform: true,
        deviceName: true,
        enabled: true,
        firebaseProjectId: true,
        last_registered_at: true,
        last_active_at: true,
        created_at: true,
      },
      orderBy: { last_active_at: 'desc' },
    });

    return NextResponse.json({ devices });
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

    const body = await request.json();
    const { deviceId, platform, fcmToken, firebaseProjectId, deviceName } = body;

    if (!deviceId) {
      return NextResponse.json({ error: 'Missing deviceId' }, { status: 400 });
    }

    if (!fcmToken) {
      return NextResponse.json({ error: 'Missing fcmToken' }, { status: 400 });
    }

    const validPlatform = ['android', 'ios', 'web'].includes(platform) ? platform : 'android';

    const device = await registerPushDevice({
      userId: session.user.id,
      deviceId: String(deviceId).trim(),
      platform: validPlatform,
      fcmToken: String(fcmToken).trim(),
      firebaseProjectId: firebaseProjectId ? String(firebaseProjectId).trim() : null,
      deviceName: deviceName ? String(deviceName).trim() : null,
    });

    return NextResponse.json({
      success: true,
      device: {
        id: device.id,
        deviceId: device.deviceId,
        platform: device.platform,
        deviceName: device.deviceName,
        enabled: device.enabled,
        last_registered_at: device.last_registered_at,
      },
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
