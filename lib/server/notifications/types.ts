export type NotificationCategory = 'bills' | 'recurring' | 'transactions' | 'budgets' | 'system';

export type NotificationType =
  | 'BILL_UNPAID'
  | 'BILL_OVERDUE'
  | 'RECURRING_DUE'
  | 'BUDGET_EXCEEDED'
  | 'TRANSACTION'
  | 'SYSTEM';

export type DeliveryChannel = 'inApp' | 'push';

export interface NotificationPayload {
  userId: string;
  title: string;
  message: string;
  type: NotificationType;
  category: NotificationCategory;
  actionType?: string;
  actionUrl?: string;
  data?: Record<string, any>;
  idempotencyKey?: string;
  expiresAt?: Date;
}

export interface PushDeviceTarget {
  id: string;
  deviceId: string;
  platform: string; // 'android' | 'ios' | 'web'
  fcmToken: string;
  firebaseProjectId?: string | null;
  deviceName?: string | null;
}

export interface ProviderDeliveryResult {
  success: boolean;
  sentTokens: string[];
  invalidTokens: string[];
  errors: Array<{ token: string; error: string }>;
}

export interface FCMConfig {
  enabled: boolean;
  projectId: string;
  clientProjectId?: string; // Target mobile app Firebase Project ID
  serviceAccount?: any;     // Raw service account object (server only)
  lastTestedAt?: string;
  lastTestStatus?: 'success' | 'failed';
  lastTestError?: string | null;
}

export interface PublicFCMConfig {
  enabled: boolean;
  configured: boolean;
  projectId: string;
  clientProjectId: string;
  lastTestedAt?: string;
  lastTestStatus?: 'success' | 'failed';
  lastTestError?: string | null;
}

export interface UserPreferencesMap {
  [category: string]: {
    inApp: boolean;
    push: boolean;
  };
}
