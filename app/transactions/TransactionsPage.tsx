'use client';

import React, { useState, Suspense } from 'react';
import { PageLayout } from '@/components/PageLayout';
import { PageHeader } from '@/components/ui/page-header';
import { RecentTransactionsList } from '@/components/RecentTransactionsList';
import { AddAccountModal } from '@/components/AddAccountModal';
import { AuthModal } from '@/components/AuthModal';
import { Button } from '@/components/ui/button';
import { Plus, RefreshCcw, Download } from 'lucide-react';
import { AddTransactionModal } from '@/components/AddTransactionModal';
import { useBudget } from '@/lib/context/BudgetContext';
import { toast } from '@/components/ui/toast';

export default function TransactionsPage() {
  const { transactions, refreshData } = useBudget();
  const [isAddAccountOpen, setIsAddAccountOpen] = useState(false);
  const [isAuthOpen, setIsAuthOpen] = useState(false);
  const [isAddTransactionOpen, setIsAddTransactionOpen] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const handleRefresh = async () => {
    setIsRefreshing(true);
    try {
      await refreshData();
      toast.add({
        title: 'Transactions refreshed',
        description: 'Transactions and balances are up to date.',
        type: 'success',
      });
    } catch (err: any) {
      toast.add({
        title: 'Could not refresh',
        description: err?.message || 'Could not refresh transactions.',
        type: 'error',
      });
    } finally {
      setIsRefreshing(false);
    }
  };

  const handleExportCSV = () => {
    if (!transactions || transactions.length === 0) {
      toast.add({
        title: 'Nothing to export',
        description: 'There are no transactions to export.',
        type: 'warning',
      });
      return;
    }

    const headers = [
      'Bill ID',
      'Title',
      'Vendor Name',
      'Service Category',
      'Type',
      'Amount (NPR)',
      'Status',
      'Date',
      'Note',
    ];
    const rows = transactions.map((tx, idx) => [
      `BILL-${430 + idx}`,
      `"${tx.title}"`,
      `"${tx.vendor_name || 'Vendor'}"`,
      `"${tx.service_category || 'General'}"`,
      tx.type,
      tx.amount,
      tx.status,
      tx.date,
      `"${tx.note || ''}"`,
    ]);

    const csvContent =
      'data:text/csv;charset=utf-8,' +
      [headers.join(','), ...rows.map((e) => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute(
      'download',
      `Bachat_Purchases_Export_${new Date().toISOString().split('T')[0]}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    toast.add({
      title: 'Export ready',
      description: `Exported ${transactions.length} transactions to CSV.`,
      type: 'success',
    });
  };

  return (
    <PageLayout
      className="space-y-6"
      onOpenAddTransaction={() => setIsAddTransactionOpen(true)}
      onOpenAddAccount={() => setIsAddAccountOpen(true)}
    >
      <PageHeader
        title="Transactions"
        description="Search, filter and export your income, spending and transfers."
        actions={
          <>
            <Button variant="ghost" onClick={handleRefresh} disabled={isRefreshing}>
              <RefreshCcw className={isRefreshing ? 'animate-spin' : ''} /> Refresh
            </Button>
            <Button variant="outline" onClick={handleExportCSV}>
              <Download /> Export CSV
            </Button>
            <Button onClick={() => setIsAddTransactionOpen(true)}>
              <Plus /> Add transaction
            </Button>
          </>
        }
      />

      <Suspense
        fallback={
          <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 divide-y divide-zinc-100 dark:divide-zinc-800">
            {[...Array(5)].map((_, i) => (
              <div key={i} className="flex items-center justify-between gap-4 px-5 py-4 animate-pulse">
                <div className="h-4 w-40 bg-zinc-100 dark:bg-zinc-800 rounded" />
                <div className="h-4 w-20 bg-zinc-100 dark:bg-zinc-800 rounded" />
              </div>
            ))}
          </div>
        }
      >
        <RecentTransactionsList showFilters={true} defaultType="all" />
      </Suspense>

      <AddAccountModal
        isOpen={isAddAccountOpen}
        onClose={() => setIsAddAccountOpen(false)}
      />
      <AuthModal isOpen={isAuthOpen} onClose={() => setIsAuthOpen(false)} />
      <AddTransactionModal
        isOpen={isAddTransactionOpen}
        onClose={() => setIsAddTransactionOpen(false)}
      />
    </PageLayout>
  );
}
