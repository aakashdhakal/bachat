'use client';

import React, { useState } from 'react';
import { useBudget } from '@/lib/context/BudgetContext';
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
import { ArrowRight, ArrowLeftRight, Loader2 } from 'lucide-react';
import { toast } from '@/components/ui/toast';

import { cn, maskCurrency } from '@/lib/utils';

interface TransferModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function TransferModal({ isOpen, onClose }: TransferModalProps) {
  const { accounts, transferFunds, currency, isAmountHidden } = useBudget();

  const [fromAccountId, setFromAccountId] = useState(accounts[0]?.id || '');
  const [toAccountId, setToAccountId] = useState(accounts[1]?.id || accounts[0]?.id || '');
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const newErrors: Record<string, string> = {};
    if (!fromAccountId) {
      newErrors.fromAccountId = 'Please select a source account.';
    }
    if (!toAccountId) {
      newErrors.toAccountId = 'Please select a destination account.';
    }
    if (fromAccountId && toAccountId && fromAccountId === toAccountId) {
      newErrors.toAccountId = 'Destination account must be different from source account.';
    }
    const numAmount = parseFloat(amount);
    if (!amount || isNaN(numAmount) || numAmount <= 0) {
      newErrors.amount = 'Please enter a valid transfer amount greater than 0.';
    } else {
      const fromAcc = accounts.find(a => a.id === fromAccountId);
      if (fromAcc && fromAcc.balance < numAmount) {
        newErrors.amount = `Transfer amount exceeds available balance (Rs. ${fromAcc.balance.toFixed(2)}).`;
      }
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
      await transferFunds(fromAccountId, toAccountId, parseFloat(amount), note.trim());

      const fromAcc = accounts.find(a => a.id === fromAccountId)?.name || 'Account';
      const toAcc = accounts.find(a => a.id === toAccountId)?.name || 'Account';

      toast.add({
        title: 'Transfer complete',
        description: `Transferred ${currency || 'Rs.'} ${parseFloat(amount).toLocaleString()} from ${fromAcc} to ${toAcc}.`,
        type: 'success'
      });

      setAmount('');
      setNote('');
      setErrors({});
      onClose();
    } catch (err: any) {
      toast.add({
        title: 'Transfer failed',
        description: err.message || 'Could not complete transfer.',
        type: 'error'
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const errorInputClass = 'border-rose-500 focus-visible:border-rose-500 focus-visible:ring-rose-500/15';

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Transfer money</DialogTitle>
          <DialogDescription>
            Move money between your accounts, wallets or savings.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="space-y-1.5">
            <Label>From</Label>
            <Select
              value={fromAccountId}
              onValueChange={(val) => {
                if (val) {
                  setFromAccountId(val);
                  if (errors.fromAccountId || errors.toAccountId) {
                    setErrors(prev => ({ ...prev, fromAccountId: '', toAccountId: '' }));
                  }
                }
              }}
            >
              <SelectTrigger className={cn('w-full', errors.fromAccountId && errorInputClass)}>
                <SelectValue placeholder="Select account">
                  {(val: any) => accounts.find(a => a.id === val)?.name || val}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                {accounts.map((acc) => (
                  <SelectItem key={acc.id} value={acc.id}>
                    <span className="flex w-full items-center justify-between gap-3">
                      <span>{acc.name}</span>
                      <span className="text-xs text-zinc-500 tabular-nums">{maskCurrency(acc.balance, isAmountHidden)}</span>
                    </span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {errors.fromAccountId && (
              <p className="text-xs text-rose-600 dark:text-rose-400">{errors.fromAccountId}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label>To</Label>
            <Select
              value={toAccountId}
              onValueChange={(val) => {
                if (val) {
                  setToAccountId(val);
                  if (errors.toAccountId) {
                    setErrors(prev => ({ ...prev, toAccountId: '' }));
                  }
                }
              }}
            >
              <SelectTrigger className={cn('w-full', errors.toAccountId && errorInputClass)}>
                <SelectValue placeholder="Select account">
                  {(val: any) => accounts.find(a => a.id === val)?.name || val}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                {accounts.map((acc) => (
                  <SelectItem key={acc.id} value={acc.id} disabled={acc.id === fromAccountId}>
                    <span className="flex w-full items-center justify-between gap-3">
                      <span>{acc.name}</span>
                      <span className="text-xs text-zinc-500 tabular-nums">{maskCurrency(acc.balance, isAmountHidden)}</span>
                    </span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {errors.toAccountId && (
              <p className="text-xs text-rose-600 dark:text-rose-400">{errors.toAccountId}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="transfer-amount">Amount</Label>
            <div className="relative">
              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-zinc-500 dark:text-zinc-400">
                {currency === 'EUR' ? '€' : currency === 'GBP' ? '£' : 'Rs'}
              </span>
              <Input
                id="transfer-amount"
                type="number"
                step="0.01"
                inputMode="decimal"
                placeholder="0.00"
                value={amount}
                onChange={(e) => {
                  setAmount(e.target.value);
                  if (errors.amount) setErrors(prev => ({ ...prev, amount: '' }));
                }}
                aria-invalid={Boolean(errors.amount) || undefined}
                className={cn('pl-10 text-right font-semibold tabular-nums', errors.amount && errorInputClass)}
              />
            </div>
            {errors.amount && (
              <p className="text-xs text-rose-600 dark:text-rose-400">{errors.amount}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="transfer-note">
              Note <span className="font-normal text-zinc-500 dark:text-zinc-400">(optional)</span>
            </Label>
            <Input
              id="transfer-note"
              placeholder="e.g. Monthly savings"
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </div>

          <DialogFooter>
            <Button type="button" variant="ghost" onClick={onClose} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting && <Loader2 className="animate-spin" />}
              Transfer
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
