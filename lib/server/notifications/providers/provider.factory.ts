import { NotificationProvider } from './provider.interface';
import { NoneProvider } from './none.provider';

const noneProviderInstance = new NoneProvider();

/**
 * Returns the currently active notification provider (in-app notifications).
 */
export async function getActiveNotificationProvider(): Promise<NotificationProvider> {
  return noneProviderInstance;
}

/**
 * Returns a specific provider by name.
 */
export function getNotificationProviderByName(_name?: 'none' | 'fcm'): NotificationProvider {
  return noneProviderInstance;
}
