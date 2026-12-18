import { prisma } from '@/lib/prisma';
import { NotificationCategory, DeliveryChannel, UserPreferencesMap } from './types';

export const ALL_NOTIFICATION_CATEGORIES: NotificationCategory[] = [
  'bills',
  'recurring',
  'transactions',
  'budgets',
  'system',
];

/**
 * Retrieves a user's notification preferences for all categories.
 * Defaults to true for any category not explicitly customized.
 */
export async function getUserNotificationPreferences(userId: string): Promise<UserPreferencesMap> {
  const records = await prisma.notificationPreference.findMany({
    where: { userId },
  });

  const recordMap = new Map(records.map((r) => [r.category, r]));

  const result: UserPreferencesMap = {};

  for (const cat of ALL_NOTIFICATION_CATEGORIES) {
    const existing = recordMap.get(cat);
    result[cat] = {
      inApp: existing ? existing.inApp : true,
      push: existing ? existing.push : true,
    };
  }

  return result;
}

/**
 * Updates or upserts user notification preferences.
 */
export async function updateUserNotificationPreferences(
  userId: string,
  updates: Array<{ category: string; inApp?: boolean; push?: boolean }>
): Promise<UserPreferencesMap> {
  for (const update of updates) {
    if (!ALL_NOTIFICATION_CATEGORIES.includes(update.category as any)) {
      continue;
    }

    const current = await prisma.notificationPreference.findUnique({
      where: {
        userId_category: {
          userId,
          category: update.category,
        },
      },
    });

    const inApp = update.inApp !== undefined ? update.inApp : current ? current.inApp : true;
    const push = update.push !== undefined ? update.push : current ? current.push : true;

    await prisma.notificationPreference.upsert({
      where: {
        userId_category: {
          userId,
          category: update.category,
        },
      },
      create: {
        userId,
        category: update.category,
        inApp,
        push,
      },
      update: {
        inApp,
        push,
      },
    });
  }

  return getUserNotificationPreferences(userId);
}

/**
 * Checks whether a notification should be delivered to a user on a given channel.
 */
export async function shouldDeliver(
  userId: string,
  category: NotificationCategory,
  channel: DeliveryChannel
): Promise<boolean> {
  const pref = await prisma.notificationPreference.findUnique({
    where: {
      userId_category: {
        userId,
        category,
      },
    },
  });

  if (!pref) return true; // Default to true if unconfigured

  return channel === 'inApp' ? pref.inApp : pref.push;
}
