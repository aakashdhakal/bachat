import { prisma } from '@/lib/prisma';
import { encryptData, decryptData } from './crypto';
import { FCMConfig, PublicFCMConfig } from './types';

const SETTING_KEY = 'fcm_config';

// Hook callback for cache invalidation
let onConfigUpdatedCallback: (() => void) | null = null;

export function registerFCMConfigUpdateListener(cb: () => void) {
  onConfigUpdatedCallback = cb;
}

export function notifyFCMConfigUpdated() {
  if (onConfigUpdatedCallback) {
    onConfigUpdatedCallback();
  }
}

/**
 * Validates whether the given string is a valid Firebase Service Account JSON.
 */
export function validateServiceAccountJson(jsonString: string): {
  valid: boolean;
  parsed?: any;
  error?: string;
} {
  try {
    const parsed = typeof jsonString === 'string' ? JSON.parse(jsonString) : jsonString;

    if (!parsed || typeof parsed !== 'object') {
      return { valid: false, error: 'Service account credentials must be a JSON object.' };
    }

    if (parsed.type !== 'service_account') {
      return {
        valid: false,
        error: `Expected type "service_account", received "${parsed.type}".`,
      };
    }

    if (!parsed.project_id) {
      return { valid: false, error: 'Missing required field "project_id" in service account.' };
    }

    if (!parsed.private_key) {
      return { valid: false, error: 'Missing required field "private_key" in service account.' };
    }

    if (!parsed.client_email) {
      return { valid: false, error: 'Missing required field "client_email" in service account.' };
    }

    return { valid: true, parsed };
  } catch (err: any) {
    return { valid: false, error: `Invalid JSON syntax: ${err.message}` };
  }
}

/**
 * Retrieves the stored FCM configuration.
 * @param includeSecrets If true, decrypts and includes the service account object.
 */
export async function getFCMConfig(includeSecrets = false): Promise<FCMConfig | null> {
  try {
    const setting = await prisma.systemSetting.findUnique({
      where: { key: SETTING_KEY },
    });

    if (setting) {
      const stored = JSON.parse(setting.value);
      let serviceAccount: any = null;

      if (includeSecrets && stored.encryptedServiceAccount) {
        const decryptedJson = decryptData(stored.encryptedServiceAccount);
        serviceAccount = JSON.parse(decryptedJson);
      }

      return {
        enabled: Boolean(stored.enabled),
        projectId: stored.projectId || '',
        clientProjectId: stored.clientProjectId || stored.projectId || '',
        serviceAccount,
        lastTestedAt: stored.lastTestedAt,
        lastTestStatus: stored.lastTestStatus,
        lastTestError: stored.lastTestError,
      };
    }

    // Fallback to environment variables if present
    const envProjectId = process.env.FIREBASE_PROJECT_ID;
    const envServiceAccountStr = process.env.FIREBASE_SERVICE_ACCOUNT;
    const envEnabled = process.env.FCM_ENABLED === 'true';

    if (envProjectId && envServiceAccountStr) {
      let serviceAccount: any = null;
      if (includeSecrets) {
        try {
          serviceAccount = JSON.parse(envServiceAccountStr);
        } catch {}
      }

      return {
        enabled: envEnabled,
        projectId: envProjectId,
        clientProjectId: process.env.FIREBASE_CLIENT_PROJECT_ID || envProjectId,
        serviceAccount,
        lastTestedAt: undefined,
        lastTestStatus: undefined,
        lastTestError: undefined,
      };
    }

    return null;
  } catch (err) {
    console.error('[NotificationSettings] Failed to load FCM configuration:', err);
    return null;
  }
}

/**
 * Retrieves sanitized public configuration for UI display (never leaks private keys).
 */
export async function getPublicFCMConfig(): Promise<PublicFCMConfig> {
  const config = await getFCMConfig(false);

  const setting = await prisma.systemSetting.findUnique({
    where: { key: SETTING_KEY },
  });

  const hasStoredServiceAccount = Boolean(
    setting && JSON.parse(setting.value)?.encryptedServiceAccount
  ) || Boolean(process.env.FIREBASE_SERVICE_ACCOUNT);

  if (!config) {
    return {
      enabled: false,
      configured: false,
      projectId: '',
      clientProjectId: '',
    };
  }

  return {
    enabled: config.enabled,
    configured: Boolean(config.projectId && hasStoredServiceAccount),
    projectId: config.projectId,
    clientProjectId: config.clientProjectId || config.projectId,
    lastTestedAt: config.lastTestedAt,
    lastTestStatus: config.lastTestStatus,
    lastTestError: config.lastTestError,
  };
}

/**
 * Saves FCM configuration securely with AES-256-GCM encryption.
 */
export async function saveFCMConfig(params: {
  enabled: boolean;
  projectId: string;
  clientProjectId?: string;
  serviceAccountJson?: string;
  lastTestStatus?: 'success' | 'failed';
  lastTestError?: string | null;
}): Promise<PublicFCMConfig> {
  const existing = await prisma.systemSetting.findUnique({
    where: { key: SETTING_KEY },
  });

  let encryptedServiceAccount: string | undefined = undefined;

  if (existing) {
    try {
      const parsedExisting = JSON.parse(existing.value);
      encryptedServiceAccount = parsedExisting.encryptedServiceAccount;
    } catch {}
  }

  if (params.serviceAccountJson && params.serviceAccountJson.trim()) {
    const validation = validateServiceAccountJson(params.serviceAccountJson);
    if (!validation.valid) {
      throw new Error(validation.error || 'Invalid service account credentials.');
    }
    encryptedServiceAccount = encryptData(JSON.stringify(validation.parsed));
  }

  const payloadToStore = {
    enabled: params.enabled,
    projectId: params.projectId.trim(),
    clientProjectId: (params.clientProjectId || params.projectId).trim(),
    encryptedServiceAccount,
    lastTestedAt: new Date().toISOString(),
    lastTestStatus: params.lastTestStatus,
    lastTestError: params.lastTestError,
  };

  await prisma.systemSetting.upsert({
    where: { key: SETTING_KEY },
    create: {
      key: SETTING_KEY,
      value: JSON.stringify(payloadToStore),
    },
    update: {
      value: JSON.stringify(payloadToStore),
    },
  });

  notifyFCMConfigUpdated();

  return getPublicFCMConfig();
}
