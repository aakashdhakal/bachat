const test = require('node:test');
const assert = require('node:assert/strict');
const { detectLinkedBillConflict } = require('../lib/txn-sync');

test('Conflict detection flags potential duplicate linked bill payment', () => {
  const txWallet = {
    id: 'tx-wallet-1',
    account_id: 'acc-wallet',
    amount: 1983,
    date: '2026-03-10',
    title: 'NEA Electricity Bill',
    vendor_name: 'Wallet',
    merchant_txn_id: 'wallet-idx-12345',
    status: 'paid',
  };

  const txBank = {
    id: 'tx-bank-1',
    account_id: 'acc-nabil',
    amount: 1988.65,
    date: '2026-03-10',
    title: 'NEA Bill Payment',
    vendor_name: 'Nabil Bank',
    merchant_txn_id: 'cips-ref-999',
    status: 'paid',
  };

  const check = detectLinkedBillConflict(txWallet, txBank);
  assert.equal(check.isConflict, true, 'Should detect conflict between linked account payments');
  assert.equal(check.feeDifference, 5.65);
});

test('Conflict detection skips if duplicate was merged and marked declined', () => {
  const txWalletDeclined = {
    id: 'tx-wallet-1',
    account_id: 'acc-wallet',
    amount: 1983,
    date: '2026-03-10',
    title: 'NEA Electricity Bill',
    merchant_txn_id: 'wallet-idx-12345',
    status: 'declined',
    note: 'Merged duplicate with NEA Bill Payment [reconciled_with:tx-bank-1] [conflict_resolved]',
  };

  const txBank = {
    id: 'tx-bank-1',
    account_id: 'acc-nabil',
    amount: 1988.65,
    date: '2026-03-10',
    title: 'NEA Bill Payment',
    merchant_txn_id: 'cips-ref-999',
    status: 'paid',
    note: 'Linked bank payment (Reconciled with NEA Electricity Bill) [reconciled_with:tx-wallet-1] [reconciled_ref:wallet-idx-12345] [conflict_resolved]',
  };

  const check = detectLinkedBillConflict(txWalletDeclined, txBank);
  assert.equal(check.isConflict, false, 'Declined transaction must not trigger a conflict');
});

test('Conflict detection skips if transaction note records prior resolution or reconciliation', () => {
  const txWallet = {
    id: 'tx-wallet-1',
    account_id: 'acc-wallet',
    amount: 1983,
    date: '2026-03-10',
    title: 'NEA Electricity Bill',
    merchant_txn_id: 'wallet-idx-12345',
    status: 'paid',
  };

  const txBankReconciled = {
    id: 'tx-bank-1',
    account_id: 'acc-nabil',
    amount: 1988.65,
    date: '2026-03-10',
    title: 'NEA Bill Payment',
    merchant_txn_id: 'cips-ref-999',
    status: 'paid',
    note: 'Linked bank payment [reconciled_with:tx-wallet-1] [reconciled_ref:wallet-idx-12345] [conflict_resolved]',
  };

  const check = detectLinkedBillConflict(txWallet, txBankReconciled);
  assert.equal(check.isConflict, false, 'Reconciled transaction must not trigger a conflict');
});

test('Conflict detection skips if marked as conflict_dismissed', () => {
  const txWallet = {
    id: 'tx-wallet-1',
    account_id: 'acc-wallet',
    amount: 1983,
    date: '2026-03-10',
    title: 'NEA Electricity Bill',
    status: 'paid',
    note: '[conflict_dismissed:tx-bank-1]',
  };

  const txBank = {
    id: 'tx-bank-1',
    account_id: 'acc-nabil',
    amount: 1988.65,
    date: '2026-03-10',
    title: 'NEA Bill Payment',
    status: 'paid',
    note: '[conflict_dismissed:tx-wallet-1]',
  };

  const check = detectLinkedBillConflict(txWallet, txBank);
  assert.equal(check.isConflict, false, 'Dismissed transaction must not trigger a conflict');
});
