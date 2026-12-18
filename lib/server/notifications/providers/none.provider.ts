import { NotificationProvider } from './provider.interface';
import { NotificationPayload, PushDeviceTarget, ProviderDeliveryResult } from '../types';

export class NoneProvider implements NotificationProvider {
  readonly name = 'none' as const;

  async send(
    _payload: NotificationPayload,
    targets: PushDeviceTarget[]
  ): Promise<ProviderDeliveryResult> {
    // In-app notifications only, no external push requests
    return {
      success: true,
      sentTokens: targets.map((t) => t.fcmToken),
      invalidTokens: [],
      errors: [],
    };
  }

  async testConnection(): Promise<{ valid: boolean; error?: string }> {
    return { valid: true };
  }
}
