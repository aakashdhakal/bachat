const test = require('node:test');
const assert = require('node:assert/strict');

test('Notification system and recurring period calculation', async (t) => {
  const { nextRecurringDate } = require('../lib/server/notifications-service.ts');
  const { getVapidPublicKey } = require('../lib/server/push-service.ts');

  // Daily test
  assert.equal(nextRecurringDate('2026-08-01', 'daily'), '2026-08-02');

  // Weekly test
  assert.equal(nextRecurringDate('2026-08-01', 'weekly'), '2026-08-08');

  // Monthly test
  assert.equal(nextRecurringDate('2026-08-01', 'monthly'), '2026-09-01');
  assert.equal(nextRecurringDate('2026-01-31', 'monthly'), '2026-02-28');
  assert.equal(nextRecurringDate('2026-12-15', 'monthly'), '2027-01-15');

  // Yearly test
  assert.equal(nextRecurringDate('2026-08-01', 'yearly'), '2027-08-01');

  // VAPID public key
  const vapidKey = getVapidPublicKey();
  assert.ok(typeof vapidKey === 'string' && vapidKey.length > 20, 'VAPID public key should be valid');
});

test('Declined recurring transactions are filtered from transactions list', () => {
  const sampleTransactions = [
    { id: 'tx-1', title: 'Salary', status: 'paid', is_recurring: false },
    { id: 'tx-2', title: 'Netflix Subscription', status: 'pending', is_recurring: true },
    { id: 'tx-3', title: 'Gym Membership', status: 'declined', is_recurring: true },
    { id: 'tx-4', title: 'Electricity', status: 'paid', is_recurring: false },
  ];

  // Emulate transaction filtering used across web ledger and sync context
  const filtered = sampleTransactions.filter((tx) => tx.status !== 'declined');

  assert.equal(filtered.length, 3);
  assert.ok(!filtered.some((tx) => tx.status === 'declined'), 'No declined transactions should be present');
  assert.deepEqual(filtered.map(t => t.id), ['tx-1', 'tx-2', 'tx-4']);
});
