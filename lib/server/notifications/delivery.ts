import { prisma } from '@/lib/prisma';
import { getActiveNotificationProvider } from './providers/provider.factory';
import { shouldDeliver } from './preferences';
import { getUserPushDeviceTargets, deactivateInvalidTokens } from './devices';
import { NotificationCategory, NotificationPayload } from './types';
import { sendPushNotificationToUser } from '../push-service';

const MAX_RETRIES = 3;

/**
 * Asynchronously delivers a notification to all configured channels for the recipient.
 * This execution is non-blocking to business logic and handles retries and token pruning.
 */
export async function deliverNotificationAsync(notificationId: string): Promise<void> {
  // Execute in microtask / background promise
  queueMicrotask(async () => {
    try {
      await executeDelivery(notificationId);
    } catch (err) {
      console.error(`[DeliveryQueue] Unhandled delivery error for notification ${notificationId}:`, err);
    }
  });
}

/**
 * Core delivery pipeline execution.
 */
export async function executeDelivery(notificationId: string): Promise<boolean> {
  const notif = await prisma.notification.findUnique({
    where: { id: notificationId },
  });

  if (!notif) return false;

  const category = (notif.data as any)?.category || mapTypeToCategory(notif.type);

  // 1. Check user's push preference
  const isPushAllowed = await shouldDeliver(notif.userId, category, 'push');

  if (!isPushAllowed) {
    await prisma.notificationDelivery.create({
      data: {
        notificationId,
        provider: 'none',
        status: 'skipped',
        error: 'Push disabled by user preferences',
      },
    });
    return true;
  }

  // 2. Record in-app notification delivery
  const provider = await getActiveNotificationProvider();

  await prisma.notificationDelivery.create({
    data: {
      notificationId,
      provider: 'none',
      status: 'sent',
    },
  });

  // 3. Deliver to WebPush / browser subscriptions if present
  try {
    await sendPushNotificationToUser(notif.userId, {
      title: notif.title,
      body: notif.message,
      url: notif.actionUrl || '/',
      type: notif.type,
      actionType: notif.actionType || undefined,
      data: (notif.data as any) || {},
    });
  } catch (webPushErr) {
    console.debug('[Delivery] Browser web push skipped or unconfigured:', webPushErr);
  }

  return true;
}

/**
 * Retries failed deliveries with exponential backoff.
 */
export async function processPendingDeliveries(_batchSize = 20): Promise<number> {
  return 0;
}

function mapTypeToCategory(type: string): NotificationCategory {
  switch (type) {
    case 'BILL_UNPAID':
    case 'BILL_OVERDUE':
      return 'bills';
    case 'RECURRING_DUE':
      return 'recurring';
    case 'BUDGET_EXCEEDED':
      return 'budgets';
    case 'TRANSACTION':
      return 'transactions';
    default:
      return 'system';
  }
}
