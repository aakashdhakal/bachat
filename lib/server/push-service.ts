import webpush from 'web-push';
import { prisma } from '@/lib/prisma';

// VAPID keys for Web Push (generate with: npx web-push generate-vapid-keys)
const VAPID_PUBLIC_KEY =
  process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ||
  process.env.VAPID_PUBLIC_KEY ||
  '';

const VAPID_PRIVATE_KEY = process.env.VAPID_PRIVATE_KEY || '';

const VAPID_SUBJECT =
  process.env.VAPID_SUBJECT || 'mailto:support@bachat.np';

let vapidConfigured = false;

function ensureVapidConfig(): boolean {
  if (vapidConfigured) return true;
  if (!VAPID_PUBLIC_KEY || !VAPID_PRIVATE_KEY) {
    return false;
  }
  try {
    webpush.setVapidDetails(
      VAPID_SUBJECT,
      VAPID_PUBLIC_KEY,
      VAPID_PRIVATE_KEY
    );
    vapidConfigured = true;
    return true;
  } catch (err) {
    console.error('[PushService] Failed to set VAPID details:', err);
    return false;
  }
}

export function getVapidPublicKey(): string {
  return VAPID_PUBLIC_KEY;
}

export interface PushPayload {
  title: string;
  body: string;
  url?: string;
  type?: string;
  actionType?: string;
  data?: Record<string, any>;
  tag?: string;
}

/**
 * Dispatches a push notification to all web and mobile subscriptions for a user.
 */
export async function sendPushNotificationToUser(
  userId: string,
  payload: PushPayload
): Promise<{ successCount: number; failureCount: number }> {
  ensureVapidConfig();

  const subscriptions = await prisma.pushSubscription.findMany({
    where: { userId },
  });

  if (!subscriptions.length) {
    return { successCount: 0, failureCount: 0 };
  }

  let successCount = 0;
  let failureCount = 0;

  const promises = subscriptions.map(async (sub) => {
    try {
      // 1. Expo Mobile Push Token
      if (
        sub.type === 'expo' ||
        sub.endpoint.startsWith('ExponentPushToken[') ||
        sub.endpoint.startsWith('ExpoPushToken[')
      ) {
        const expoRes = await fetch('https://exp.host/--/api/v2/push/send', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
          },
          body: JSON.stringify({
            to: sub.endpoint,
            title: payload.title,
            body: payload.body,
            data: {
              url: payload.url,
              type: payload.type,
              actionType: payload.actionType,
              ...(payload.data || {}),
            },
            sound: 'default',
            priority: 'high',
          }),
        });

        if (expoRes.ok) {
          successCount++;
        } else {
          failureCount++;
          const errData = await expoRes.text();
          console.warn('[PushService] Expo push error:', errData);
        }
        return;
      }

      // 2. Standard Web Push (Chrome, Firefox, Edge, Safari, PWA)
      if (sub.p256dh && sub.auth) {
        if (!ensureVapidConfig()) {
          return;
        }
        const pushSubscription = {
          endpoint: sub.endpoint,
          keys: {
            p256dh: sub.p256dh,
            auth: sub.auth,
          },
        };

        const pushData = JSON.stringify({
          title: payload.title,
          body: payload.body,
          url: payload.url || '/',
          type: payload.type,
          actionType: payload.actionType,
          data: payload.data,
          tag: payload.tag || `bachat-${Date.now()}`,
        });

        await webpush.sendNotification(pushSubscription, pushData);
        successCount++;
        return;
      }
    } catch (err: any) {
      failureCount++;
      // If subscription expired or unsubscribed (HTTP 410 Gone or 404 Not Found), remove from DB
      if (err.statusCode === 410 || err.statusCode === 404) {
        console.info(`[PushService] Removing expired subscription: ${sub.endpoint}`);
        await prisma.pushSubscription.delete({ where: { id: sub.id } }).catch(() => {});
      } else {
        console.error('[PushService] Send error for endpoint:', sub.endpoint, err?.message || err);
      }
    }
  });

  await Promise.allSettled(promises);
  return { successCount, failureCount };
}

export async function savePushSubscription(
  userId: string,
  params: {
    endpoint: string;
    type?: string;
    p256dh?: string;
    auth?: string;
    userAgent?: string;
  }
) {
  const { endpoint, type = 'web', p256dh, auth, userAgent } = params;

  return prisma.pushSubscription.upsert({
    where: { endpoint },
    update: {
      userId,
      type,
      p256dh,
      auth,
      userAgent,
      updated_at: new Date(),
    },
    create: {
      userId,
      endpoint,
      type,
      p256dh,
      auth,
      userAgent,
    },
  });
}

export async function removePushSubscription(endpoint: string) {
  return prisma.pushSubscription.deleteMany({
    where: { endpoint },
  });
}
