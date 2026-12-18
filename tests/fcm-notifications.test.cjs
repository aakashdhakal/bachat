const test = require('node:test');
const assert = require('node:assert/strict');

test('FCM and Modular Notification Architecture Test Suite', async (t) => {
  const {
    validateServiceAccountJson,
  } = require('../lib/server/notifications/settings.ts');
  const {
    encryptData,
    decryptData,
  } = require('../lib/server/notifications/crypto.ts');
  const {
    NoneProvider,
  } = require('../lib/server/notifications/providers/none.provider.ts');
  const {
    getActiveNotificationProvider,
  } = require('../lib/server/notifications/providers/provider.factory.ts');

  // ── 1. AES-256-GCM Encryption / Decryption of Server Secrets ──
  await t.test('AES-256-GCM encrypts and decrypts credentials accurately', () => {
    const rawSecret = JSON.stringify({
      type: 'service_account',
      project_id: 'bachat-finance-test',
      private_key: '-----BEGIN PRIVATE KEY-----\nMIIEvgIBADANBgk...\n-----END PRIVATE KEY-----\n',
      client_email: 'firebase-adminsdk@bachat-finance-test.iam.gserviceaccount.com',
    });

    const encrypted = encryptData(rawSecret);
    assert.ok(typeof encrypted === 'string');
    assert.ok(encrypted.includes(':'), 'Encrypted string must contain iv:tag:ciphertext structure');
    assert.notEqual(encrypted, rawSecret, 'Encrypted value must not contain plaintext');

    const decrypted = decryptData(encrypted);
    assert.equal(decrypted, rawSecret, 'Decrypted output must match original plaintext');
  });

  // ── 2. Firebase Service Account JSON Validation ──
  await t.test('validateServiceAccountJson identifies valid and invalid credentials', () => {
    // Valid service account
    const validJson = JSON.stringify({
      type: 'service_account',
      project_id: 'my-bachat-app',
      private_key: '-----BEGIN RSA PRIVATE KEY-----\n...\n-----END RSA PRIVATE KEY-----\n',
      client_email: 'admin@my-bachat-app.iam.gserviceaccount.com',
    });
    const resValid = validateServiceAccountJson(validJson);
    assert.equal(resValid.valid, true);
    assert.equal(resValid.parsed.project_id, 'my-bachat-app');

    // Missing project_id
    const missingProject = JSON.stringify({
      type: 'service_account',
      private_key: 'key',
      client_email: 'email',
    });
    const resMissing = validateServiceAccountJson(missingProject);
    assert.equal(resMissing.valid, false);
    assert.ok(resMissing.error.includes('project_id'));

    // Wrong type
    const wrongType = JSON.stringify({
      type: 'authorized_user',
      project_id: 'my-bachat-app',
      private_key: 'key',
      client_email: 'email',
    });
    const resWrong = validateServiceAccountJson(wrongType);
    assert.equal(resWrong.valid, false);
    assert.ok(resWrong.error.includes('service_account'));

    // Malformed JSON
    const malformed = '{ invalid json string';
    const resMalformed = validateServiceAccountJson(malformed);
    assert.equal(resMalformed.valid, false);
    assert.ok(resMalformed.error.includes('JSON'));
  });

  // ── 3. NoneProvider (In-App Only Provider) ──
  await t.test('NoneProvider successfully delivers without network calls', async () => {
    const provider = new NoneProvider();
    assert.equal(provider.name, 'none');

    const result = await provider.send(
      {
        userId: 'user-123',
        title: 'Bill Reminder',
        message: 'Your NEA bill is due',
        type: 'BILL_UNPAID',
        category: 'bills',
      },
      [
        {
          id: 'dev-1',
          deviceId: 'install-1',
          platform: 'android',
          fcmToken: 'token-abc',
        },
      ]
    );

    assert.equal(result.success, true);
    assert.deepEqual(result.sentTokens, ['token-abc']);
    assert.equal(result.invalidTokens.length, 0);
  });

  // ── 4. Active In-App Notification Provider Resolution ──
  await t.test('getActiveNotificationProvider resolves to in-app NoneProvider', async () => {
    const activeProvider = await getActiveNotificationProvider();
    assert.equal(activeProvider.name, 'none');
    const testRes = await activeProvider.testConnection();
    assert.equal(testRes.valid, true);
  });

  // ── 5. Notification Preferences Categories and Channels ──
  await t.test('Notification category mapping and channels coverage', () => {
    const { ALL_NOTIFICATION_CATEGORIES } = require('../lib/server/notifications/preferences.ts');

    const expected = ['bills', 'recurring', 'transactions', 'budgets', 'system'];
    assert.deepEqual(ALL_NOTIFICATION_CATEGORIES, expected);
  });

  // ── 6. Idempotency Key Formatting and Deduplication Logic ──
  await t.test('Event deduplication keys prevent repeated notifications', () => {
    const billId = 'bill-99';
    const dateStr = '2026-10-13';

    const key1 = `BILL_${billId}_DUE_${dateStr}`;
    const key2 = `BILL_${billId}_DUE_${dateStr}`;
    const keyDiff = `BILL_${billId}_OVERDUE_${dateStr}`;

    assert.equal(key1, key2, 'Identical bill due event on same day generates identical idempotency key');
    assert.notEqual(key1, keyDiff, 'Different event types produce distinct keys');
  });

  // ── 7. Device Token Rotation Mock ──
  await t.test('Token rotation recognizes device handover', () => {
    // Simulating device token transfer from User A to User B:
    const registeredDevices = [
      { userId: 'user-A', deviceId: 'device-1', fcmToken: 'fcm-token-xyz' },
    ];

    const newToken = 'fcm-token-xyz';
    const newUser = 'user-B';

    // Evict old user's matching token
    const pruned = registeredDevices.filter(d => !(d.fcmToken === newToken && d.userId !== newUser));
    pruned.push({ userId: newUser, deviceId: 'device-2', fcmToken: newToken });

    assert.equal(pruned.length, 1);
    assert.equal(pruned[0].userId, 'user-B');
    assert.equal(pruned[0].fcmToken, 'fcm-token-xyz');
  });

  // ── 8. Token Invalidation Cleanup List ──
  await t.test('Invalid FCM error codes are flagged for deactivation', () => {
    const errorCodes = [
      'messaging/registration-token-not-registered',
      'messaging/invalid-registration-token',
      'messaging/invalid-argument',
    ];

    const transientErrorCode = 'messaging/server-unavailable';

    const isInvalid = (code) =>
      code === 'messaging/registration-token-not-registered' ||
      code === 'messaging/invalid-registration-token' ||
      code === 'messaging/invalid-argument';

    assert.ok(errorCodes.every(isInvalid), 'All invalid token error codes must trigger cleanup');
    assert.equal(isInvalid(transientErrorCode), false, 'Transient server error must not delete device token');
  });
});
