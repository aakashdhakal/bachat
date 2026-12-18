'use client';

import React, { useState, useEffect } from 'react';
import { useBudget } from '@/lib/context/BudgetContext';
import { Transaction } from '@/lib/types/budget';
import { formatNepalCurrency, maskCurrency } from '@/lib/utils';
import { formatAppDate } from '@/lib/utils/nepaliDate';
import {
  Search,
  Trash2,
  CheckCircle2,
  Pencil,
  Check,
  ChevronLeft,
  ChevronRight,
  X,
  AlertTriangle,
  ArrowRightLeft,
  Layers,
  Repeat,
} from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import Link from 'next/link';
import { detectLinkedBillConflict, isTransferTransaction, LinkedConflictCheck } from '@/lib/txn-sync';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select';
import { toast } from '@/components/ui/toast';
import { AddTransactionModal } from '@/components/AddTransactionModal';
import { CategoryIcon } from '@/components/CategoryIcon';
import { ConfirmDeleteModal } from '@/components/ConfirmDeleteModal';
import { MarkTransactionPaidModal } from '@/components/MarkTransactionPaidModal';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useSearchParams } from 'next/navigation';
import { AppDatePicker } from '@/components/AppDatePicker';

interface RecentTransactionsListProps {
  limit?: number;
  showFilters?: boolean;
  defaultType?: string;
}

export function RecentTransactionsList({ limit, showFilters = true, defaultType = 'all' }: RecentTransactionsListProps) {
  const searchParams = useSearchParams();
  const initialSearch = searchParams?.get('search') || '';
  
  const { transactions, categories, accounts, deleteTransaction, updateTransaction, declineRecurring, isLoading, dateSystem, isAmountHidden } = useBudget();
  const [searchTerm, setSearchTerm] = useState(initialSearch);
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedType, setSelectedType] = useState<string>(defaultType);
  const [selectedAccount, setSelectedAccount] = useState<string>('all');
  const [selectedStatus, setSelectedStatus] = useState<string>('all');
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');
  const [currentPage, setCurrentPage] = useState(1);
  
  // Edit & Delete & Mark Paid states
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [markPaidTx, setMarkPaidTx] = useState<Transaction | null>(null);
  const [pendingDeleteTx, setPendingDeleteTx] = useState<{ id: string; title: string } | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Conflict Resolution states
  const [resolvingConflict, setResolvingConflict] = useState<{
    txA: Transaction;
    txB: Transaction;
    reason: string;
    feeDifference: number;
  } | null>(null);
  const [dismissedConflictKeys, setDismissedConflictKeys] = useState<Set<string>>(() => {
    if (typeof window === 'undefined') return new Set();
    try {
      const saved = localStorage.getItem('bachat_dismissed_conflicts');
      return saved ? new Set(JSON.parse(saved)) : new Set();
    } catch {
      return new Set();
    }
  });

  const saveDismissedKey = (key: string) => {
    setDismissedConflictKeys((prev) => {
      const next = new Set([...prev, key]);
      if (typeof window !== 'undefined') {
        try {
          localStorage.setItem('bachat_dismissed_conflicts', JSON.stringify(Array.from(next)));
        } catch {}
      }
      return next;
    });
  };

  // Detect linked bank account duplicate bill payments
  const detectedConflicts = React.useMemo(() => {
    const list: Array<{
      key: string;
      txA: Transaction;
      txB: Transaction;
      reason: string;
      feeDifference: number;
    }> = [];
    const seenPairs = new Set<string>();

    for (let i = 0; i < transactions.length; i++) {
      for (let j = i + 1; j < transactions.length; j++) {
        const txA = transactions[i];
        const txB = transactions[j];
        if (!txA || !txB || txA.account_id === txB.account_id) continue;

        const check = detectLinkedBillConflict(txA, txB);
        if (check.isConflict) {
          const pairKey = [txA.id, txB.id].sort().join(':');
          const merchantPairKey = (txA.merchant_txn_id && txB.merchant_txn_id)
            ? [txA.merchant_txn_id, txB.merchant_txn_id].sort().join(':')
            : null;
          const isDismissed =
            dismissedConflictKeys.has(pairKey) ||
            Boolean(merchantPairKey && dismissedConflictKeys.has(merchantPairKey)) ||
            Boolean(txA.merchant_txn_id && dismissedConflictKeys.has(`ref:${txA.merchant_txn_id}`)) ||
            Boolean(txB.merchant_txn_id && dismissedConflictKeys.has(`ref:${txB.merchant_txn_id}`));

          if (!seenPairs.has(pairKey) && !isDismissed) {
            seenPairs.add(pairKey);
            list.push({
              key: pairKey,
              txA,
              txB,
              reason: check.reason || 'Potential duplicate linked bill payment',
              feeDifference: check.feeDifference || 0,
            });
          }
        }
      }
    }
    return list;
  }, [transactions, dismissedConflictKeys]);

  const conflictingTxIdMap = React.useMemo(() => {
    const map = new Map<string, { txA: Transaction; txB: Transaction; reason: string; feeDifference: number }>();
    for (const c of detectedConflicts) {
      map.set(c.txA.id, c);
      map.set(c.txB.id, c);
    }
    return map;
  }, [detectedConflicts]);
  
  const [selectedTx, setSelectedTx] = useState<Transaction | null>(null);

  const handleResolveMergeBank = async (txBank: Transaction, txWallet: Transaction) => {
    try {
      const pairKey = [txBank.id, txWallet.id].sort().join(':');
      const merchantPairKey = txBank.merchant_txn_id && txWallet.merchant_txn_id
        ? [txBank.merchant_txn_id, txWallet.merchant_txn_id].sort().join(':')
        : null;

      const bankNote = txBank.note || '';
      const bankNoteBase = bankNote.includes('Reconciled with')
        ? bankNote
        : bankNote
        ? `${bankNote} (Reconciled with ${txWallet.title})`
        : `Linked bank payment (Reconciled with ${txWallet.title})`;
      const finalBankNote = `${bankNoteBase} [reconciled_with:${txWallet.id}] [reconciled_ref:${txWallet.merchant_txn_id || '-'}] [conflict_resolved]`;

      await updateTransaction(txBank.id, {
        status: 'paid',
        bill_id: txWallet.bill_id || txBank.bill_id,
        note: finalBankNote,
      });

      // Mark duplicate wallet entry as declined instead of hard deletion.
      // This preserves its merchant_txn_id in Postgres so future account statement syncs
      // recognize it and do NOT re-import this duplicate entry.
      await updateTransaction(
        txWallet.id,
        {
          status: 'declined',
          note: `Merged duplicate with ${txBank.title} [reconciled_with:${txBank.id}] [reconciled_ref:${txBank.merchant_txn_id || '-'}] [conflict_resolved]`,
        },
        { skipBalanceAdjustment: true }
      );

      saveDismissedKey(pairKey);
      if (merchantPairKey) saveDismissedKey(merchantPairKey);
      if (txWallet.merchant_txn_id) saveDismissedKey(`ref:${txWallet.merchant_txn_id}`);

      toast.add({
        title: 'Conflict Resolved',
        description: `Kept Bank payment (${formatNepalCurrency(txBank.amount)}) and resolved duplicate wallet entry.`,
        type: 'success',
      });
      setResolvingConflict(null);
    } catch (err: any) {
      toast.add({
        title: 'Resolution Failed',
        description: err?.message || 'Could not merge transactions.',
        type: 'error',
      });
    }
  };

  const handleResolveMergeWallet = async (txWallet: Transaction, txBank: Transaction) => {
    try {
      const pairKey = [txWallet.id, txBank.id].sort().join(':');
      const merchantPairKey = txWallet.merchant_txn_id && txBank.merchant_txn_id
        ? [txWallet.merchant_txn_id, txBank.merchant_txn_id].sort().join(':')
        : null;

      const walletNote = txWallet.note || '';
      const walletNoteBase = walletNote.includes('Reconciled with')
        ? walletNote
        : walletNote
        ? `${walletNote} (Reconciled with ${txBank.title})`
        : `Wallet payment (Reconciled with ${txBank.title})`;
      const finalWalletNote = `${walletNoteBase} [reconciled_with:${txBank.id}] [reconciled_ref:${txBank.merchant_txn_id || '-'}] [conflict_resolved]`;

      await updateTransaction(txWallet.id, {
        status: 'paid',
        bill_id: txBank.bill_id || txWallet.bill_id,
        note: finalWalletNote,
      });

      // Mark duplicate bank entry as declined so its merchant_txn_id prevents re-creation upon refresh
      await updateTransaction(
        txBank.id,
        {
          status: 'declined',
          note: `Merged duplicate with ${txWallet.title} [reconciled_with:${txWallet.id}] [reconciled_ref:${txWallet.merchant_txn_id || '-'}] [conflict_resolved]`,
        },
        { skipBalanceAdjustment: true }
      );

      saveDismissedKey(pairKey);
      if (merchantPairKey) saveDismissedKey(merchantPairKey);
      if (txBank.merchant_txn_id) saveDismissedKey(`ref:${txBank.merchant_txn_id}`);

      toast.add({
        title: 'Conflict Resolved',
        description: `Kept wallet transaction (${formatNepalCurrency(txWallet.amount)}) and resolved duplicate bank entry.`,
        type: 'success',
      });
      setResolvingConflict(null);
    } catch (err: any) {
      toast.add({
        title: 'Resolution Failed',
        description: err?.message || 'Could not merge transactions.',
        type: 'error',
      });
    }
  };

  const handleDismissConflict = async (pairKey: string) => {
    saveDismissedKey(pairKey);
    if (resolvingConflict) {
      const { txA, txB } = resolvingConflict;
      const merchantPairKey = txA.merchant_txn_id && txB.merchant_txn_id
        ? [txA.merchant_txn_id, txB.merchant_txn_id].sort().join(':')
        : null;
      if (merchantPairKey) saveDismissedKey(merchantPairKey);

      // Persist conflict dismissal to transaction notes so it synchronizes across devices
      try {
        const noteA = txA.note || '';
        const noteB = txB.note || '';
        if (!noteA.includes('[conflict_dismissed')) {
          await updateTransaction(txA.id, {
            note: `${noteA} [conflict_dismissed:${txB.id}]${txB.merchant_txn_id ? ` [conflict_dismissed:${txB.merchant_txn_id}]` : ''}`,
          }, { skipBalanceAdjustment: true });
        }
        if (!noteB.includes('[conflict_dismissed')) {
          await updateTransaction(txB.id, {
            note: `${noteB} [conflict_dismissed:${txA.id}]${txA.merchant_txn_id ? ` [conflict_dismissed:${txA.merchant_txn_id}]` : ''}`,
          }, { skipBalanceAdjustment: true });
        }
      } catch (e) {
        console.warn('Could not persist conflict dismissal to transaction notes:', e);
      }
    }
    setResolvingConflict(null);
    toast.add({
      title: 'Conflict Dismissed',
      description: 'Both transactions will be kept as separate records.',
      type: 'info',
    });
  };

  const getBalanceAfterTx = (targetTx: Transaction) => {
    const acc = accounts?.find((a) => a.id === targetTx.account_id);
    if (!acc) return 0;

    // Sort all transactions belonging to this account from newest to oldest
    const accountTxs = [...transactions]
      .filter((t) => t.account_id === targetTx.account_id)
      .sort((a, b) => {
        const timeA = new Date(a.date).getTime();
        const timeB = new Date(b.date).getTime();
        if (timeB !== timeA) return timeB - timeA;
        const createA = a.created_at ? new Date(a.created_at).getTime() : 0;
        const createB = b.created_at ? new Date(b.created_at).getTime() : 0;
        return createB - createA;
      });

    let runningBal = acc.balance;
    for (const tx of accountTxs) {
      if (tx.id === targetTx.id) {
        return runningBal;
      }
      // Revert newer transaction to obtain the balance state prior to it
      if (tx.status !== 'pending') {
        const delta = tx.type === 'income' ? tx.amount : -tx.amount;
        runningBal -= delta;
      }
    }
    return runningBal;
  };

  const handleEdit = (tx: Transaction) => {
    setEditingTx(tx);
    setIsEditModalOpen(true);
  };

  const handleMarkAsPaid = (tx: Transaction) => {
    setMarkPaidTx(tx);
  };

  const handleDeclineTx = async (tx: Transaction) => {
    try {
      await declineRecurring(tx.id);
      toast.add({
        title: 'Transaction Declined',
        description: `Declined "${tx.title}". Skipped for this period.`,
        type: 'info',
      });
    } catch (err: any) {
      toast.add({
        title: 'Decline Failed',
        description: err?.message || 'Could not decline transaction.',
        type: 'error',
      });
    }
  };

  const handleConfirmDelete = async (revertBalance: boolean = true) => {
    if (!pendingDeleteTx) return;
    setIsDeleting(true);
    try {
      await deleteTransaction(pendingDeleteTx.id, revertBalance);
      toast.add({
        title: 'Transaction Deleted',
        description: `Removed "${pendingDeleteTx.title}" from your ledger.`,
        type: 'success'
      });
      setPendingDeleteTx(null);
    } catch (err: any) {
      toast.add({
        title: 'Delete Failed',
        description: err.message || 'Could not delete transaction.',
        type: 'error'
      });
    } finally {
      setIsDeleting(false);
    }
  };

  // Reset page when filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, selectedCategory, selectedType, selectedAccount, selectedStatus, startDate, endDate]);

  // Filter transactions
  const filteredTransactions = transactions.filter((tx) => {
    // Exclude declined recurring transactions
    if (tx.status === 'declined') return false;

    const matchesSearch =
      tx.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (tx.vendor_name && tx.vendor_name.toLowerCase().includes(searchTerm.toLowerCase())) ||
      (tx.note && tx.note.toLowerCase().includes(searchTerm.toLowerCase()));

    const txCatId = tx.category_id || (tx as any).categoryId;
    const matchesCategory = selectedCategory === 'all' || txCatId === selectedCategory;
    const matchesType = selectedType === 'all' || tx.type === selectedType;
    const matchesAccount = selectedAccount === 'all' || tx.account_id === selectedAccount;
    const matchesStatus = selectedStatus === 'all' || tx.status === selectedStatus;

    // Date range filter
    const txTime = new Date(tx.date).getTime();
    const matchesStartDate = !startDate || txTime >= new Date(startDate).getTime();
    const matchesEndDate = !endDate || txTime <= new Date(`${endDate}T23:59:59.999`).getTime();

    return (
      matchesSearch &&
      matchesCategory &&
      matchesType &&
      matchesAccount &&
      matchesStatus &&
      matchesStartDate &&
      matchesEndDate
    );
  });

  const hasActiveFilters = Boolean(
    searchTerm ||
    selectedCategory !== 'all' ||
    selectedType !== defaultType ||
    selectedAccount !== 'all' ||
    selectedStatus !== 'all' ||
    startDate ||
    endDate
  );

  const handleResetFilters = () => {
    setSearchTerm('');
    setSelectedCategory('all');
    setSelectedType(defaultType);
    setSelectedAccount('all');
    setSelectedStatus('all');
    setStartDate('');
    setEndDate('');
  };

  const pageSize = limit || 15;
  const totalItems = filteredTransactions.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const safeCurrentPage = Math.min(Math.max(1, currentPage), totalPages);
  const startIndex = (safeCurrentPage - 1) * pageSize;
  const endIndex = Math.min(startIndex + pageSize, totalItems);

  const displayList = limit
    ? filteredTransactions.slice(0, limit)
    : filteredTransactions.slice(startIndex, endIndex);

  const isPaidStatus = (s: string) => s === 'paid' || s === 'completed' || s === 'success';

  const getCategoryId = (tx: Transaction) => tx.category_id || (tx as any).categoryId;
  const getCategoryName = (tx: Transaction) =>
    categories.find((c) => c.id === getCategoryId(tx))?.name || tx.service_category || 'General';
  const getCategoryIconName = (tx: Transaction) => {
    const catId = getCategoryId(tx);
    return catId === 'cat-19' || catId === 'cat-20' ? 'arrow-right-left' : categories.find((c) => c.id === catId)?.icon;
  };
  const getAccountName = (tx: Transaction) =>
    accounts?.find((a: any) => a.id === tx.account_id)?.name || 'Main account';

  const amountClass = (tx: Transaction) =>
    tx.type === 'income'
      ? 'text-emerald-600 dark:text-emerald-400'
      : tx.type === 'transfer'
      ? 'text-zinc-900 dark:text-zinc-100'
      : 'text-rose-600 dark:text-rose-400';
  const amountText = (tx: Transaction) =>
    `${tx.type === 'income' ? '+' : tx.type === 'transfer' ? '' : '\u2212'}${maskCurrency(tx.amount, isAmountHidden)}`;

  const renderStatusBadge = (tx: Transaction) => {
    const s = (tx.status || 'paid').toLowerCase();
    if (s === 'pending') return <Badge variant="warning">Pending</Badge>;
    if (isPaidStatus(s)) return <Badge variant="primary">Paid</Badge>;
    if (s === 'overdue' || s === 'failed') return <Badge variant="destructive">Overdue</Badge>;
    return <Badge variant="secondary" className="capitalize">{tx.status}</Badge>;
  };

  const renderDuplicateBadge = (tx: Transaction) =>
    conflictingTxIdMap.has(tx.id) ? (
      <Badge
        variant="warning"
        role="button"
        tabIndex={0}
        onClick={(e) => {
          e.stopPropagation();
          const c = conflictingTxIdMap.get(tx.id);
          if (c) setResolvingConflict(c as any);
        }}
        className="cursor-pointer hover:bg-amber-100 dark:hover:bg-amber-500/20"
        title="Resolve duplicate linked payment"
      >
        <AlertTriangle /> Duplicate
      </Badge>
    ) : null;

  const renderRecurringBadge = (tx: Transaction) =>
    tx.is_recurring ? (
      <Badge variant="secondary">
        <Repeat /> Recurring
      </Badge>
    ) : null;

  const emptyState = hasActiveFilters ? (
    <EmptyState
      icon={Search}
      title="No results"
      description="No transactions match these filters."
      action={
        showFilters ? (
          <Button variant="outline" size="sm" onClick={handleResetFilters}>
            Clear filters
          </Button>
        ) : undefined
      }
    />
  ) : (
    <EmptyState
      icon={ArrowRightLeft}
      title="No transactions yet"
      description="Add a transaction or sync an account to see your activity here."
    />
  );

  // Two-line list: always on the dashboard, mobile-only on the transactions page.
  const compactList = (
    <div className={showFilters ? 'sm:hidden' : ''}>
      {isLoading ? (
        <ul className="divide-y divide-zinc-100 dark:divide-zinc-800">
          {[...Array(4)].map((_, i) => (
            <li key={i} className="px-4 sm:px-5 py-3 space-y-2 animate-pulse">
              <div className="flex items-center justify-between gap-3">
                <div className="h-4 w-36 bg-zinc-100 dark:bg-zinc-800 rounded" />
                <div className="h-4 w-20 bg-zinc-100 dark:bg-zinc-800 rounded" />
              </div>
              <div className="h-3 w-44 bg-zinc-100 dark:bg-zinc-800 rounded" />
            </li>
          ))}
        </ul>
      ) : displayList.length === 0 ? (
        emptyState
      ) : (
        <ul className="divide-y divide-zinc-100 dark:divide-zinc-800">
          {displayList.map((tx, idx) => {
            const normalizedStatus = (tx.status || 'paid').toLowerCase();
            return (
              <li
                key={`mob-${tx.id || 'tx'}-${idx}`}
                onClick={() => setSelectedTx(tx)}
                className="flex items-center gap-3 px-4 sm:px-5 py-3 cursor-pointer hover:bg-zinc-50 dark:hover:bg-zinc-800/50 transition-colors"
              >
                <CategoryIcon name={getCategoryIconName(tx)} className="h-4 w-4 shrink-0 text-zinc-400" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-3">
                    <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100 truncate">{tx.title}</p>
                    <span className={`text-sm font-semibold tabular-nums whitespace-nowrap ${amountClass(tx)}`}>
                      {amountText(tx)}
                    </span>
                  </div>
                  <div className="mt-0.5 flex items-center justify-between gap-3">
                    <p className="text-[13px] text-zinc-500 dark:text-zinc-400 truncate">
                      {getCategoryName(tx)} · {formatAppDate(tx.date, dateSystem)} · {getAccountName(tx)}
                    </p>
                    <div className="flex items-center gap-1 shrink-0">
                      {renderDuplicateBadge(tx)}
                      {!isPaidStatus(normalizedStatus) && renderStatusBadge(tx)}
                    </div>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );

  const thClass = 'h-10 px-3 text-xs font-medium text-zinc-500 dark:text-zinc-400 whitespace-nowrap';

  return (
    <>
      <div className="space-y-4">
        {/* Linked payment conflict notice */}
        {detectedConflicts.length > 0 && (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 dark:border-amber-500/20 dark:bg-amber-500/10">
            <div className="flex items-start gap-3 min-w-0">
              <AlertTriangle className="h-4 w-4 mt-0.5 shrink-0 text-amber-600 dark:text-amber-400" />
              <div className="min-w-0">
                <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
                  {detectedConflicts.length} possible duplicate payment{detectedConflicts.length > 1 ? 's' : ''}
                </p>
                <p className="mt-0.5 text-[13px] text-zinc-600 dark:text-zinc-400">
                  The same bill appears in both a wallet and a linked bank statement, sometimes with a convenience fee.
                </p>
              </div>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setResolvingConflict(detectedConflicts[0])}
              className="shrink-0"
            >
              Review {detectedConflicts.length > 1 ? 'duplicates' : 'duplicate'}
            </Button>
          </div>
        )}

        {/* Filters toolbar */}
        {showFilters && (
          <div className="flex flex-col lg:flex-row lg:flex-wrap lg:items-center gap-2">
            <div className="relative w-full lg:w-auto lg:flex-1 lg:min-w-[200px] lg:max-w-sm">
              <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-400" />
              <Input
                placeholder="Search title, vendor or note"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="h-9 pl-9 pr-9"
                aria-label="Search transactions"
              />
              {searchTerm && (
                <button
                  type="button"
                  onClick={() => setSearchTerm('')}
                  aria-label="Clear search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2">
              <Select value={selectedCategory} onValueChange={(val) => val && setSelectedCategory(val)}>
                <SelectTrigger className="w-full sm:w-[150px] h-9" aria-label="Category">
                  <SelectValue placeholder="All categories" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All categories</SelectItem>
                  {categories.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select value={selectedType} onValueChange={(val) => val && setSelectedType(val)}>
                <SelectTrigger className="w-full sm:w-[130px] h-9" aria-label="Type">
                  <SelectValue placeholder="All types" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All types</SelectItem>
                  <SelectItem value="expense">Expenses</SelectItem>
                  <SelectItem value="income">Income</SelectItem>
                  <SelectItem value="transfer">Transfers</SelectItem>
                </SelectContent>
              </Select>

              <Select value={selectedAccount} onValueChange={(val) => val && setSelectedAccount(val)}>
                <SelectTrigger className="w-full sm:w-[150px] h-9" aria-label="Account">
                  <SelectValue placeholder="All accounts" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All accounts</SelectItem>
                  {accounts?.map((a: any) => (
                    <SelectItem key={a.id} value={a.id}>
                      {a.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select value={selectedStatus} onValueChange={(val) => val && setSelectedStatus(val)}>
                <SelectTrigger className="w-full sm:w-[130px] h-9" aria-label="Status">
                  <SelectValue placeholder="Any status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Any status</SelectItem>
                  <SelectItem value="paid">Paid</SelectItem>
                  <SelectItem value="pending">Pending</SelectItem>
                  <SelectItem value="cancelled">Cancelled</SelectItem>
                </SelectContent>
              </Select>

              <div className="col-span-2 flex items-center gap-2 sm:w-auto">
                <AppDatePicker
                  value={startDate}
                  onChange={setStartDate}
                  placeholder="From"
                  className="w-full sm:w-[130px] h-9"
                />
                <span className="text-sm text-zinc-400">–</span>
                <AppDatePicker
                  value={endDate}
                  onChange={setEndDate}
                  placeholder="To"
                  className="w-full sm:w-[130px] h-9"
                />
              </div>

              {hasActiveFilters && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={handleResetFilters}
                  className="col-span-2 sm:col-span-1"
                >
                  <X /> Clear filters
                </Button>
              )}
            </div>
          </div>
        )}

        <Card className="p-0 gap-0 overflow-hidden">
          {/* Dashboard header */}
          {!showFilters && (
            <CardHeader className="flex-row items-start justify-between gap-4 px-5 pt-5 pb-3">
              <div className="min-w-0">
                <CardTitle>Recent transactions</CardTitle>
                <CardDescription>Latest income, spending and transfers</CardDescription>
              </div>
              <Link
                href="/transactions"
                className="shrink-0 inline-flex items-center gap-1 text-sm font-medium text-emerald-700 dark:text-emerald-400 hover:underline underline-offset-4"
              >
                View all
                <ChevronRight className="h-4 w-4" />
              </Link>
            </CardHeader>
          )}

          {compactList}

          {/* Table (transactions page, >= 640px) */}
          {showFilters && (
            <div className="hidden sm:block overflow-x-auto">
              <table className="w-full min-w-[860px] text-left border-collapse">
                <thead>
                  <tr className="border-b border-zinc-200 dark:border-zinc-800">
                    <th className={`${thClass} pl-5`}>Title</th>
                    <th className={thClass}>Category</th>
                    <th className={thClass}>Account</th>
                    <th className={thClass}>Date</th>
                    <th className={thClass}>Source</th>
                    <th className={thClass}>Status</th>
                    <th className={`${thClass} text-right`}>Amount</th>
                    <th className={`${thClass} pr-5 w-[136px]`}>
                      <span className="sr-only">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800 text-sm">
                  {isLoading ? (
                    [...Array(5)].map((_, i) => (
                      <tr key={i} className="animate-pulse">
                        <td className="h-12 pl-5 pr-3"><div className="h-4 w-36 bg-zinc-100 dark:bg-zinc-800 rounded" /></td>
                        <td className="px-3"><div className="h-4 w-20 bg-zinc-100 dark:bg-zinc-800 rounded" /></td>
                        <td className="px-3"><div className="h-4 w-24 bg-zinc-100 dark:bg-zinc-800 rounded" /></td>
                        <td className="px-3"><div className="h-4 w-20 bg-zinc-100 dark:bg-zinc-800 rounded" /></td>
                        <td className="px-3"><div className="h-4 w-14 bg-zinc-100 dark:bg-zinc-800 rounded" /></td>
                        <td className="px-3"><div className="h-5 w-12 bg-zinc-100 dark:bg-zinc-800 rounded-full" /></td>
                        <td className="px-3"><div className="h-4 w-20 bg-zinc-100 dark:bg-zinc-800 rounded ml-auto" /></td>
                        <td className="pr-5" />
                      </tr>
                    ))
                  ) : displayList.length === 0 ? (
                    <tr>
                      <td colSpan={8}>{emptyState}</td>
                    </tr>
                  ) : (
                    displayList.map((tx, idx) => {
                      const accName = getAccountName(tx);
                      const catName = getCategoryName(tx);
                      return (
                        <tr
                          key={`${tx.id || 'tx'}-${idx}`}
                          onClick={() => setSelectedTx(tx)}
                          className="group cursor-pointer hover:bg-zinc-50 dark:hover:bg-zinc-800/50 transition-colors"
                        >
                          <td className="h-12 pl-5 pr-3 font-medium text-zinc-900 dark:text-zinc-100">
                            <span className="block truncate max-w-[260px]" title={tx.title}>
                              {tx.title}
                            </span>
                          </td>
                          <td className="px-3 text-zinc-600 dark:text-zinc-400">
                            <div className="flex items-center gap-2 max-w-[160px]">
                              <CategoryIcon name={getCategoryIconName(tx)} className="h-4 w-4 shrink-0 text-zinc-400" />
                              <span className="truncate">{catName}</span>
                            </div>
                          </td>
                          <td className="px-3 text-zinc-600 dark:text-zinc-400">
                            <span className="block truncate max-w-[150px]" title={accName}>
                              {accName}
                            </span>
                          </td>
                          <td className="px-3 text-zinc-500 dark:text-zinc-400 whitespace-nowrap">
                            {formatAppDate(tx.date, dateSystem)}
                          </td>
                          <td className="px-3 text-[13px] text-zinc-500 dark:text-zinc-400 whitespace-nowrap">
                            {tx.merchant_txn_id ? 'Synced' : 'Manual'}
                          </td>
                          <td className="px-3">
                            <div className="flex items-center gap-1.5">
                              {renderStatusBadge(tx)}
                              {renderRecurringBadge(tx)}
                              {renderDuplicateBadge(tx)}
                            </div>
                          </td>
                          <td className={`px-3 text-right font-semibold tabular-nums whitespace-nowrap ${amountClass(tx)}`}>
                            {amountText(tx)}
                          </td>
                          <td className="pl-2 pr-5">
                            <div className="flex items-center justify-end gap-0.5 whitespace-nowrap">
                              {tx.status === 'pending' && (
                                <>
                                  <Button
                                    variant="ghost"
                                    size="icon-sm"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleMarkAsPaid(tx);
                                    }}
                                    aria-label="Mark as paid"
                                    title="Mark as paid"
                                  >
                                    <Check className="h-4 w-4" />
                                  </Button>
                                  <Button
                                    variant="ghost"
                                    size="icon-sm"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleDeclineTx(tx);
                                    }}
                                    aria-label="Decline (skip this period)"
                                    title="Decline (skip this period)"
                                  >
                                    <X className="h-4 w-4" />
                                  </Button>
                                </>
                              )}
                              <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
                                <Button
                                  variant="ghost"
                                  size="icon-sm"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleEdit(tx);
                                  }}
                                  aria-label="Edit transaction"
                                  title="Edit"
                                >
                                  <Pencil className="h-4 w-4" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="icon-sm"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setPendingDeleteTx({ id: tx.id, title: tx.title });
                                  }}
                                  aria-label="Delete transaction"
                                  title="Delete"
                                  className="hover:text-rose-600 dark:hover:text-rose-400"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </Button>
                              </div>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          )}

          {/* Pagination */}
          {showFilters && totalItems > 0 && (
            <div className="flex items-center justify-between gap-3 border-t border-zinc-200 dark:border-zinc-800 px-4 sm:px-5 py-3">
              <p className="text-[13px] text-zinc-500 dark:text-zinc-400 tabular-nums">
                {startIndex + 1}–{endIndex} of {totalItems}
              </p>

              {totalPages > 1 && (
                <div className="flex items-center gap-2">
                  <span className="hidden sm:inline text-[13px] text-zinc-500 dark:text-zinc-400 tabular-nums">
                    Page {safeCurrentPage} of {totalPages}
                  </span>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setCurrentPage((prev) => Math.max(prev - 1, 1))}
                    disabled={safeCurrentPage <= 1}
                  >
                    <ChevronLeft /> Previous
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setCurrentPage((prev) => Math.min(prev + 1, totalPages))}
                    disabled={safeCurrentPage >= totalPages}
                  >
                    Next <ChevronRight />
                  </Button>
                </div>
              )}
            </div>
          )}
        </Card>
      </div>

      <AddTransactionModal
        isOpen={isEditModalOpen}
        onClose={() => {
          setIsEditModalOpen(false);
          setEditingTx(null);
        }}
        editingTransaction={editingTx}
      />

      <ConfirmDeleteModal
        isOpen={!!pendingDeleteTx}
        onClose={() => setPendingDeleteTx(null)}
        onConfirm={handleConfirmDelete}
        title="Delete transaction?"
        description={`"${pendingDeleteTx?.title}" will be permanently removed.`}
        isLoading={isDeleting}
        showRevertBalanceCheckbox={true}
      />

      <MarkTransactionPaidModal
        isOpen={!!markPaidTx}
        onClose={() => setMarkPaidTx(null)}
        transaction={markPaidTx}
      />

      <Dialog open={!!selectedTx} onOpenChange={(open) => !open && setSelectedTx(null)}>
        <DialogContent className="sm:max-w-md max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Transaction details</DialogTitle>
          </DialogHeader>
          {selectedTx && (
            <div className="space-y-5">
              <div>
                <p className="text-base font-semibold text-zinc-900 dark:text-zinc-100 break-words">{selectedTx.title}</p>
                <p className={`mt-1 text-2xl font-semibold tabular-nums ${amountClass(selectedTx)}`}>
                  {amountText(selectedTx)}
                </p>
              </div>

              <dl className="grid grid-cols-2 gap-x-6 gap-y-4 text-sm">
                <div>
                  <dt className="text-xs text-zinc-500 dark:text-zinc-400">Balance after</dt>
                  <dd className="mt-0.5 font-medium tabular-nums text-zinc-900 dark:text-zinc-100">
                    {maskCurrency(getBalanceAfterTx(selectedTx), isAmountHidden)}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-zinc-500 dark:text-zinc-400">Date</dt>
                  <dd className="mt-0.5 font-medium text-zinc-900 dark:text-zinc-100">
                    {formatAppDate(selectedTx.date, dateSystem)}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-zinc-500 dark:text-zinc-400">Category</dt>
                  <dd className="mt-0.5 font-medium text-zinc-900 dark:text-zinc-100">{getCategoryName(selectedTx)}</dd>
                </div>
                <div>
                  <dt className="text-xs text-zinc-500 dark:text-zinc-400">Status</dt>
                  <dd className="mt-1">{renderStatusBadge(selectedTx)}</dd>
                </div>
                <div>
                  <dt className="text-xs text-zinc-500 dark:text-zinc-400">Account</dt>
                  <dd className="mt-0.5 font-medium text-zinc-900 dark:text-zinc-100">{getAccountName(selectedTx)}</dd>
                </div>
                <div>
                  <dt className="text-xs text-zinc-500 dark:text-zinc-400">Vendor</dt>
                  <dd className="mt-0.5 font-medium text-zinc-900 dark:text-zinc-100">{selectedTx.vendor_name || '—'}</dd>
                </div>
                <div>
                  <dt className="text-xs text-zinc-500 dark:text-zinc-400">Source</dt>
                  <dd className="mt-0.5 font-medium text-zinc-900 dark:text-zinc-100">
                    {selectedTx.merchant_txn_id ? 'Synced' : 'Manual'}
                  </dd>
                </div>
                {selectedTx.is_recurring && (
                  <div>
                    <dt className="text-xs text-zinc-500 dark:text-zinc-400">Repeats</dt>
                    <dd className="mt-0.5 font-medium text-zinc-900 dark:text-zinc-100">Recurring</dd>
                  </div>
                )}
                <div className="col-span-2">
                  <dt className="text-xs text-zinc-500 dark:text-zinc-400">Transaction ID</dt>
                  <dd className="mt-0.5 font-code text-xs text-zinc-600 dark:text-zinc-400 break-all">{selectedTx.id}</dd>
                </div>
                {selectedTx.note && (
                  <div className="col-span-2">
                    <dt className="text-xs text-zinc-500 dark:text-zinc-400">Note</dt>
                    <dd className="mt-0.5 text-zinc-900 dark:text-zinc-100 whitespace-pre-wrap break-words">{selectedTx.note}</dd>
                  </div>
                )}
              </dl>

              {(selectedTx.status === 'pending' || showFilters) && (
                <DialogFooter className="pt-1">
                  {showFilters && (
                    <>
                      <Button
                        variant="ghost"
                        onClick={() => {
                          const tx = selectedTx;
                          setSelectedTx(null);
                          setPendingDeleteTx({ id: tx.id, title: tx.title });
                        }}
                        className="sm:mr-auto text-rose-600 hover:text-rose-700 dark:text-rose-400"
                      >
                        <Trash2 /> Delete
                      </Button>
                      <Button
                        variant="outline"
                        onClick={() => {
                          const tx = selectedTx;
                          setSelectedTx(null);
                          handleEdit(tx);
                        }}
                      >
                        <Pencil /> Edit
                      </Button>
                    </>
                  )}
                  {selectedTx.status === 'pending' && (
                    <>
                      <Button
                        variant="outline"
                        onClick={() => {
                          const tx = selectedTx;
                          setSelectedTx(null);
                          handleDeclineTx(tx);
                        }}
                      >
                        Decline
                      </Button>
                      <Button
                        onClick={() => {
                          const tx = selectedTx;
                          setSelectedTx(null);
                          handleMarkAsPaid(tx);
                        }}
                      >
                        <CheckCircle2 /> Mark as paid
                      </Button>
                    </>
                  )}
                </DialogFooter>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Linked duplicate payment resolver */}
      {resolvingConflict && (
        <Dialog open={Boolean(resolvingConflict)} onOpenChange={(open) => !open && setResolvingConflict(null)}>
          <DialogContent className="sm:max-w-lg">
            <DialogHeader>
              <DialogTitle>Resolve duplicate payment</DialogTitle>
              <DialogDescription>
                Paying a bill from a linked bank account can add a small convenience fee (e.g. Rs. 5.65) and create two
                entries. Choose which one to keep.
              </DialogDescription>
            </DialogHeader>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 p-3 space-y-1">
                <p className="text-xs text-zinc-500 dark:text-zinc-400">Entry 1 · wallet or direct</p>
                <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100 truncate">{resolvingConflict.txA.title}</p>
                <p className="text-[13px] text-zinc-500 dark:text-zinc-400 truncate">
                  {accounts?.find(a => a.id === resolvingConflict.txA.account_id)?.name || 'Account A'}
                </p>
                <p className="text-base font-semibold tabular-nums text-zinc-900 dark:text-zinc-100">
                  {maskCurrency(resolvingConflict.txA.amount, isAmountHidden)}
                </p>
                <Badge variant="secondary" className="capitalize">{resolvingConflict.txA.status}</Badge>
              </div>

              <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 p-3 space-y-1">
                <p className="text-xs text-zinc-500 dark:text-zinc-400">Entry 2 · linked bank debit</p>
                <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100 truncate">{resolvingConflict.txB.title}</p>
                <p className="text-[13px] text-zinc-500 dark:text-zinc-400 truncate">
                  {accounts?.find(a => a.id === resolvingConflict.txB.account_id)?.name || 'Account B'}
                </p>
                <p className="text-base font-semibold tabular-nums text-zinc-900 dark:text-zinc-100">
                  {maskCurrency(resolvingConflict.txB.amount, isAmountHidden)}
                </p>
                <p className="text-xs text-amber-700 dark:text-amber-400">
                  {resolvingConflict.feeDifference > 0
                    ? `Includes ${isAmountHidden ? 'a' : `Rs. ${resolvingConflict.feeDifference.toFixed(2)}`} fee`
                    : 'Same amount'}
                </p>
              </div>
            </div>

            <div className="space-y-2">
              <button
                type="button"
                onClick={() => {
                  const isBHigher = resolvingConflict.txB.amount >= resolvingConflict.txA.amount;
                  const bankTx = isBHigher ? resolvingConflict.txB : resolvingConflict.txA;
                  const walletTx = isBHigher ? resolvingConflict.txA : resolvingConflict.txB;
                  handleResolveMergeBank(bankTx, walletTx);
                }}
                className="w-full flex items-start gap-3 rounded-lg border border-emerald-600 bg-emerald-50 p-3 text-left transition-colors hover:bg-emerald-100 dark:border-emerald-500/50 dark:bg-emerald-500/10 dark:hover:bg-emerald-500/15"
              >
                <CheckCircle2 className="h-4 w-4 mt-0.5 shrink-0 text-emerald-700 dark:text-emerald-400" />
                <span>
                  <span className="block text-sm font-medium text-zinc-900 dark:text-zinc-100">
                    Keep the bank payment and fee (recommended)
                  </span>
                  <span className="block mt-0.5 text-[13px] text-zinc-600 dark:text-zinc-400">
                    Keeps the actual amount taken from your bank and marks the bill as paid.
                  </span>
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  const isBHigher = resolvingConflict.txB.amount >= resolvingConflict.txA.amount;
                  const bankTx = isBHigher ? resolvingConflict.txB : resolvingConflict.txA;
                  const walletTx = isBHigher ? resolvingConflict.txA : resolvingConflict.txB;
                  handleResolveMergeWallet(walletTx, bankTx);
                }}
                className="w-full flex items-start gap-3 rounded-lg border border-zinc-200 p-3 text-left transition-colors hover:bg-zinc-50 dark:border-zinc-800 dark:hover:bg-zinc-800/50"
              >
                <Layers className="h-4 w-4 mt-0.5 shrink-0 text-zinc-400" />
                <span>
                  <span className="block text-sm font-medium text-zinc-900 dark:text-zinc-100">Keep the wallet payment only</span>
                  <span className="block mt-0.5 text-[13px] text-zinc-500 dark:text-zinc-400">
                    Removes the bank statement entry and keeps the wallet payment.
                  </span>
                </span>
              </button>
            </div>

            <DialogFooter>
              <Button
                variant="ghost"
                onClick={() => {
                  const pairKey = [resolvingConflict.txA.id, resolvingConflict.txB.id].sort().join(':');
                  handleDismissConflict(pairKey);
                }}
              >
                Keep both
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </>
  );
}
