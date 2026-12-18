import { NotificationPayload, PushDeviceTarget, ProviderDeliveryResult } from '../types';

export interface NotificationProvider {
  readonly name: 'none' | 'fcm';
  send(payload: NotificationPayload, targets: PushDeviceTarget[]): Promise<ProviderDeliveryResult>;
  testConnection?(): Promise<{ valid: boolean; error?: string }>;
}
