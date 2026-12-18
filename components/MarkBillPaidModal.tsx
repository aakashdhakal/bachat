'use client';

import React, { useState, useEffect } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { toast } from '@/components/ui/toast';
import { useBudget, getBillCategoryId } from '@/lib/context/BudgetContext';
import { Bill } from '@/lib/types/budget';
import { maskCurrency, cn } from '@/lib/utils';
import { Loader2, Receipt, ShieldAlert, CheckCircle2 } from 'lucide-react';
import Image from 'next/image';
import { AppDatePicker } from '@/components/AppDatePicker';
import { findMatchingBillTransaction, isNearDate } from '@/lib/utils/billTransactionMatcher';

export interface MarkBillPaidPrefill {
  amount: number;
  date?: string; // YYYY-MM-DD
  monthYear?: string;
  platform?: string;
  merchant?: string;
  merchantTxnId?: string;
  title?: string;
}

interface MarkBillPaidModalProps {
  isOpen: boolean;
  onClose: () => void;
  bill: Bill | null;
  prefill?: MarkBillPaidPrefill | null;
  onSuccess?: () => void;
}

export function MarkBillPaidModal({ isOpen, onClose, bill, prefill, onSuccess }: MarkBillPaidModalProps) {
  const { accounts, categories, addTransaction, updateTransaction, transactions, updateBill, updateAccount, currency, isAmountHidden } = useBudget();

  const [selectedAccountId, setSelectedAccountId] = useState<string>('');
  const [amount, setAmount] = useState<string>('');
  const [date, setDate] = useState<string>('');
  const [deductBalance, setDeductBalance] = useState<boolean>(true);
  const [note, setNote] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  // Initialize fields when opened
  useEffect(() => {
    if (isOpen && bill) {
      setErrors({});
      const initAmount = prefill?.amount ? String(prefill.amount) : bill.amount ? String(bill.amount) : '';
      setAmount(initAmount);

      const initDate = prefill?.date || new Date().toISOString().split('T')[0];
      setDate(initDate);

      // Default deductBalance to true
      setDeductBalance(true);

      // Note
      let autoNote = '';
      if (prefill?.monthYear) autoNote += `Bill for ${prefill.monthYear}. `;
      if (prefill?.merchantTxnId && prefill.merchantTxnId !== '-') autoNote += `Txn ID: ${prefill.merchantTxnId}`;
      setNote(autoNote.trim());

      // Match account by merchant / wallet name if mentioned in API, otherwise default to first account
      const rawMerchant = (prefill?.merchant || '').trim().toLowerCase();
      let matchedAcc = null;
      if (rawMerchant && rawMerchant !== '-' && rawMerchant !== 'none') {
        matchedAcc = accounts.find(a => {
          const accName = (a.name || '').toLowerCase();
          const accType = (a.type || '').toLowerCase();
          const accProvider = ((a as any).provider || '').toLowerCase();
          return (
            accName.includes(rawMerchant) ||
            rawMerchant.includes(accName) ||
            accProvider.includes(rawMerchant) ||
            rawMerchant.includes(accProvider)
          );
        });
      }

      if (matchedAcc) {
        setSelectedAccountId(matchedAcc.id);
      } else if (accounts.length > 0) {
        setSelectedAccountId(accounts[0].id);
      }
    }
  }, [isOpen, bill, prefill, accounts]);

  const amountNum = parseFloat(amount) || 0;
  const selectedAccount = accounts.find(a => a.id === selectedAccountId);

  // Check if a synced/existing transaction matches this bill payment
  const detectedMatchingTx = React.useMemo(() => {
    if (!bill || isNaN(amountNum) || amountNum <= 0) return null;
    return findMatchingBillTransaction(transactions, bill, {
      merchantTxnId: prefill?.merchantTxnId,
      amount: amountNum,
      date: date,
      periodOrMonth: prefill?.monthYear,
      consumerId: (bill.credentials as any)?.consumer_id,
      scNo: (bill.credentials as any)?.sc_no,
      username: (bill.credentials as any)?.username,
      provider: bill.provider,
      billName: bill.name
    });
  }, [transactions, bill, prefill, amountNum, date]);

  if (!bill) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const newErrors: Record<string, string> = {};
    if (!selectedAccountId) {
      newErrors.selectedAccountId = 'Please select an account for this payment.';
    }
    if (isNaN(amountNum) || amountNum <= 0) {
      newErrors.amount = 'Please enter a valid payment amount greater than 0.';
    }
    if (!date) {
      newErrors.date = 'Please select a payment date.';
    }

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      toast.add({
        title: 'Check the form',
        description: Object.values(newErrors)[0],
        type: 'error'
      });
      return;
    }

    setIsSubmitting(true);
    try {
      // Determine category
      const catId = getBillCategoryId(categories, bill.type);

      const txTitle = prefill?.title ||
        (bill.type === 'nea' ? `NEA Bill - ${prefill?.monthYear || 'Electricity'}` :
          bill.type === 'worldlink' ? `WorldLink - ${prefill?.monthYear || 'Internet'}` :
            `Payment for ${bill.name}`);

      const vendorName = prefill?.platform ||
        (bill.type === 'nea' ? (bill.name || 'NEA') :
          bill.type === 'worldlink' ? (bill.name || 'WorldLink') :
            bill.provider || bill.name);

      // Check if there's already an existing transaction (synced or manual) to link/update
      const existingTx = detectedMatchingTx || transactions.find(t => {
        if (prefill?.merchantTxnId && t.merchant_txn_id === prefill.merchantTxnId) return true;
        if (t.bill_id === bill.id && isNearDate(t.date, date, 5)) return true;
        return false;
      });

      if (existingTx) {
        await updateTransaction(existingTx.id, {
          amount: amountNum,
          account_id: selectedAccountId || existingTx.account_id,
          category_id: catId || existingTx.category_id,
          title: txTitle,
          vendor_name: vendorName,
          status: 'paid',
          date: date,
          note: note || existingTx.note,
          bill_id: bill.id,
          merchant_txn_id: prefill?.merchantTxnId || existingTx.merchant_txn_id
        });

        // Deduct balance if requested and wasn't already paid
        if (deductBalance && existingTx.status !== 'paid' && selectedAccount) {
          await updateAccount(selectedAccountId, {
            balance: selectedAccount.balance - amountNum
          });
        }
      } else {
        await addTransaction({
          account_id: selectedAccountId,
          category_id: catId,
          type: 'expense',
          amount: amountNum,
          title: txTitle,
          vendor_name: vendorName,
          status: 'paid',
          date: date,
          note: note,
          merchant_txn_id: prefill?.merchantTxnId,
          bill_id: bill.id
        });

        // If deductBalance is false, addTransaction auto-deducted because status is paid, so restore it
        if (!deductBalance && selectedAccount) {
          await updateAccount(selectedAccountId, {
            balance: selectedAccount.balance
          });
        }
      }

      // Update bill status to paid and persist last paid history
      await updateBill(bill.id, {
        status: 'paid',
        lastPaidDate: new Date(date).toISOString(),
        lastPaidAmount: amountNum,
        lastPaidPeriod: prefill?.monthYear || undefined,
        lastPaidTxnId: prefill?.merchantTxnId || undefined
      });

      toast.add({
        title: 'Marked as paid',
        description: `Payment of ${maskCurrency(amountNum, isAmountHidden)} recorded.`,
        type: 'success'
      });

      if (onSuccess) onSuccess();
      onClose();
    } catch (err: any) {
      console.error(err);
      toast.add({ title: 'Error', description: err.message || 'Failed to record bill payment.', type: 'error' });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center">
              {bill.type === 'nea' ? (
                <Image src="/logos/nea.png" alt="NEA" width={36} height={36} className="object-contain" />
              ) : bill.type === 'worldlink' ? (
                <Image src="/logos/worldlink.png" alt="WorldLink" width={36} height={36} className="object-contain" />
              ) : (
                <Receipt className="h-5 w-5 text-zinc-400" />
              )}
            </div>
            <div className="min-w-0">
              <DialogTitle>Mark as paid</DialogTitle>
              <DialogDescription className="mt-0.5 truncate">
                {bill.name} {prefill?.monthYear ? `· ${prefill.monthYear}` : ''}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 py-2">
          {/* Matched Synced Transaction Notification */}
          {detectedMatchingTx && (
            <div className="flex items-start gap-2.5 rounded-lg bg-zinc-50 p-3 text-[13px] text-zinc-600 dark:bg-zinc-800/50 dark:text-zinc-300">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden />
              <p>
                Matches the existing transaction &ldquo;{detectedMatchingTx.title}&rdquo; ({maskCurrency(detectedMatchingTx.amount, isAmountHidden)}). Saving links it instead of adding a duplicate.
              </p>
            </div>
          )}

          {/* Amount Field */}
          <div className="space-y-1.5">
            <Label htmlFor="bill-amount">Amount</Label>
            <div className="relative">
              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-zinc-500 dark:text-zinc-400">
                Rs
              </span>
              <Input
                id="bill-amount"
                type="number"
                step="0.01"
                value={amount}
                onChange={(e) => {
                  setAmount(e.target.value);
                  if (errors.amount) setErrors(prev => ({ ...prev, amount: '' }));
                }}
                placeholder="0.00"
                className={cn("pl-10 text-right tabular-nums", errors.amount && "border-rose-500 focus-visible:ring-rose-500/20")}
              />
            </div>
            {errors.amount && (
              <p className="text-xs text-rose-600 dark:text-rose-400">{errors.amount}</p>
            )}
          </div>

          {/* Date & Account Grid */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 items-start">
            <div className="space-y-1.5">
              <Label>Date paid</Label>
              <div className="w-full">
                <AppDatePicker
                  value={date}
                  onChange={(d) => {
                    setDate(d);
                    if (errors.date) setErrors(prev => ({ ...prev, date: '' }));
                  }}
                  className={cn("w-full", errors.date && "border-rose-500")}
                />
              </div>
              {errors.date && (
                <p className="text-xs text-rose-600 dark:text-rose-400">{errors.date}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label>Paid from</Label>
              <Select
                value={selectedAccountId}
                onValueChange={(val) => {
                  if (val) {
                    setSelectedAccountId(val);
                    if (errors.selectedAccountId) setErrors(prev => ({ ...prev, selectedAccountId: '' }));
                  }
                }}
              >
                <SelectTrigger className={cn("w-full", errors.selectedAccountId && "border-rose-500")}>
                  <SelectValue placeholder="Select account">
                    {(val: any) => accounts.find(a => a.id === val)?.name || val}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {accounts.map(acc => (
                    <SelectItem key={acc.id} value={acc.id}>
                      <div className="flex items-center justify-between w-full pr-2 gap-3">
                        <span>{acc.name}</span>
                        <span className="text-xs tabular-nums text-zinc-500 dark:text-zinc-400">
                          {maskCurrency(acc.balance, isAmountHidden)}
                        </span>
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {errors.selectedAccountId && (
                <p className="text-xs text-rose-600 dark:text-rose-400">{errors.selectedAccountId}</p>
              )}
            </div>
          </div>

          {/* Deduct Balance Toggle */}
          <div className="flex items-center justify-between gap-4 rounded-lg border border-zinc-200 p-3 dark:border-zinc-800">
            <div className="space-y-0.5">
              <Label className="cursor-pointer" htmlFor="deduct-toggle">
                Deduct from account balance
              </Label>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                {deductBalance ? 'The account balance will go down by this amount.' : 'Record the payment without changing the balance.'}
              </p>
            </div>
            <Switch
              id="deduct-toggle"
              checked={deductBalance}
              onCheckedChange={setDeductBalance}
            />
          </div>

          {/* Balance Conflict Warning: Only shown when deductBalance is true AND account balance is less than amount */}
          {deductBalance && selectedAccount && selectedAccount.balance < amountNum && (
            <div className="flex items-start gap-2.5 rounded-lg bg-rose-50 p-3 text-[13px] text-rose-700 dark:bg-rose-500/10 dark:text-rose-400">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
              <p>
                Not enough balance. This account has {maskCurrency(selectedAccount.balance, isAmountHidden)}, less than {maskCurrency(amountNum, isAmountHidden)}, so it will go negative.
              </p>
            </div>
          )}

          {/* Notes (Optional) */}
          <div className="space-y-1.5">
            <Label htmlFor="bill-note">
              Note <span className="font-normal text-zinc-500 dark:text-zinc-400">(optional)</span>
            </Label>
            <Input
              id="bill-note"
              placeholder="Add details"
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </div>

          <DialogFooter className="pt-3 gap-2">
            <Button type="button" variant="outline" onClick={onClose} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={isSubmitting || !selectedAccountId || amountNum <= 0}
            >
              {isSubmitting && <Loader2 className="animate-spin" />}
              Mark as paid
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
