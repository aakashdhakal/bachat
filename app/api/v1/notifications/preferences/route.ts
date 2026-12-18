import { NextResponse } from 'next/server';
import { getAuthSession } from '@/lib/auth-helpers';
import {
  getUserNotificationPreferences,
  updateUserNotificationPreferences,
  ALL_NOTIFICATION_CATEGORIES,
} from '@/lib/server/notifications/preferences';

export async function GET(request: Request) {
  try {
    const session = await getAuthSession(request);
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const preferences = await getUserNotificationPreferences(session.user.id);

    return NextResponse.json({
      preferences,
      categories: ALL_NOTIFICATION_CATEGORIES,
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    const session = await getAuthSession(request);
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const updates = Array.isArray(body)
      ? body
      : Array.isArray(body.preferences)
      ? body.preferences
      : Object.entries(body.preferences || body).map(([category, prefs]: [string, any]) => ({
          category,
          inApp: prefs?.inApp,
          push: prefs?.push,
        }));

    const updated = await updateUserNotificationPreferences(session.user.id, updates);

    return NextResponse.json({ success: true, preferences: updated });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  return PUT(request);
}
