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
import { useBudget } from '@/lib/context/BudgetContext';
import { Transaction } from '@/lib/types/budget';
import { formatNepalCurrency, maskCurrency } from '@/lib/utils';
import { CheckCircle2, Loader2, Wallet, Tag, Info } from 'lucide-react';
import { AppDatePicker } from '@/components/AppDatePicker';
import { CompanyLogo } from '@/components/CompanyLogo';
import { CategoryIcon } from '@/components/CategoryIcon';

interface MarkTransactionPaidModalProps {
  isOpen: boolean;
  onClose: () => void;
  transaction: Transaction | null;
  onSuccess?: () => void;
}

export function MarkTransactionPaidModal({
  isOpen,
  onClose,
  transaction,
  onSuccess
}: MarkTransactionPaidModalProps) {
  const { accounts, categories, updateTransaction, updateAccount, currency, isAmountHidden } = useBudget();

  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState<string>('');
  const [selectedAccountId, setSelectedAccountId] = useState<string>('');
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('');
  const [date, setDate] = useState<string>('');
  const [deductBalance, setDeductBalance] = useState<boolean>(false);
  const [note, setNote] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const selectedAccount = accounts.find((a) => a.id === selectedAccountId);
  const isSyncedAccount = false;

  useEffect(() => {
    if (isOpen && transaction) {
      setErrors({});
      setTitle(transaction.title || '');
      setAmount(String(transaction.amount || ''));
      setSelectedAccountId(transaction.account_id || (accounts[0]?.id ?? ''));

      // Default category to transaction's category or General
      const generalCat =
        categories.find((c) => c.name.toLowerCase() === 'general') ||
        categories[0];
      setSelectedCategoryId(transaction.category_id || generalCat?.id || 'cat-general');

      setDate(transaction.date || new Date().toISOString().split('T')[0]);
      setNote(transaction.note || '');

      setDeductBalance(true);
    }
  }, [isOpen, transaction, accounts, categories]);

  if (!transaction) return null;

  const amountNum = parseFloat(amount) || 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const newErrors: Record<string, string> = {};
    if (!title.trim()) {
      newErrors.title = 'Please enter a transaction title.';
    }
    if (!selectedAccountId) {
      newErrors.selectedAccountId = 'Please select an account for this transaction.';
    }
    if (isNaN(amountNum) || amountNum <= 0) {
      newErrors.amount = 'Please enter a valid amount greater than 0.';
    }
    if (!date) {
      newErrors.date = 'Please select a transaction date.';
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
      await updateTransaction(
        transaction.id,
        {
          title: title.trim() || transaction.title,
          amount: amountNum,
          account_id: selectedAccountId,
          category_id: selectedCategoryId || 'cat-general',
          status: 'paid',
          date,
          note: note.trim()
        },
        { skipBalanceAdjustment: true }
      );

      // Deduct/alter balance if explicitly requested (e.g. for non-synced cash/manual accounts)
      if (deductBalance && selectedAccount) {
        const delta = transaction.type === 'income' ? amountNum : -amountNum;
        await updateAccount(selectedAccountId, {
          balance: selectedAccount.balance + delta
        });
      }

      toast.add({
        title: 'Marked as paid',
        description: `"${title || transaction.title}" confirmed (${formatNepalCurrency(amountNum)}).`,
        type: 'success'
      });

      if (onSuccess) onSuccess();
      onClose();
    } catch (err: any) {
      console.error(err);
      toast.add({
        title: 'Could not mark as paid',
        description: err.message || 'Failed to update transaction.',
        type: 'error'
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const errorInputClass = 'border-rose-500 focus-visible:border-rose-500 focus-visible:ring-rose-500/15';

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Mark as paid</DialogTitle>
          <DialogDescription>
            Check the payment details and choose whether to update the account balance.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="space-y-1.5">
            <Label htmlFor="tx-title">Title or payee</Label>
            <Input
              id="tx-title"
              type="text"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                if (errors.title) setErrors(prev => ({ ...prev, title: '' }));
              }}
              placeholder="e.g. Electricity bill, salary"
              aria-invalid={Boolean(errors.title) || undefined}
              className={errors.title ? errorInputClass : ''}
            />
            {errors.title && (
              <p className="text-xs text-rose-600 dark:text-rose-400">{errors.title}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="tx-amount">Amount</Label>
            <div className="relative">
              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-zinc-500 dark:text-zinc-400">
                Rs
              </span>
              <Input
                id="tx-amount"
                type="number"
                step="any"
                inputMode="decimal"
                value={amount}
                onChange={(e) => {
                  setAmount(e.target.value);
                  if (errors.amount) setErrors(prev => ({ ...prev, amount: '' }));
                }}
                placeholder="0.00"
                aria-invalid={Boolean(errors.amount) || undefined}
                className={`pl-10 text-right font-semibold tabular-nums ${errors.amount ? errorInputClass : ''}`}
              />
            </div>
            {errors.amount && (
              <p className="text-xs text-rose-600 dark:text-rose-400">{errors.amount}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="tx-account">Account</Label>
            <Select
              value={selectedAccountId}
              onValueChange={(val) => {
                if (val) {
                  setSelectedAccountId(val);
                  if (errors.selectedAccountId) setErrors(prev => ({ ...prev, selectedAccountId: '' }));
                }
              }}
            >
              <SelectTrigger id="tx-account" className={`w-full ${errors.selectedAccountId ? errorInputClass : ''}`}>
                <SelectValue placeholder="Select account">
                  {(val: any) => {
                    const acc = accounts.find((a) => a.id === val);
                    if (!acc) return val;
                    return (
                      <span className="flex items-center gap-2">
                        <CompanyLogo name={acc.name} width={18} height={18} className="object-contain" />
                        <span>{acc.name}</span>
                      </span>
                    );
                  }}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                {accounts.map((acc) => (
                  <SelectItem key={acc.id} value={acc.id}>
                    <div className="flex w-full items-center gap-2">
                      <CompanyLogo name={acc.name} width={18} height={18} className="object-contain" />
                      <span className="text-sm">{acc.name}</span>
                      <span className="ml-auto pl-3 text-xs text-zinc-500 tabular-nums">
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

          <div className="space-y-1.5">
            <Label htmlFor="tx-category">Category</Label>
            <Select value={selectedCategoryId} onValueChange={(val) => setSelectedCategoryId(val || '')}>
              <SelectTrigger id="tx-category" className="w-full">
                <SelectValue placeholder="Select category">
                  {(val: any) => {
                    const cat = categories.find((c) => c.id === val);
                    if (!cat) return val;
                    return (
                      <span className="flex items-center gap-2">
                        <CategoryIcon name={cat.icon} color={cat.color} className="h-4 w-4 shrink-0" />
                        <span>{cat.name}</span>
                      </span>
                    );
                  }}
                </SelectValue>
              </SelectTrigger>
              <SelectContent className="max-h-56">
                {categories.map((cat) => (
                  <SelectItem key={cat.id} value={cat.id}>
                    <div className="flex items-center gap-2">
                      <CategoryIcon name={cat.icon} color={cat.color} className="h-4 w-4 shrink-0" />
                      <span className="text-sm">{cat.name}</span>
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label>Payment date</Label>
            <AppDatePicker value={date} onChange={setDate} className="w-full" />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="tx-note">
              Note <span className="font-normal text-zinc-500 dark:text-zinc-400">(optional)</span>
            </Label>
            <Input
              id="tx-note"
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g. Paid via mobile banking"
            />
          </div>

          <div className="flex items-start justify-between gap-4 border-t border-zinc-200 dark:border-zinc-800 pt-4">
            <div className="min-w-0">
              <Label htmlFor="deduct-balance" className="text-sm cursor-pointer">
                Update account balance
              </Label>
              <p className="mt-0.5 text-[13px] text-zinc-500 dark:text-zinc-400">
                {isSyncedAccount
                  ? 'Off by default: this account syncs its real balance automatically.'
                  : 'Subtract this amount from the selected account.'}
              </p>
            </div>
            <Switch
              id="deduct-balance"
              checked={deductBalance}
              onCheckedChange={setDeductBalance}
            />
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="ghost"
              onClick={onClose}
              disabled={isSubmitting}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting && <Loader2 className="animate-spin" />}
              {isSubmitting ? 'Saving…' : 'Mark as paid'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
