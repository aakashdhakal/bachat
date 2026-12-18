'use client';

import React, { useState } from 'react';
import { PageLayout } from '@/components/PageLayout';
import { PageHeader } from '@/components/ui/page-header';
import { BudgetPlanner } from '@/components/BudgetPlanner';
import { SavingsGoalsTracker } from '@/components/SavingsGoalsTracker';
import { CashFlowAndExpenseCharts, BudgetVsActualChart } from '@/components/BudgetReportsAnalytics';
import { AddTransactionModal } from '@/components/AddTransactionModal';
import { AddAccountModal } from '@/components/AddAccountModal';
import { AuthModal } from '@/components/AuthModal';
import { useBudget } from '@/lib/context/BudgetContext';
import { maskCurrency } from '@/lib/utils';
import { Card } from '@/components/ui/card';

import { MonthSelector } from '@/components/MonthSelector';

export default function BudgetsPage() {
  const { categoryExpenses, savingsGoals, isAmountHidden, selectedMonthLabel } = useBudget();
  const [isAddTxOpen, setIsAddTxOpen] = useState(false);
  const [isAddAccountOpen, setIsAddAccountOpen] = useState(false);
  const [isAuthOpen, setIsAuthOpen] = useState(false);

  // Only track categories that have an active budget limit set (> 0)
  const budgetedCategories = categoryExpenses.filter(c => typeof c.budgetLimit === 'number' && c.budgetLimit > 0);
  const totalBudget = budgetedCategories.reduce((sum, c) => sum + (c.budgetLimit || 0), 0);
  const budgetedSpent = budgetedCategories.reduce((sum, c) => sum + (c.amount || 0), 0);
  const remainingBudget = totalBudget - budgetedSpent;
  const budgetUtilization = totalBudget > 0 ? Math.round((budgetedSpent / totalBudget) * 100) : 0;

  const totalSavingsTarget = savingsGoals.reduce((sum, g) => sum + (g.target_amount || 0), 0);
  const totalSavingsCurrent = savingsGoals.reduce((sum, g) => sum + (g.current_amount || 0), 0);
  const savingsPct = totalSavingsTarget > 0 ? Math.round((totalSavingsCurrent / totalSavingsTarget) * 100) : 0;

  return (
    <PageLayout
      className="space-y-6"
      onOpenAddTransaction={() => setIsAddTxOpen(true)}
      onOpenAddAccount={() => setIsAddAccountOpen(true)}
    >
      <PageHeader
        title="Budgets"
        description="Monthly spending limits, savings goals and reports"
        actions={<MonthSelector />}
      />

      {/* Overview */}
      <section aria-label="Budget overview" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card size="sm" className="gap-2">
          <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">Monthly budget</span>
          <div className="text-2xl font-semibold tracking-tight tabular-nums text-zinc-900 dark:text-white">
            {maskCurrency(totalBudget, isAmountHidden)}
          </div>
          <p className="text-[13px] text-zinc-500 dark:text-zinc-400">
            {budgetedCategories.length} {budgetedCategories.length === 1 ? 'category' : 'categories'} with a limit
          </p>
        </Card>

        <Card size="sm" className="gap-2">
          <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">Spent so far</span>
          <div className="text-2xl font-semibold tracking-tight tabular-nums text-zinc-900 dark:text-white">
            {maskCurrency(budgetedSpent, isAmountHidden)}
          </div>
          <p className={`text-[13px] tabular-nums ${budgetUtilization > 100 ? 'text-rose-600 dark:text-rose-400' : budgetUtilization >= 80 ? 'text-amber-600 dark:text-amber-400' : 'text-zinc-500 dark:text-zinc-400'}`}>
            {totalBudget > 0 ? `${budgetUtilization}% of budget used` : 'No limits set yet'}
          </p>
        </Card>

        <Card size="sm" className="gap-2">
          <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">{remainingBudget < 0 ? 'Over budget' : 'Left to spend'}</span>
          <div className={`text-2xl font-semibold tracking-tight tabular-nums ${remainingBudget < 0 ? 'text-rose-600 dark:text-rose-400' : 'text-zinc-900 dark:text-white'}`}>
            {maskCurrency(Math.abs(remainingBudget), isAmountHidden)}
          </div>
          <p className="text-[13px] text-zinc-500 dark:text-zinc-400">
            {remainingBudget < 0 ? 'Spent more than your limits' : 'Remaining across your limits'}
          </p>
        </Card>

        <Card size="sm" className="gap-2">
          <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">Saved for goals</span>
          <div className="text-2xl font-semibold tracking-tight tabular-nums text-zinc-900 dark:text-white">
            {maskCurrency(totalSavingsCurrent, isAmountHidden)}
          </div>
          <p className="text-[13px] tabular-nums text-zinc-500 dark:text-zinc-400">
            {savingsPct}% of {maskCurrency(totalSavingsTarget, isAmountHidden)} target
          </p>
        </Card>
      </section>

      {/* Category budgets */}
      <BudgetPlanner />

      {/* Savings goals + budget vs spent */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-7 flex flex-col">
          <SavingsGoalsTracker />
        </div>
        <div className="lg:col-span-5 flex flex-col">
          <BudgetVsActualChart />
        </div>
      </div>

      {/* Reports */}
      <CashFlowAndExpenseCharts />

      <AddTransactionModal isOpen={isAddTxOpen} onClose={() => setIsAddTxOpen(false)} />
      <AddAccountModal isOpen={isAddAccountOpen} onClose={() => setIsAddAccountOpen(false)} />
      <AuthModal isOpen={isAuthOpen} onClose={() => setIsAuthOpen(false)} />
    </PageLayout>
  );
}
