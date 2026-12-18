'use client';

import React, { useMemo } from 'react';
import { ArrowDownRight, ArrowUpRight, Minus, RefreshCw, Wallet } from 'lucide-react';
import { useBudget } from '@/lib/context/BudgetContext';
import { cn, formatTimeAgo, maskCurrency } from '@/lib/utils';
import { Card } from '@/components/ui/card';
import { Sparkline } from '@/components/ui/sparkline';

const INCOME_COLOR = '#059669';
const EXPENSE_COLOR = '#e11d48';
const SAVINGS_COLOR = '#059669';

type Polarity = 'higher-is-better' | 'lower-is-better';

/**
 * Change vs the previous month. Coloured by whether the change is good for this
 * metric (spending up = bad), and always shown with an arrow and sign so it does
 * not rely on colour alone.
 */
function Delta({ current, previous, polarity, previousLabel }: {
  current: number;
  previous: number;
  polarity: Polarity;
  previousLabel: string;
}) {
  if (!previous) {
    return <span className="text-xs text-zinc-500 dark:text-zinc-400">No data for {previousLabel}</span>;
  }
  const pct = Math.round(((current - previous) / Math.abs(previous)) * 100);
  if (pct === 0) {
    return (
      <span className="inline-flex items-center gap-0.5 text-xs text-zinc-500">
        <Minus className="w-3.5 h-3.5" aria-hidden /> Same as {previousLabel}
      </span>
    );
  }
  const up = pct > 0;
  const good = polarity === 'higher-is-better' ? up : !up;
  const Icon = up ? ArrowUpRight : ArrowDownRight;
  return (
    <span className="inline-flex items-center gap-1 text-xs">
      <span
        className={cn(
          'inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 font-medium tabular-nums',
          good
            ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-400'
            : 'bg-rose-50 text-rose-700 dark:bg-rose-500/10 dark:text-rose-400',
        )}>
        <Icon className="w-3.5 h-3.5" aria-hidden />
        {up ? '+' : '−'}{Math.abs(pct)}%
      </span>
      <span className="text-zinc-500 dark:text-zinc-400">vs {previousLabel}</span>
    </span>
  );
}

function Amount({ value, hidden, loading, className }: { value: number; hidden: boolean; loading: boolean; className?: string }) {
  if (loading) return <div className="h-8 w-36 bg-zinc-100 dark:bg-zinc-800 rounded animate-pulse my-0.5" />;
  return (
    <div className={cn('text-2xl font-semibold tabular-nums text-zinc-900 dark:text-zinc-100', className)}>
      {maskCurrency(value, hidden)}
    </div>
  );
}

function KpiCard({ label, hint, children, footer, className }: {
  label: string;
  hint?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  className?: string;
}) {
  return (
    <Card size="sm" className={cn('justify-between min-h-[150px] gap-2', className)}>
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">{label}</span>
        {hint && <span className="text-xs text-zinc-500 dark:text-zinc-400 truncate">{hint}</span>}
      </div>
      <div>{children}</div>
      {footer && <div className="pt-2 border-t border-zinc-100 dark:border-zinc-800">{footer}</div>}
    </Card>
  );
}

export function FinancialSummaryCard() {
  const { summary, accounts, monthlyTrends, isAmountHidden, isLoading, selectedMonthLabel, isCurrentMonthSelected } = useBudget();

  const previousLabel = monthlyTrends.length >= 2 ? monthlyTrends[monthlyTrends.length - 2].month : 'last month';
  const periodLabel = isCurrentMonthSelected ? 'This month' : selectedMonthLabel;

  const lastSynced = useMemo(() => {
    const times = accounts
      .map((a) => (a.lastSyncedAt ? new Date(a.lastSyncedAt).getTime() : NaN))
      .filter((t) => !Number.isNaN(t));
    return times.length ? formatTimeAgo(new Date(Math.max(...times))) : null;
  }, [accounts]);

  const savingsRate = Math.max(0, Math.min(100, summary.savingsRate || 0));
  const net = summary.netSavings;

  return (
    <section aria-label="Financial summary" className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
      {/* Hero: what you have right now */}
      <KpiCard
        label="Total balance"
        hint="All accounts"
        footer={
          <div className="flex items-center justify-between text-xs text-zinc-500 dark:text-zinc-400">
            <span className="inline-flex items-center gap-1">
              <Wallet className="w-3.5 h-3.5" aria-hidden />
              {accounts.length} {accounts.length === 1 ? 'account' : 'accounts'}
            </span>
            {lastSynced && (
              <span className="inline-flex items-center gap-1" title="Most recent account sync">
                <RefreshCw className="w-3.5 h-3.5" aria-hidden /> Synced {lastSynced}
              </span>
            )}
          </div>
        }>
        <Amount
          value={summary.totalBalance}
          hidden={isAmountHidden}
          loading={isLoading}
          className={cn('text-3xl', summary.totalBalance < 0 && 'text-rose-600 dark:text-rose-400')}
        />
      </KpiCard>

      <KpiCard
        label="Income"
        hint={periodLabel}
        footer={
          <Delta
            current={summary.monthlyIncome}
            previous={summary.previousMonthIncome ?? 0}
            polarity="higher-is-better"
            previousLabel={previousLabel}
          />
        }>
        <Amount value={summary.monthlyIncome} hidden={isAmountHidden} loading={isLoading} />
        <Sparkline data={monthlyTrends.map((m) => m.income)} color={INCOME_COLOR} />
      </KpiCard>

      <KpiCard
        label="Spending"
        hint={periodLabel}
        footer={
          <Delta
            current={summary.monthlyExpenses}
            previous={summary.previousMonthExpenses ?? 0}
            polarity="lower-is-better"
            previousLabel={previousLabel}
          />
        }>
        <Amount value={summary.monthlyExpenses} hidden={isAmountHidden} loading={isLoading} />
        <Sparkline data={monthlyTrends.map((m) => m.expense)} color={EXPENSE_COLOR} />
      </KpiCard>

      <KpiCard
        label="Net savings"
        hint={periodLabel}
        footer={
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-zinc-500 dark:text-zinc-400">Savings rate</span>
              <span className="font-semibold tabular-nums text-zinc-700 dark:text-zinc-300">
                {summary.monthlyIncome > 0 ? `${savingsRate}%` : '—'}
              </span>
            </div>
            <div
              className="h-1.5 rounded-full bg-zinc-100 dark:bg-zinc-800 overflow-hidden"
              role="progressbar"
              aria-label="Savings rate"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={savingsRate}>
              <div className="h-full rounded-full transition-[width]" style={{ width: `${savingsRate}%`, backgroundColor: SAVINGS_COLOR }} />
            </div>
          </div>
        }>
        <Amount
          value={net}
          hidden={isAmountHidden}
          loading={isLoading}
          className={cn(net < 0 && 'text-rose-600 dark:text-rose-400')}
        />
        <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
          {net > 0 ? 'Surplus — income minus spending' : net < 0 ? 'Deficit — spent more than earned' : 'Income and spending are even'}
        </p>
      </KpiCard>
    </section>
  );
}
