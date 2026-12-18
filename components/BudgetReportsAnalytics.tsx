'use client';

import React, { useMemo } from 'react';
import { useBudget } from '@/lib/context/BudgetContext';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  PieChart as RePieChart,
  Pie,
  Cell,
  CartesianGrid
} from 'recharts';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { maskCurrency } from '@/lib/utils';

const COLORS = [
  '#059669', '#2563eb', '#e11d48', '#0891b2', '#d97706',
  '#7c3aed', '#4f46e5', '#ca8a04', '#db2777', '#0d9488'
];

export function CashFlowAndExpenseCharts() {
  const { monthlyTrends, categoryExpenses, isAmountHidden, selectedMonthLabel } = useBudget();

  const trendData = monthlyTrends;

  // Only categories that have actual spend in the selected month
  const pieData = useMemo(() => {
    return categoryExpenses
      .filter(cat => cat.amount > 0)
      .sort((a, b) => b.amount - a.amount)
      .map((cat, idx) => ({
        name: cat.categoryName,
        value: cat.amount,
        color: cat.color || COLORS[idx % COLORS.length]
      }));
  }, [categoryExpenses]);

  const totalExpense = useMemo(() => {
    return pieData.reduce((sum, item) => sum + item.value, 0);
  }, [pieData]);

  // Analytics figures
  const totalInflow = trendData.reduce((sum, m) => sum + (m.income || 0), 0);
  const totalOutflow = trendData.reduce((sum, m) => sum + (m.expense || 0), 0);
  const avgMonthlyInflow = trendData.length > 0 ? Math.round(totalInflow / trendData.length) : 0;
  const avgMonthlyExpense = trendData.length > 0 ? Math.round(totalOutflow / trendData.length) : 0;
  const netSavingsRate = totalInflow > 0 ? Math.round(((totalInflow - totalOutflow) / totalInflow) * 100) : 0;
  const hasCashFlowData = totalInflow > 0 || totalOutflow > 0;

  const CustomAreaTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      return (
        <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-3 shadow-md text-xs min-w-[150px]">
          <p className="font-medium text-zinc-900 dark:text-white mb-2">{label}</p>
          <div className="space-y-2">
            {payload.map((entry: any, index: number) => (
              <div key={index} className="flex items-center justify-between gap-3">
                <span className="flex items-center gap-1.5 text-zinc-600 dark:text-zinc-400">
                  <span className="h-2 w-2 rounded-full shrink-0" style={{ backgroundColor: entry.stroke || entry.color }} />
                  {entry.name}
                </span>
                <span className="font-medium tabular-nums text-zinc-900 dark:text-white">
                  {maskCurrency(entry.value, isAmountHidden)}
                </span>
              </div>
            ))}
          </div>
        </div>
      );
    }
    return null;
  };

  const CustomPieTooltip = ({ active, payload }: any) => {
    if (active && payload && payload.length) {
      const data = payload[0];
      const percent = totalExpense > 0 ? Math.round((data.value / totalExpense) * 100) : 0;
      return (
        <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-2.5 shadow-md text-xs">
          <div className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-full shrink-0" style={{ backgroundColor: data.payload.color }} />
            <span className="text-zinc-700 dark:text-zinc-300">{data.name}</span>
            <span className="font-medium tabular-nums text-zinc-900 dark:text-white">
              {maskCurrency(data.value, isAmountHidden)}
            </span>
            <span className="text-zinc-500 tabular-nums">{percent}%</span>
          </div>
        </div>
      );
    }
    return null;
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
      {/* Monthly Inflow vs Expense Area Trend Chart (7 cols) */}
      <Card className="lg:col-span-7 flex flex-col justify-between">
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between">
            <CardTitle>Monthly cash flow</CardTitle>
            <Badge variant="secondary">Last 6 months</Badge>
          </div>
          <CardDescription>
            Money in and out each month
          </CardDescription>
        </CardHeader>

        <CardContent className="pt-4 flex flex-col justify-between flex-1">
          <div className="h-[270px] w-full flex items-center justify-center">
            {!hasCashFlowData ? (
              <div className="flex flex-col items-center justify-center text-center text-zinc-400 dark:text-zinc-500">
                <p className="text-sm font-medium text-zinc-700 dark:text-zinc-300">No data yet</p>
                <p className="text-[13px] text-zinc-500 dark:text-zinc-400 mt-1">No income or spending recorded in the last 6 months</p>
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={trendData} margin={{ top: 10, right: 15, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(128,128,128,0.12)" />
                  <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#71717a' }} stroke="#71717a" tickLine={false} />
                  <YAxis width={56} tick={{ fontSize: 12, fill: '#71717a' }} stroke="#71717a" tickFormatter={(val) => `Rs.${val >= 1000 ? `${(val / 1000).toFixed(0)}k` : val}`} tickLine={false} />
                  <Tooltip content={<CustomAreaTooltip />} />
                  <Area
                    type="monotone"
                    dataKey="income"
                    name="Income"
                    stroke="#059669"
                    strokeWidth={2}
                    fillOpacity={0.08}
                    fill="#059669"
                  />
                  <Area
                    type="monotone"
                    dataKey="expense"
                    name="Spending"
                    stroke="#e11d48"
                    strokeWidth={2}
                    fillOpacity={0.08}
                    fill="#e11d48"
                  />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>

          <div className="grid grid-cols-3 gap-2 pt-3 mt-3 border-t border-zinc-100 dark:border-zinc-800 text-xs">
            <div>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">Avg. income</p>
              <p className="text-sm font-semibold tabular-nums text-emerald-600 dark:text-emerald-400 mt-0.5">
                {maskCurrency(avgMonthlyInflow, isAmountHidden)}
              </p>
            </div>
            <div>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">Avg. spending</p>
              <p className="text-sm font-semibold tabular-nums text-rose-600 dark:text-rose-400 mt-0.5">
                {maskCurrency(avgMonthlyExpense, isAmountHidden)}
              </p>
            </div>
            <div>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">Savings rate</p>
              <p className={`text-sm font-semibold tabular-nums mt-0.5 ${netSavingsRate >= 0 ? 'text-zinc-900 dark:text-white' : 'text-rose-600 dark:text-rose-400'}`}>
                {netSavingsRate}%
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Big Expense Breakdown Donut (5 cols) */}
      <Card className="lg:col-span-5 flex flex-col justify-between">
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between">
            <CardTitle>Spending by category</CardTitle>
            <Badge variant="secondary">{selectedMonthLabel}</Badge>
          </div>
          <CardDescription>
            Where your money went this month
          </CardDescription>
        </CardHeader>

        <CardContent className="pt-2 flex flex-col justify-center flex-1 min-h-[270px]">
          {pieData.length === 0 || totalExpense === 0 ? (
            <div className="flex flex-col items-center justify-center text-center py-10 text-zinc-400 dark:text-zinc-500">
              <p className="text-sm font-medium text-zinc-700 dark:text-zinc-300">No data yet</p>
              <p className="text-[13px] text-zinc-500 dark:text-zinc-400 mt-1">No expense recorded for {selectedMonthLabel}</p>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-4 w-full">
              {/* Big Donut Chart */}
              <div className="h-[220px] w-full shrink-0 flex items-center justify-center relative">
                <ResponsiveContainer width="100%" height="100%">
                  <RePieChart>
                    <Pie
                      data={pieData}
                      cx="50%"
                      cy="50%"
                      innerRadius={62}
                      outerRadius={98}
                      paddingAngle={3}
                      dataKey="value"
                    >
                      {pieData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} stroke="none" />
                      ))}
                    </Pie>
                    <Tooltip content={<CustomPieTooltip />} />
                  </RePieChart>
                </ResponsiveContainer>
                <div className="absolute flex flex-col items-center justify-center pointer-events-none text-center">
                  <span className="text-xs text-zinc-500 dark:text-zinc-400">Total spent</span>
                  <span className="text-sm font-semibold tabular-nums text-zinc-900 dark:text-white">
                    {maskCurrency(totalExpense, isAmountHidden)}
                  </span>
                </div>
              </div>

              {/* Category Legend List (No icons, clean dots only) */}
              <div className="w-full space-y-0.5">
                {pieData.map((item, idx) => {
                  const percentage = totalExpense > 0 ? Math.round((item.value / totalExpense) * 100) : 0;
                  return (
                    <div key={idx} className="flex items-center justify-between text-sm py-1.5 px-2 rounded-lg hover:bg-zinc-50 dark:hover:bg-zinc-800/50 transition-colors">
                      <div className="flex items-center gap-2 min-w-0 pr-2">
                        <span className="h-2 w-2 rounded-full shrink-0" style={{ backgroundColor: item.color }} />
                        <span className="text-zinc-700 dark:text-zinc-300 truncate">{item.name}</span>
                        <span className="text-xs text-zinc-400 tabular-nums shrink-0">{percentage}%</span>
                      </div>
                      <span className="font-medium tabular-nums shrink-0 text-zinc-900 dark:text-zinc-100">
                        {maskCurrency(item.value, isAmountHidden)}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

export function BudgetVsActualChart() {
  const { categoryExpenses, isAmountHidden } = useBudget();

  const budgetVsActualData = useMemo(() => {
    return categoryExpenses
      .filter(cat => typeof cat.budgetLimit === 'number' && cat.budgetLimit > 0)
      .map(cat => ({
        name: cat.categoryName.length > 9 ? `${cat.categoryName.slice(0, 8)}..` : cat.categoryName,
        fullName: cat.categoryName,
        spent: cat.amount,
        budget: cat.budgetLimit || 0,
        percentage: Math.round((cat.amount / (cat.budgetLimit || 1)) * 100)
      }))
      .sort((a, b) => b.percentage - a.percentage)
      .slice(0, 8);
  }, [categoryExpenses]);

  const CustomBudgetTooltip = ({ active, payload }: any) => {
    if (active && payload && payload.length) {
      const data = payload[0].payload;
      return (
        <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-3 shadow-md text-xs min-w-[140px]">
          <p className="font-medium text-zinc-900 dark:text-white mb-2">
            {data.fullName}
          </p>
          <div className="space-y-1.5 text-xs tabular-nums">
            <div className="flex items-center justify-between gap-3">
              <span className="text-zinc-500">Spent</span>
              <span className="font-medium text-rose-600 dark:text-rose-400">
                {maskCurrency(data.spent, isAmountHidden)}
              </span>
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="text-zinc-500">Limit</span>
              <span className="font-medium text-zinc-900 dark:text-zinc-100">
                {data.budget > 0 ? maskCurrency(data.budget, isAmountHidden) : 'No limit'}
              </span>
            </div>
          </div>
        </div>
      );
    }
    return null;
  };

  return (
    <Card className="w-full h-full flex flex-col justify-between">
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <CardTitle>Budget vs spent</CardTitle>
          <Badge variant="secondary">With limits</Badge>
        </div>
        <CardDescription>
          Monthly limit compared with what you spent
        </CardDescription>
      </CardHeader>

      <CardContent className="pt-4 flex flex-col justify-between flex-1">
        <div className="h-[210px] w-full flex items-center justify-center">
          {budgetVsActualData.length === 0 ? (
            <div className="flex flex-col items-center justify-center text-center text-zinc-400 dark:text-zinc-500">
              <p className="text-sm font-medium text-zinc-700 dark:text-zinc-300">No data yet</p>
              <p className="text-[13px] text-zinc-500 dark:text-zinc-400 mt-1">Set a limit on a category to compare it here</p>
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={budgetVsActualData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(128,128,128,0.12)" />
                <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#71717a' }} stroke="#71717a" tickLine={false} />
                <YAxis width={56} tick={{ fontSize: 12, fill: '#71717a' }} stroke="#71717a" tickFormatter={(v) => `Rs.${v >= 1000 ? `${(v / 1000).toFixed(0)}k` : v}`} tickLine={false} />
                <Tooltip content={<CustomBudgetTooltip />} cursor={{ fill: 'rgba(128, 128, 128, 0.06)' }} />
                <Bar dataKey="spent" name="Spent" fill="#e11d48" radius={[3, 3, 0, 0]} barSize={14} />
                <Bar dataKey="budget" name="Limit" fill="#a1a1aa" radius={[3, 3, 0, 0]} barSize={14} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>

        <div className="flex items-center justify-center gap-6 pt-3 mt-2 border-t border-zinc-100 dark:border-zinc-800 text-xs text-zinc-500">
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-rose-600" />
            <span>Spent</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-zinc-400" />
            <span>Limit</span>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

export function BudgetReportsAnalytics() {
  return (
    <div className="space-y-6">
      <CashFlowAndExpenseCharts />
      <BudgetVsActualChart />
    </div>
  );
}
