'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { Command } from 'cmdk';
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { useBudget } from '@/lib/context/BudgetContext';
import { useTheme } from '@/components/ThemeProvider';
import { Badge } from '@/components/ui/badge';
import { maskCurrency } from '@/lib/utils';
import { formatAppDate } from '@/lib/utils/nepaliDate';
import {
  LayoutDashboard,
  Receipt,
  Zap,
  LineChart,
  PieChart,
  Wallet,
  Settings,
  Handshake,
  Plus,
  Eye,
  EyeOff,
  Sun,
  Moon,
  Search,
  ArrowRight,
  TrendingDown,
  TrendingUp,
  Building2,
  Clock,
  ArrowUpRight,
  ArrowDownLeft,
  X,
  CreditCard,
  FileText,
  SlidersHorizontal,
  CheckCircle2,
  AlertTriangle
} from 'lucide-react';

interface CommandPaletteProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenAddTransaction?: () => void;
  onOpenAddAccount?: () => void;
}

type FilterScope = 'all' | 'transactions' | 'loans' | 'bills' | 'accounts' | 'pages' | 'actions';

export function CommandPalette({
  isOpen,
  onClose,
  onOpenAddTransaction,
  onOpenAddAccount
}: CommandPaletteProps) {
  const router = useRouter();
  const {
    transactions,
    accounts,
    bills,
    loans,
    categories,
    dateSystem,
    isAmountHidden,
    toggleAmountHidden
  } = useBudget();

  const { resolvedTheme, toggleTheme } = useTheme();
  const [search, setSearch] = useState('');
  const [activeScope, setActiveScope] = useState<FilterScope>('all');

  // Handle keyboard shortcut ⌘K / Ctrl+K
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (isOpen) {
          onClose();
        } else {
          window.dispatchEvent(new CustomEvent('toggle-command-palette'));
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  // Reset search when modal opens/closes
  useEffect(() => {
    if (isOpen) {
      setSearch('');
      setActiveScope('all');
    }
  }, [isOpen]);

  const handleNavigate = (path: string) => {
    onClose();
    router.push(path);
  };

  const isDark = resolvedTheme === 'dark';

  // Navigation pages list
  const pages = useMemo(() => [
    { label: 'Dashboard', path: '/', icon: LayoutDashboard, desc: 'Summary and cash flow' },
    { label: 'Transactions', path: '/transactions', icon: Receipt, desc: 'Income, expenses and statements' },
    { label: 'Lend & Borrow', path: '/ledger', icon: Handshake, desc: 'Money you lent or borrowed' },
    { label: 'Bills', path: '/bills', icon: Zap, desc: 'Electricity, internet and monthly dues' },
    { label: 'Share portfolio', path: '/portfolio', icon: LineChart, desc: 'MeroShare holdings and returns' },
    { label: 'Budgets and reports', path: '/budgets', icon: PieChart, desc: 'Spending limits and monthly breakdown' },
    { label: 'Accounts', path: '/accounts', icon: Wallet, desc: 'Banks and wallets' },
    { label: 'Settings', path: '/settings', icon: Settings, desc: 'Profile, security and preferences' },
  ], []);

  // Filter categories / scopes
  const scopes: { id: FilterScope; label: string; count?: number }[] = [
    { id: 'all', label: 'All' },
    { id: 'transactions', label: 'Transactions', count: transactions?.length },
    { id: 'loans', label: 'Lend & Borrow', count: loans?.length },
    { id: 'bills', label: 'Bills', count: bills?.length },
    { id: 'accounts', label: 'Accounts', count: accounts?.length },
    { id: 'pages', label: 'Pages' },
    { id: 'actions', label: 'Actions' },
  ];

  const groupClass =
    '[&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:pt-3 [&_[cmdk-group-heading]]:pb-1 [&_[cmdk-group-heading]]:text-xs [&_[cmdk-group-heading]]:font-medium [&_[cmdk-group-heading]]:text-zinc-500 dark:[&_[cmdk-group-heading]]:text-zinc-400';
  const itemClass =
    'flex min-h-9 cursor-pointer items-center justify-between gap-3 rounded-md px-2 py-1.5 text-sm text-zinc-700 transition-colors aria-selected:bg-zinc-100 aria-selected:text-zinc-900 dark:text-zinc-300 dark:aria-selected:bg-zinc-800 dark:aria-selected:text-zinc-100';
  const iconClass = 'h-4 w-4 shrink-0 text-zinc-400';
  const metaClass = 'truncate text-xs text-zinc-500 dark:text-zinc-400';
  const kbdClass =
    'inline-flex items-center rounded border border-zinc-200 px-1.5 py-0.5 text-xs text-zinc-500 dark:border-zinc-700 dark:text-zinc-400';

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent
        showCloseButton={false}
        className="gap-0 overflow-hidden rounded-xl border-zinc-200 bg-white p-0 shadow-lg sm:max-w-2xl dark:border-zinc-800 dark:bg-zinc-900"
      >
        <DialogTitle className="sr-only">Search</DialogTitle>
        <DialogDescription className="sr-only">
          Search transactions, loans, bills, accounts and pages
        </DialogDescription>

        <Command className="flex w-full flex-col focus:outline-none" loop shouldFilter={true}>
          {/* Search input */}
          <div className="flex items-center gap-3 border-b border-zinc-200 px-4 dark:border-zinc-800">
            <Search className="h-4 w-4 shrink-0 text-zinc-400" />
            <Command.Input
              value={search}
              onValueChange={setSearch}
              placeholder="Search transactions, bills, accounts, pages…"
              className="h-12 w-full bg-transparent text-sm text-zinc-900 placeholder:text-zinc-400 focus:outline-none dark:text-zinc-100 dark:placeholder:text-zinc-500"
              autoFocus
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                className="shrink-0 rounded-md px-2 py-1 text-xs text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
              >
                Clear
              </button>
            )}
            <kbd className={`${kbdClass} hidden shrink-0 select-none sm:inline-flex`}>Esc</kbd>
          </div>

          {/* Scope filter */}
          <div className="no-scrollbar flex items-center gap-1 overflow-x-auto border-b border-zinc-100 px-3 py-2 dark:border-zinc-800">
            {scopes.map((s) => {
              const active = activeScope === s.id;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setActiveScope(s.id)}
                  aria-pressed={active}
                  className={`flex h-7 shrink-0 items-center gap-1.5 rounded-full px-3 text-xs font-medium transition-colors ${
                    active
                      ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-500/10 dark:text-emerald-300'
                      : 'text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100'
                  }`}
                >
                  {s.label}
                  {s.count !== undefined && s.count > 0 && (
                    <span className="tabular-nums text-zinc-400 dark:text-zinc-500">{s.count}</span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Results */}
          <Command.List className="max-h-[380px] select-none overflow-y-auto px-2 pb-2">
            <Command.Empty className="flex flex-col items-center px-6 py-10 text-center">
              <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-zinc-100 text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400">
                <Search className="h-5 w-5" aria-hidden />
              </div>
              <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
                No results for &ldquo;{search}&rdquo;
              </p>
              <p className="mt-1 max-w-xs text-sm text-zinc-500 dark:text-zinc-400">
                Try a name, transaction title, account or bill.
              </p>
            </Command.Empty>

            {/* Actions */}
            {(activeScope === 'all' || activeScope === 'actions') && (
              <Command.Group heading="Actions" className={groupClass}>
                {onOpenAddTransaction && (
                  <Command.Item
                    onSelect={() => {
                      onClose();
                      onOpenAddTransaction();
                    }}
                    className={itemClass}
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <Plus className={iconClass} />
                      <span className="truncate">Add transaction</span>
                    </div>
                    <span className={metaClass}>Income or expense</span>
                  </Command.Item>
                )}

                <Command.Item onSelect={() => handleNavigate('/ledger')} className={itemClass}>
                  <div className="flex min-w-0 items-center gap-3">
                    <Handshake className={iconClass} />
                    <span className="truncate">Record lend or borrow</span>
                  </div>
                  <span className={metaClass}>Lend &amp; borrow</span>
                </Command.Item>

                {onOpenAddAccount && (
                  <Command.Item
                    onSelect={() => {
                      onClose();
                      onOpenAddAccount();
                    }}
                    className={itemClass}
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <Wallet className={iconClass} />
                      <span className="truncate">Add account or wallet</span>
                    </div>
                    <span className={metaClass}>Accounts</span>
                  </Command.Item>
                )}

                <Command.Item
                  onSelect={() => {
                    toggleAmountHidden();
                    onClose();
                  }}
                  className={itemClass}
                >
                  <div className="flex min-w-0 items-center gap-3">
                    {isAmountHidden ? <Eye className={iconClass} /> : <EyeOff className={iconClass} />}
                    <span className="truncate">{isAmountHidden ? 'Show amounts' : 'Hide amounts'}</span>
                  </div>
                  <span className={metaClass}>Privacy</span>
                </Command.Item>

                <Command.Item
                  onSelect={() => {
                    toggleTheme();
                    onClose();
                  }}
                  className={itemClass}
                >
                  <div className="flex min-w-0 items-center gap-3">
                    {isDark ? <Sun className={iconClass} /> : <Moon className={iconClass} />}
                    <span className="truncate">Switch to {isDark ? 'light' : 'dark'} mode</span>
                  </div>
                  <span className={metaClass}>Theme</span>
                </Command.Item>
              </Command.Group>
            )}

            {/* Pages */}
            {(activeScope === 'all' || activeScope === 'pages') && (
              <Command.Group heading="Pages" className={groupClass}>
                {pages.map((p) => {
                  const Icon = p.icon;
                  return (
                    <Command.Item
                      key={p.path}
                      value={`${p.label} ${p.desc}`}
                      onSelect={() => handleNavigate(p.path)}
                      className={itemClass}
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <Icon className={iconClass} />
                        <div className="min-w-0">
                          <p className="truncate">{p.label}</p>
                          <p className={metaClass}>{p.desc}</p>
                        </div>
                      </div>
                      <ArrowRight className="h-4 w-4 shrink-0 text-zinc-300 dark:text-zinc-600" />
                    </Command.Item>
                  );
                })}
              </Command.Group>
            )}

            {/* Lend & borrow */}
            {(activeScope === 'all' || activeScope === 'loans') && loans && loans.length > 0 && (
              <Command.Group heading="Lend & borrow" className={groupClass}>
                {loans.map((loan) => (
                  <Command.Item
                    key={loan.id}
                    value={`${loan.person_name} ${loan.direction} ${loan.description || ''} ${loan.amount}`}
                    onSelect={() => handleNavigate('/ledger')}
                    className={itemClass}
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      {loan.is_settled ? (
                        <CheckCircle2 className={iconClass} />
                      ) : loan.direction === 'lent' ? (
                        <ArrowUpRight className={iconClass} />
                      ) : (
                        <ArrowDownLeft className={iconClass} />
                      )}
                      <div className="min-w-0">
                        <p className="truncate text-zinc-900 dark:text-zinc-100">{loan.person_name}</p>
                        <p className={metaClass}>
                          {loan.direction === 'lent' ? 'Lent' : 'Borrowed'} · {loan.description || 'Personal loan'} ·{' '}
                          {loan.due_date ? `Due ${formatAppDate(loan.due_date, dateSystem)}` : 'No due date'}
                        </p>
                      </div>
                    </div>
                    <div className="ml-2 shrink-0 text-right">
                      <p
                        className={`text-sm font-medium tabular-nums ${
                          loan.is_settled
                            ? 'text-zinc-400 line-through'
                            : loan.direction === 'lent'
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-rose-600 dark:text-rose-400'
                        }`}
                      >
                        {maskCurrency(loan.balance, isAmountHidden)}
                      </p>
                      {loan.is_settled && <span className="text-xs text-zinc-500">Settled</span>}
                    </div>
                  </Command.Item>
                ))}
              </Command.Group>
            )}

            {/* Bills */}
            {(activeScope === 'all' || activeScope === 'bills') && bills && bills.length > 0 && (
              <Command.Group heading="Bills" className={groupClass}>
                {bills.map((bill) => (
                  <Command.Item
                    key={bill.id}
                    value={`${bill.name} ${bill.type} ${bill.customerName || ''}`}
                    onSelect={() => handleNavigate('/bills')}
                    className={itemClass}
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <Zap className={iconClass} />
                      <div className="min-w-0">
                        <p className="truncate text-zinc-900 dark:text-zinc-100">{bill.name}</p>
                        <p className={metaClass}>{bill.customerName || bill.provider || 'Utility'}</p>
                      </div>
                    </div>
                    <Badge variant={bill.status === 'paid' ? 'primary' : 'warning'}>
                      {bill.status === 'paid' ? 'Paid' : 'Due'}
                    </Badge>
                  </Command.Item>
                ))}
              </Command.Group>
            )}

            {/* Accounts */}
            {(activeScope === 'all' || activeScope === 'accounts') && accounts && accounts.length > 0 && (
              <Command.Group heading="Accounts" className={groupClass}>
                {accounts.map((acc) => (
                  <Command.Item
                    key={acc.id}
                    value={`${acc.name} ${acc.account_number || ''} ${acc.type}`}
                    onSelect={() => handleNavigate('/accounts')}
                    className={itemClass}
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <Building2 className={iconClass} />
                      <div className="min-w-0">
                        <p className="truncate text-zinc-900 dark:text-zinc-100">{acc.name}</p>
                        {acc.account_number && (
                          <p className={`${metaClass} font-code`}>{acc.account_number}</p>
                        )}
                      </div>
                    </div>
                    <span className="ml-2 shrink-0 text-sm font-medium tabular-nums text-zinc-900 dark:text-zinc-100">
                      {maskCurrency(acc.balance, isAmountHidden)}
                    </span>
                  </Command.Item>
                ))}
              </Command.Group>
            )}

            {/* Transactions */}
            {(activeScope === 'all' || activeScope === 'transactions') && transactions && transactions.length > 0 && (
              <Command.Group heading="Recent transactions" className={groupClass}>
                {transactions.slice(0, 15).map((tx) => (
                  <Command.Item
                    key={tx.id}
                    value={`${tx.title} ${tx.vendor_name || ''} ${tx.note || ''} ${tx.amount}`}
                    onSelect={() => handleNavigate('/transactions')}
                    className={itemClass}
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      {tx.type === 'income' ? (
                        <TrendingUp className={iconClass} />
                      ) : (
                        <TrendingDown className={iconClass} />
                      )}
                      <div className="min-w-0">
                        <p className="truncate text-zinc-900 dark:text-zinc-100">
                          {tx.title || tx.vendor_name || 'Transaction'}
                        </p>
                        <p className={metaClass}>
                          {tx.category_name || tx.service_category || 'General'} · {formatAppDate(tx.date, dateSystem)}
                        </p>
                      </div>
                    </div>
                    <span
                      className={`ml-2 shrink-0 text-sm font-medium tabular-nums ${
                        tx.type === 'income'
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      {tx.type === 'income' ? '+' : '−'}
                      {maskCurrency(tx.amount, isAmountHidden)}
                    </span>
                  </Command.Item>
                ))}
              </Command.Group>
            )}
          </Command.List>

          {/* Footer hints */}
          <div className="hidden items-center gap-4 border-t border-zinc-100 px-4 py-2 text-xs text-zinc-500 sm:flex dark:border-zinc-800 dark:text-zinc-400">
            <span className="flex items-center gap-1.5">
              <kbd className={kbdClass}>↑</kbd>
              <kbd className={kbdClass}>↓</kbd>
              Navigate
            </span>
            <span className="flex items-center gap-1.5">
              <kbd className={kbdClass}>↵</kbd>
              Select
            </span>
            <span className="flex items-center gap-1.5">
              <kbd className={kbdClass}>Esc</kbd>
              Close
            </span>
          </div>
        </Command>
      </DialogContent>
    </Dialog>
  );
}
