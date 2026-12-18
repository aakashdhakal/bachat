import { prisma } from '@/lib/prisma';
import { PushDeviceTarget } from './types';

export interface RegisterDeviceParams {
  userId: string;
  deviceId: string;
  platform: 'android' | 'ios' | 'web';
  fcmToken: string;
  firebaseProjectId?: string | null;
  deviceName?: string | null;
}

/**
 * Registers or updates a client push device for a user.
 * Handles token rotation, re-registration, and prevents duplicate token hijacking.
 */
export async function registerPushDevice(params: RegisterDeviceParams) {
  const { userId, deviceId, platform, fcmToken, firebaseProjectId, deviceName } = params;

  if (!deviceId || !deviceId.trim()) {
    throw new Error('deviceId is required');
  }

  if (!fcmToken || !fcmToken.trim()) {
    throw new Error('fcmToken is required');
  }

  // If this token was previously linked to another user, revoke it from them
  await prisma.pushDevice.deleteMany({
    where: {
      fcmToken,
      userId: { not: userId },
    },
  });

  const now = new Date();

  return prisma.pushDevice.upsert({
    where: {
      userId_deviceId: {
        userId,
        deviceId,
      },
    },
    create: {
      userId,
      deviceId,
      platform,
      fcmToken,
      firebaseProjectId: firebaseProjectId || null,
      deviceName: deviceName || null,
      enabled: true,
      last_registered_at: now,
      last_active_at: now,
    },
    update: {
      platform,
      fcmToken,
      firebaseProjectId: firebaseProjectId || null,
      deviceName: deviceName || null,
      enabled: true,
      last_registered_at: now,
      last_active_at: now,
    },
  });
}

/**
 * Updates last active timestamp for a device.
 */
export async function touchPushDevice(userId: string, deviceId: string) {
  return prisma.pushDevice.updateMany({
    where: { userId, deviceId },
    data: { last_active_at: new Date() },
  });
}

/**
 * Unregisters / disables a device for a user.
 */
export async function unregisterPushDevice(userId: string, deviceId: string) {
  return prisma.pushDevice.deleteMany({
    where: {
      userId,
      deviceId,
    },
  });
}

/**
 * Retrieves all active push device targets for a user.
 */
export async function getUserPushDeviceTargets(userId: string): Promise<PushDeviceTarget[]> {
  const devices = await prisma.pushDevice.findMany({
    where: {
      userId,
      enabled: true,
    },
    select: {
      id: true,
      deviceId: true,
      platform: true,
      fcmToken: true,
      firebaseProjectId: true,
      deviceName: true,
    },
  });

  return devices;
}

/**
 * Deactivates or removes expired or invalid tokens returned by push providers.
 */
export async function deactivateInvalidTokens(invalidTokens: string[]) {
  if (!invalidTokens.length) return;

  await prisma.pushDevice.updateMany({
    where: {
      fcmToken: { in: invalidTokens },
    },
    data: {
      enabled: false,
    },
  });
}
