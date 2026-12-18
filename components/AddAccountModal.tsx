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
import { useBudget } from '@/lib/context/BudgetContext';
import { AccountType } from '@/lib/types/budget';
import { CompanyLogo } from '@/components/CompanyLogo';
import { toast } from '@/components/ui/toast';
import { Landmark, Wallet, CreditCard, PiggyBank, Plus, Check } from 'lucide-react';
import { cn } from '@/lib/utils';

interface AddAccountModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialName?: string;
  initialType?: AccountType;
  editAccountId?: string;
  initialBalance?: string;
  initialAccountNumber?: string;
  isNameFixed?: boolean;
}

export function AddAccountModal({
  isOpen,
  onClose,
  initialName,
  initialType,
  editAccountId,
  initialBalance,
  initialAccountNumber,
  isNameFixed = false
}: AddAccountModalProps) {
  const { addAccount, updateAccount, currency, accounts } = useBudget();

  const [name, setName] = useState(initialName || '');
  const [type, setType] = useState<AccountType>(initialType || 'bank');
  const [balance, setBalance] = useState(initialBalance || '');
  const [accountNumber, setAccountNumber] = useState(initialAccountNumber || '');
  const [color, setColor] = useState('#10b981');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (isOpen) {
      setErrors({});
      setName(initialName || '');
      setType(initialType || 'bank');
      setBalance(initialBalance !== undefined && initialBalance !== null ? String(initialBalance) : '');
      setAccountNumber(initialAccountNumber || '');
      setColor('#10b981');
      setIsSubmitting(false);
    }
  }, [isOpen, initialName, initialType, initialBalance, initialAccountNumber, editAccountId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const newErrors: Record<string, string> = {};
    if (!name.trim()) {
      newErrors.name = 'Enter a name, like Nabil Bank or Cash.';
    }
    const numBalance = parseFloat(balance);
    if (balance === '' || isNaN(numBalance)) {
      newErrors.balance = 'Enter the current balance, for example 0 or 1500.';
    }
    if (!type) {
      newErrors.type = 'Choose an account type.';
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

    let iconName = 'Building2';
    if (type === 'cash' || type === 'digital_wallet') iconName = 'Wallet';
    if (type === 'credit_card') iconName = 'CreditCard';
    if (type === 'savings') iconName = 'PiggyBank';

    setIsSubmitting(true);
    try {
      if (editAccountId) {
        await updateAccount(editAccountId, {
          name: name.trim(),
          type,
          balance: parseFloat(balance) || 0,
          account_number: accountNumber.trim() || undefined,
          color,
          icon: iconName
        });
        toast.add({
          title: 'Account updated',
          description: `${name} was updated.`,
          type: 'success'
        });
      } else {
        await addAccount({
          name: name.trim(),
          type,
          balance: parseFloat(balance) || 0,
          currency: currency || 'NPR',
          color,
          icon: iconName,
          account_number: accountNumber.trim() || undefined
        });
        toast.add({
          title: 'Account added',
          description: `${name} has been added to your accounts.`,
          type: 'success'
        });
      }
      setErrors({});
      onClose();
    } catch (err: any) {
      toast.add({
        title: 'Couldn’t save account',
        description: err.message || 'Failed to save account.',
        type: 'error'
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const labelCls = 'text-[13px] font-medium text-zinc-700 dark:text-zinc-300';
  const errorCls = 'text-[13px] text-rose-600 dark:text-rose-400 mt-1';

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            {name.trim() && (
              <CompanyLogo name={name} width={24} height={24} className="object-contain rounded" />
            )}
            <span>{editAccountId ? 'Edit account' : 'Add account'}</span>
          </DialogTitle>
          <DialogDescription>
            {editAccountId
              ? 'Update account details and balance.'
              : 'Track a bank account, wallet, cash or card by hand.'}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 py-1">
          <div className="space-y-1.5">
            <Label htmlFor="acc-name" className={labelCls}>
              Name
            </Label>
            <Input
              id="acc-name"
              placeholder="e.g. Nabil Bank or Cash"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (errors.name) setErrors(prev => ({ ...prev, name: '' }));
              }}
              disabled={isNameFixed}
              aria-invalid={!!errors.name}
              className={cn(errors.name && "border-rose-500")}
            />
            {errors.name && (
              <p className={errorCls}>{errors.name}</p>
            )}
          </div>

          <>
            <div className="space-y-1.5">
              <Label className={labelCls}>Type</Label>
              <Select
                value={type}
                onValueChange={(val) => {
                  if (val) {
                    setType(val as AccountType);
                    if (errors.type) setErrors(prev => ({ ...prev, type: '' }));
                  }
                }}
              >
                <SelectTrigger className={cn("w-full", errors.type && "border-rose-500")}>
                  <SelectValue placeholder="Select type" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="bank">Bank account</SelectItem>
                  <SelectItem value="cash">Cash</SelectItem>
                  <SelectItem value="digital_wallet">Digital wallet</SelectItem>
                  <SelectItem value="credit_card">Credit card</SelectItem>
                  <SelectItem value="savings">Savings account</SelectItem>
                  <SelectItem value="investment">Investment</SelectItem>
                </SelectContent>
              </Select>
              {errors.type && (
                <p className={errorCls}>{errors.type}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="acc-balance" className={labelCls}>
                Current balance
              </Label>
              <div className="relative">
                <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-zinc-500 dark:text-zinc-400">
                  {currency === 'NPR' || !currency ? 'Rs' : currency}
                </span>
                <Input
                id="acc-balance"
                type="number"
                step="0.01"
                placeholder="0.00"
                value={balance}
                onChange={(e) => {
                  setBalance(e.target.value);
                  if (errors.balance) setErrors(prev => ({ ...prev, balance: '' }));
                }}
                  inputMode="decimal"
                  aria-invalid={!!errors.balance}
                  className={cn("pl-12 text-right tabular-nums", errors.balance && "border-rose-500")}
                />
              </div>
              {errors.balance && (
                <p className={errorCls}>{errors.balance}</p>
              )}
            </div>
          </>

          <div className="space-y-1.5">
            <Label htmlFor="acc-number" className={labelCls}>
              Account number or phone <span className="font-normal text-zinc-500 dark:text-zinc-400">(optional)</span>
            </Label>
            <Input
              id="acc-number"
              placeholder="e.g. 01201040001234 or 98XXXXXXXX"
              value={accountNumber}
              onChange={(e) => setAccountNumber(e.target.value)}
              className="font-code"
            />
          </div>

          <DialogFooter className="pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              disabled={isSubmitting}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={isSubmitting}
            >
              {isSubmitting ? 'Saving…' : editAccountId ? 'Save changes' : 'Add account'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
