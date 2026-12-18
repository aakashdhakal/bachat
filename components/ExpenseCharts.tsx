'use client';

import React, { useMemo } from 'react';
import { useBudget } from '@/lib/context/BudgetContext';
import {
  ResponsiveContainer,
  ComposedChart,
  Bar,
  Line,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  ReferenceLine,
} from 'recharts';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { formatCompactNepalCurrency, maskCurrency } from '@/lib/utils';

const INCOME_COLOR = '#059669';
const EXPENSE_COLOR = '#e11d48';
const NET_COLOR = '#71717a';
const FALLBACK_COLORS = ['#059669', '#2563eb', '#e11d48', '#0891b2', '#d97706', '#7c3aed'];
const OTHER_COLOR = '#a1a1aa';
const AXIS_TICK = { fontSize: 12, fill: '#71717a' };

function EmptyChart({ title, hint }: { title: string; hint: string }) {
  return (
    <div className="flex h-full flex-col items-center justify-center px-6 py-10 text-center">
      <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100">{title}</p>
      <p className="mt-1 max-w-xs text-sm text-zinc-500 dark:text-zinc-400">{hint}</p>
    </div>
  );
}

/** Income vs spending per month (grouped bars) with the net result as a line. */
export function MonthlyTrendsChart() {
  const { monthlyTrends, isAmountHidden } = useBudget();

  const data = useMemo(
    () => monthlyTrends.map((m) => ({ ...m, net: (m.income || 0) - (m.expense || 0) })),
    [monthlyTrends],
  );

  const totalIncome = data.reduce((sum, m) => sum + (m.income || 0), 0);
  const totalExpense = data.reduce((sum, m) => sum + (m.expense || 0), 0);
  const months = data.length || 1;
  const avgIncome = Math.round(totalIncome / months);
  const avgExpense = Math.round(totalExpense / months);
  const savingsRate = totalIncome > 0 ? Math.round(((totalIncome - totalExpense) / totalIncome) * 100) : null;
  const hasData = totalIncome > 0 || totalExpense > 0;

  const summaryText = hasData
    ? `Last ${data.length} months: income ${isAmountHidden ? 'hidden' : maskCurrency(totalIncome, false)}, spending ${isAmountHidden ? 'hidden' : maskCurrency(totalExpense, false)}${savingsRate !== null ? `, savings rate ${savingsRate}%` : ''}.`
    : 'No income or spending recorded in the last 6 months.';

  const TrendTooltip = ({ active, payload, label }: any) => {
    if (!active || !payload?.length) return null;
    const row = payload[0].payload;
    const lines = [
      { name: 'Income', value: row.income, color: INCOME_COLOR },
      { name: 'Spending', value: row.expense, color: EXPENSE_COLOR },
    ];
    return (
      <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-3 shadow-lg text-xs min-w-[170px]">
        <p className="font-semibold text-zinc-900 dark:text-zinc-100 mb-2 pb-1 border-b border-zinc-100 dark:border-zinc-800">{label}</p>
        <div className="space-y-1.5">
          {lines.map((l) => (
            <div key={l.name} className="flex items-center justify-between gap-3">
              <span className="flex items-center gap-1.5 text-zinc-600 dark:text-zinc-400">
                <span className="h-2 w-2 rounded-sm shrink-0" style={{ backgroundColor: l.color }} />
                {l.name}
              </span>
              <span className="font-semibold tabular-nums text-zinc-900 dark:text-zinc-100">{maskCurrency(l.value, isAmountHidden)}</span>
            </div>
          ))}
          <div className="flex items-center justify-between gap-3 pt-1.5 border-t border-zinc-100 dark:border-zinc-800">
            <span className="text-zinc-600 dark:text-zinc-400">Net</span>
            <span className={`font-semibold tabular-nums ${row.net < 0 ? 'text-rose-600 dark:text-rose-400' : 'text-zinc-900 dark:text-zinc-100'}`}>
              {maskCurrency(row.net, isAmountHidden)}
            </span>
          </div>
        </div>
      </div>
    );
  };

  return (
    <Card className="w-full h-full flex flex-col justify-between">
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <CardTitle>Cash flow</CardTitle>
          <Badge variant="secondary">Last 6 months</Badge>
        </div>
        <CardDescription>Money in vs money out each month, and what was left over</CardDescription>
      </CardHeader>

      <CardContent className="pt-2 flex flex-col justify-between flex-1">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-zinc-500 dark:text-zinc-400 mb-2" aria-hidden>
          <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-sm" style={{ backgroundColor: INCOME_COLOR }} />Income</span>
          <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-sm" style={{ backgroundColor: EXPENSE_COLOR }} />Spending</span>
          <span className="inline-flex items-center gap-1.5"><span className="h-0.5 w-3 rounded" style={{ backgroundColor: NET_COLOR }} />Net (income − spending)</span>
        </div>
        <div className="h-[240px] sm:h-[260px] w-full" role="img" aria-label={`Cash flow chart. ${summaryText}`}>
          {!hasData ? (
            <EmptyChart title="No cash flow yet" hint="Add a transaction or connect an account to see monthly trends" />
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }} barGap={2} barCategoryGap="22%">
                <CartesianGrid vertical={false} stroke="rgba(128,128,128,0.15)" />
                <XAxis dataKey="month" tick={AXIS_TICK} axisLine={false} tickLine={false} />
                <YAxis
                  tick={AXIS_TICK}
                  axisLine={false}
                  tickLine={false}
                  width={58}
                  tickFormatter={(v) => formatCompactNepalCurrency(v, isAmountHidden)}
                />
                <ReferenceLine y={0} stroke="rgba(128,128,128,0.35)" />
                <Tooltip content={<TrendTooltip />} cursor={{ fill: 'rgba(128,128,128,0.08)' }} />
                <Bar dataKey="income" name="Income" fill={INCOME_COLOR} radius={[3, 3, 0, 0]} maxBarSize={22} />
                <Bar dataKey="expense" name="Spending" fill={EXPENSE_COLOR} radius={[3, 3, 0, 0]} maxBarSize={22} />
                <Line dataKey="net" name="Net" type="monotone" stroke={NET_COLOR} strokeWidth={2} dot={{ r: 2.5 }} activeDot={{ r: 4 }} />
              </ComposedChart>
            </ResponsiveContainer>
          )}
        </div>

        <dl className="grid grid-cols-3 gap-2 pt-3 mt-3 border-t border-zinc-100 dark:border-zinc-800">
          <div>
            <dt className="text-xs text-zinc-500 dark:text-zinc-400">Avg. income</dt>
            <dd className="text-sm font-semibold tabular-nums text-zinc-900 dark:text-zinc-100 mt-0.5">{maskCurrency(avgIncome, isAmountHidden)}</dd>
          </div>
          <div>
            <dt className="text-xs text-zinc-500 dark:text-zinc-400">Avg. spending</dt>
            <dd className="text-sm font-semibold tabular-nums text-zinc-900 dark:text-zinc-100 mt-0.5">{maskCurrency(avgExpense, isAmountHidden)}</dd>
          </div>
          <div>
            <dt className="text-xs text-zinc-500 dark:text-zinc-400">Savings rate</dt>
            <dd className={`text-sm font-semibold tabular-nums mt-0.5 ${savingsRate !== null && savingsRate < 0 ? 'text-rose-600 dark:text-rose-400' : 'text-zinc-900 dark:text-zinc-100'}`}>
              {savingsRate === null ? '—' : `${savingsRate < 0 ? '−' : ''}${Math.abs(savingsRate)}%`}
            </dd>
          </div>
        </dl>
      </CardContent>
    </Card>
  );
}

/**
 * Where the money went: categories ranked by spend as horizontal bars
 * (easier to compare than donut slices), top 6 plus "Other".
 */
export function SpendingDistributionChart() {
  const { categoryExpenses, selectedMonthLabel, isAmountHidden } = useBudget();

  const { rows, total } = useMemo(() => {
    const sorted = categoryExpenses
      .filter((c) => c.amount > 0)
      .sort((a, b) => b.amount - a.amount)
      .map((c, i) => ({ name: c.categoryName, value: c.amount, color: c.color || FALLBACK_COLORS[i % FALLBACK_COLORS.length] }));
    const top = sorted.slice(0, 6);
    const rest = sorted.slice(6);
    if (rest.length) {
      top.push({ name: `Other (${rest.length})`, value: rest.reduce((s, r) => s + r.value, 0), color: OTHER_COLOR });
    }
    return { rows: top, total: sorted.reduce((s, r) => s + r.value, 0) };
  }, [categoryExpenses]);

  const max = rows.reduce((m, r) => Math.max(m, r.value), 0);

  return (
    <Card className="w-full h-full justify-between">
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <CardTitle>Where it went</CardTitle>
          <Badge variant="secondary">{selectedMonthLabel}</Badge>
        </div>
        <CardDescription>
          {total > 0 ? <>Spending by category · <span className="tabular-nums">{maskCurrency(total, isAmountHidden)}</span> total</> : 'Spending by category'}
        </CardDescription>
      </CardHeader>

      <CardContent className="pt-2 flex flex-col flex-1 min-h-[250px]">
        {rows.length === 0 ? (
          <EmptyChart title="No spending yet" hint={`Nothing spent in ${selectedMonthLabel}`} />
        ) : (
          <ul className="space-y-3" aria-label={`Spending by category for ${selectedMonthLabel}`}>
            {rows.map((row) => {
              const pct = total > 0 ? Math.round((row.value / total) * 100) : 0;
              return (
                <li key={row.name} className="space-y-1">
                  <div className="flex items-baseline justify-between gap-3 text-xs">
                    <span className="flex items-center gap-2 min-w-0">
                      <span className="h-2 w-2 rounded-sm shrink-0" style={{ backgroundColor: row.color }} aria-hidden />
                      <span className="truncate font-medium text-zinc-700 dark:text-zinc-300">{row.name}</span>
                    </span>
                    <span className="shrink-0 tabular-nums">
                      <span className="font-semibold text-zinc-900 dark:text-zinc-100">{maskCurrency(row.value, isAmountHidden)}</span>
                      <span className="ml-1.5 text-zinc-400 w-8 inline-block text-right">{pct}%</span>
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-zinc-100 dark:bg-zinc-800 overflow-hidden" aria-hidden>
                    <div className="h-full rounded-full" style={{ width: `${max > 0 ? (row.value / max) * 100 : 0}%`, backgroundColor: row.color }} />
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

export function ExpenseCharts() {
  return (
    <div className="flex flex-col gap-6">
      <MonthlyTrendsChart />
      <SpendingDistributionChart />
    </div>
  );
}
