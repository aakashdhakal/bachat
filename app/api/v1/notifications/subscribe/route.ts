import { NextResponse } from 'next/server';
import { getAuthSession } from '@/lib/auth-helpers';
import {
  savePushSubscription,
  removePushSubscription,
} from '@/lib/server/push-service';

export async function POST(request: Request) {
  try {
    const session = await getAuthSession(request);
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const userId = session.user.id;
    const body = await request.json();

    const { endpoint, type, p256dh, auth, userAgent } = body;

    if (!endpoint) {
      return NextResponse.json({ error: 'Endpoint or push token is required' }, { status: 400 });
    }

    const saved = await savePushSubscription(userId, {
      endpoint,
      type: type || (endpoint.startsWith('ExponentPushToken') ? 'expo' : 'web'),
      p256dh,
      auth,
      userAgent: userAgent || request.headers.get('user-agent') || undefined,
    });

    return NextResponse.json({
      success: true,
      message: 'Push subscription registered successfully',
      subscriptionId: saved.id,
    });
  } catch (err: any) {
    console.error('[Push Subscribe Error]:', err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const session = await getAuthSession(request);
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const { endpoint } = body;

    if (!endpoint) {
      return NextResponse.json({ error: 'Endpoint is required' }, { status: 400 });
    }

    await removePushSubscription(endpoint);

    return NextResponse.json({
      success: true,
      message: 'Push subscription removed successfully',
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
