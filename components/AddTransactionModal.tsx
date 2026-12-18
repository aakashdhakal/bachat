'use client';

import React, { useState, useEffect } from 'react';
import { useBudget } from '@/lib/context/BudgetContext';
import { TransactionType } from '@/lib/types/budget';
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
import { Textarea } from '@/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { ArrowDownCircle, ArrowUpCircle, RefreshCw, Calendar as CalendarIcon, Tag, CreditCard, Loader2, Hash, Upload, ArrowRightLeft } from 'lucide-react';
import { toast } from '@/components/ui/toast';
import { Calendar } from '@/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { buttonVariants } from '@/components/ui/button';
import { format } from 'date-fns';
import { cn, maskCurrency } from '@/lib/utils';

import { Transaction } from '@/lib/types/budget';
import { CategoryIcon } from '@/components/CategoryIcon';
import { formatAppDate } from '@/lib/utils/nepaliDate';
import { AppDatePicker } from '@/components/AppDatePicker';

interface AddTransactionModalProps {
  isOpen: boolean;
  onClose: () => void;
  editingTransaction?: Transaction | null;
}

export function AddTransactionModal({ isOpen, onClose, editingTransaction }: AddTransactionModalProps) {
  const { accounts, categories, addTransaction, updateTransaction, currency, dateSystem, isAmountHidden } = useBudget();

  const [type, setType] = useState<TransactionType>('expense');
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [accountId, setAccountId] = useState(accounts[0]?.id || '');
  const [categoryId, setCategoryId] = useState(categories[0]?.id || '');
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [note, setNote] = useState('');
  const [merchantTxnId, setMerchantTxnId] = useState('');
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [isRecurring, setIsRecurring] = useState(false);
  const [recurringPeriod, setRecurringPeriod] = useState<'daily' | 'weekly' | 'monthly' | 'yearly'>('monthly');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (isOpen) {
      setErrors({});
      if (editingTransaction) {
        const initialCatId = editingTransaction.category_id || (editingTransaction as any).categoryId || '';
        const foundCat = categories.find(c => c.id === initialCatId);
        let resolvedType = editingTransaction.type || 'expense';
        if (resolvedType === 'transfer') {
          resolvedType = (foundCat?.type === 'income' || initialCatId === 'cat-20') ? 'income' : 'expense';
        }
        setType(resolvedType === 'income' ? 'income' : 'expense');
        setTitle(editingTransaction.title || '');
        setAmount(editingTransaction.amount ? editingTransaction.amount.toString() : '');
        setAccountId(editingTransaction.account_id || (editingTransaction as any).accountId || accounts[0]?.id || '');
        setCategoryId(initialCatId || categories.find(c => c.type === (resolvedType === 'income' ? 'income' : 'expense'))?.id || categories[0]?.id || '');
        setDate(editingTransaction.date || new Date().toISOString().split('T')[0]);
        setNote(editingTransaction.note || '');
        setMerchantTxnId(editingTransaction.merchant_txn_id || '');
        setReceiptFile(null);
        setIsRecurring(!!editingTransaction.is_recurring);
        setRecurringPeriod(editingTransaction.recurring_period || 'monthly');
      } else {
        setTitle('');
        setAmount('');
        setNote('');
        setMerchantTxnId('');
        setReceiptFile(null);
        setDate(new Date().toISOString().split('T')[0]);
        setIsRecurring(false);
        setRecurringPeriod('monthly');
      }
    }
  }, [isOpen, editingTransaction, accounts, categories]);

  useEffect(() => {
    if (!accountId && accounts.length > 0) {
      setAccountId(accounts[0].id);
    }
  }, [accounts, accountId]);

  useEffect(() => {
    const matchingCat = categories.find((c) => c.id === categoryId && c.type === type);
    if (!matchingCat) {
      const firstTypeCat = categories.find((c) => c.type === type);
      if (firstTypeCat) setCategoryId(firstTypeCat.id);
    }
  }, [categories, categoryId, type]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const newErrors: Record<string, string> = {};
    if (!title.trim()) {
      newErrors.title = 'Please enter a transaction title / payee name.';
    }
    const numAmount = parseFloat(amount);
    if (!amount || isNaN(numAmount) || numAmount <= 0) {
      newErrors.amount = 'Please enter a valid positive amount greater than 0.';
    }
    if (!accountId) {
      newErrors.accountId = 'Please select an account.';
    }
    if (!categoryId) {
      newErrors.categoryId = 'Please select a category.';
    }
    if (!date) {
      newErrors.date = 'Please select a transaction date.';
    }

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      toast.add({
        title: 'Validation Error',
        description: Object.values(newErrors)[0],
        type: 'error'
      });
      return;
    }

    setIsSubmitting(true);
    try {
      let receipt_url = editingTransaction?.receipt_url;
      if (receiptFile) {
        const formData = new FormData();
        formData.append('file', receiptFile);
        const uploadRes = await fetch('/api/v1/upload', {
          method: 'POST',
          body: formData
        });
        if (uploadRes.ok) {
          const uploadData = await uploadRes.json();
          if (uploadData.success) {
            receipt_url = uploadData.url;
          }
        }
      }

      if (editingTransaction) {
        await updateTransaction(editingTransaction.id, {
          title: title.trim(),
          amount: Math.abs(parseFloat(amount)),
          type,
          account_id: accountId || accounts[0]?.id || '',
          category_id: categoryId || categories[0]?.id || '',
          date,
          note: note.trim(),
          merchant_txn_id: merchantTxnId.trim() || undefined,
          receipt_url,
          is_recurring: isRecurring,
          recurring_period: isRecurring ? recurringPeriod : undefined
        });

        toast.add({
          title: 'Transaction Updated',
          description: `Updated ${title} successfully.`,
          type: 'success'
        });
      } else {
        await addTransaction({
          title: title.trim(),
          amount: Math.abs(parseFloat(amount)),
          type,
          account_id: accountId || accounts[0]?.id || '',
          category_id: categoryId || categories[0]?.id || '',
          status: 'paid',
          date,
          note: note.trim(),
          merchant_txn_id: merchantTxnId.trim() || undefined,
          receipt_url,
          is_recurring: isRecurring,
          recurring_period: isRecurring ? recurringPeriod : undefined
        });

        toast.add({
          title: 'Transaction Saved',
          description: `Added ${type === 'income' ? 'income' : 'expense'} of ${currency || 'Rs.'} ${parseFloat(amount).toLocaleString()}`,
          type: 'success'
        });
      }

      // Reset fields & close
      setTitle('');
      setAmount('');
      setNote('');
      setMerchantTxnId('');
      setReceiptFile(null);
      setErrors({});
      onClose();
    } catch (err: any) {
      toast.add({
        title: 'Could not save',
        description: err.message || 'Could not save transaction.',
        type: 'error'
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const filteredCategories = categories.filter((c) => c.type === type);
  const currentCatId = categoryId || filteredCategories[0]?.id || '';
  const currentCatObj = categories.find((c) => c.id === currentCatId);
  const isSelfTransferSelected =
    currentCatId === 'cat-self-transfer-expense' ||
    currentCatId === 'cat-self-transfer-income' ||
    currentCatId.includes('self-transfer') ||
    (currentCatObj?.name || '').toLowerCase().includes('self transfer');

  const segmentClass = (active: boolean) =>
    cn(
      'flex items-center justify-center gap-2 h-8 rounded-md text-sm font-medium transition-colors',
      active
        ? 'bg-white text-zinc-900 shadow-sm dark:bg-zinc-900 dark:text-zinc-100'
        : 'text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100'
    );
  const errorInputClass = 'border-rose-500 focus-visible:border-rose-500 focus-visible:ring-rose-500/15';

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            {editingTransaction ? 'Edit transaction' : 'Add transaction'}
          </DialogTitle>
          <DialogDescription>
            {editingTransaction ? 'Change the details of this transaction.' : 'Record income or spending. You can make it repeat.'}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-5">
          {/* Type (segmented) */}
          <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-zinc-100 dark:bg-zinc-800" role="group" aria-label="Transaction type">
            <button
              type="button"
              aria-pressed={type === 'expense'}
              onClick={() => {
                setType('expense');
                const firstExp = categories.find((c) => c.type === 'expense');
                if (firstExp) setCategoryId(firstExp.id);
              }}
              className={segmentClass(type === 'expense')}
            >
              <ArrowDownCircle className={cn('h-4 w-4', type === 'expense' ? 'text-rose-600 dark:text-rose-400' : '')} />
              Expense
            </button>
            <button
              type="button"
              aria-pressed={type === 'income'}
              onClick={() => {
                setType('income');
                const firstInc = categories.find((c) => c.type === 'income');
                if (firstInc) setCategoryId(firstInc.id);
              }}
              className={segmentClass(type === 'income')}
            >
              <ArrowUpCircle className={cn('h-4 w-4', type === 'income' ? 'text-emerald-600 dark:text-emerald-400' : '')} />
              Income
            </button>
          </div>

          {/* Amount */}
          <div className="space-y-1.5">
            <Label htmlFor="amount">Amount</Label>
            <div className="relative">
              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-zinc-500 dark:text-zinc-400">
                {currency === 'EUR' ? '€' : currency === 'GBP' ? '£' : 'Rs'}
              </span>
              <Input
                id="amount"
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
                className={cn('pl-10 text-right text-base font-semibold tabular-nums', errors.amount && errorInputClass)}
              />
            </div>
            {errors.amount && (
              <p className="text-xs text-rose-600 dark:text-rose-400">{errors.amount}</p>
            )}
          </div>

          {/* Title */}
          <div className="space-y-1.5">
            <Label htmlFor="title">Title or payee</Label>
            <Input
              id="title"
              placeholder="e.g. Groceries, client invoice"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                if (errors.title) setErrors(prev => ({ ...prev, title: '' }));
              }}
              aria-invalid={Boolean(errors.title) || undefined}
              className={cn(errors.title && errorInputClass)}
            />
            {errors.title && (
              <p className="text-xs text-rose-600 dark:text-rose-400">{errors.title}</p>
            )}
          </div>

          {/* Account & category */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label>Account</Label>
              <Select
                value={accountId || accounts[0]?.id || ''}
                onValueChange={(val) => {
                  if (val) {
                    setAccountId(val);
                    if (errors.accountId) setErrors(prev => ({ ...prev, accountId: '' }));
                  }
                }}
              >
                <SelectTrigger className={cn('w-full', errors.accountId && errorInputClass)}>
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
              {errors.accountId && (
                <p className="text-xs text-rose-600 dark:text-rose-400">{errors.accountId}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label>Category</Label>
              <Select
                value={categoryId || filteredCategories[0]?.id || ''}
                onValueChange={(val) => {
                  if (val) {
                    setCategoryId(val);
                    if (errors.categoryId) setErrors(prev => ({ ...prev, categoryId: '' }));
                  }
                }}
              >
                <SelectTrigger className={cn('w-full', errors.categoryId && errorInputClass)}>
                  <SelectValue placeholder="Select category">
                    {(val: any) => {
                      const selected = categories.find(c => c.id === val);
                      if (!selected) return val;
                      return (
                        <span className="flex items-center gap-2">
                          <CategoryIcon name={selected.icon} color={selected.color} className="h-4 w-4 shrink-0" />
                          <span>{selected.name}</span>
                        </span>
                      );
                    }}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent className="max-h-60">
                  {filteredCategories.map((cat) => (
                    <SelectItem key={cat.id} value={cat.id}>
                      <div className="flex items-center gap-2">
                        <CategoryIcon name={cat.icon} color={cat.color} className="h-4 w-4 shrink-0" />
                        <span>{cat.name}</span>
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {errors.categoryId && (
                <p className="text-xs text-rose-600 dark:text-rose-400">{errors.categoryId}</p>
              )}
            </div>
          </div>

          {isSelfTransferSelected && (
            <p className="flex items-start gap-2 text-[13px] text-zinc-500 dark:text-zinc-400">
              <ArrowRightLeft className="h-4 w-4 mt-0.5 shrink-0 text-zinc-400" />
              Self transfers move money between your own accounts and are left out of income, spending and budget totals.
            </p>
          )}

          {/* Date */}
          <div className="space-y-1.5">
            <Label>Date</Label>
            <AppDatePicker value={date} onChange={setDate} className="w-full" />
          </div>

          {/* Note */}
          <div className="space-y-1.5">
            <Label htmlFor="note">
              Note <span className="font-normal text-zinc-500 dark:text-zinc-400">(optional)</span>
            </Label>
            <Input
              id="note"
              placeholder="Reference or purpose"
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </div>

          {/* Reference & receipt */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="merchantTxnId">
                Transaction ID <span className="font-normal text-zinc-500 dark:text-zinc-400">(optional)</span>
              </Label>
              <Input
                id="merchantTxnId"
                placeholder="e.g. TXN-12345"
                value={merchantTxnId}
                onChange={(e) => setMerchantTxnId(e.target.value)}
                className="font-code"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="receiptFile">
                Receipt <span className="font-normal text-zinc-500 dark:text-zinc-400">(optional)</span>
              </Label>
              <Input
                id="receiptFile"
                type="file"
                accept="image/*,.pdf"
                onChange={(e) => {
                  if (e.target.files && e.target.files[0]) {
                    setReceiptFile(e.target.files[0]);
                  }
                }}
                className="text-sm text-zinc-500 file:mr-3 file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-emerald-700 dark:file:text-emerald-400 hover:file:cursor-pointer"
              />
            </div>
          </div>

          {/* Recurring */}
          <div className="flex items-center justify-between gap-4 border-t border-zinc-200 dark:border-zinc-800 pt-4">
            <div className="min-w-0">
              <Label htmlFor="isRecurring" className="text-sm">Repeat this transaction</Label>
              <p className="text-[13px] text-zinc-500 dark:text-zinc-400">Adds it again automatically each period.</p>
            </div>
            <div className="flex items-center gap-3 shrink-0">
              {isRecurring && (
                <Select value={recurringPeriod} onValueChange={(val: any) => setRecurringPeriod(val)}>
                  <SelectTrigger className="h-9 w-28" aria-label="Repeat every">
                    <SelectValue placeholder="Period" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="daily">Daily</SelectItem>
                    <SelectItem value="weekly">Weekly</SelectItem>
                    <SelectItem value="monthly">Monthly</SelectItem>
                    <SelectItem value="yearly">Yearly</SelectItem>
                  </SelectContent>
                </Select>
              )}
              <Switch
                id="isRecurring"
                checked={isRecurring}
                onCheckedChange={setIsRecurring}
              />
            </div>
          </div>

          <DialogFooter>
            <Button type="button" variant="ghost" onClick={onClose} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting && <Loader2 className="animate-spin" />}
              {editingTransaction ? 'Save changes' : 'Add transaction'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
