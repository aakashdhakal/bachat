'use client';

import React, { useState } from 'react';
import { useBudget } from '@/lib/context/BudgetContext';
import { Card } from '@/components/ui/card';
import { SectionHeader } from '@/components/ui/section-header';
import { EmptyState } from '@/components/ui/empty-state';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { formatNepalCurrency, maskCurrency } from '@/lib/utils';
import { Edit2, Check, X, PiggyBank } from 'lucide-react';
import { toast } from '@/components/ui/toast';
import { CategoryIcon } from '@/components/CategoryIcon';

export function BudgetPlanner() {
  const { categoryExpenses, updateBudgetLimit, isLoading, isAmountHidden } = useBudget();
  const [editingCatId, setEditingCatId] = useState<string | null>(null);
  const [tempLimit, setTempLimit] = useState<string>('');
  const [showIdle, setShowIdle] = useState(false);

  const sortedCategories = React.useMemo(() => {
    return [...categoryExpenses].sort((a, b) => {
      const hasLimitA = typeof a.budgetLimit === 'number' && a.budgetLimit > 0;
      const hasLimitB = typeof b.budgetLimit === 'number' && b.budgetLimit > 0;

      // 1. Categories with budget limit set appear at the top
      if (hasLimitA && !hasLimitB) return -1;
      if (!hasLimitA && hasLimitB) return 1;

      // 2. Among budgeted categories, sort by highest utilization percentage descending
      if (hasLimitA && hasLimitB) {
        const utilA = a.amount / (a.budgetLimit || 1);
        const utilB = b.amount / (b.budgetLimit || 1);
        if (Math.abs(utilB - utilA) > 0.001) {
          return utilB - utilA;
        }
        return (b.budgetLimit || 0) - (a.budgetLimit || 0);
      }

      // 3. Among unbudgeted categories, sort by spending amount descending
      return b.amount - a.amount;
    });
  }, [categoryExpenses]);

  // Categories with no limit and no spending this month add noise; tuck them behind a toggle.
  const isIdle = (cat: (typeof categoryExpenses)[number]) =>
    !(typeof cat.budgetLimit === 'number' && cat.budgetLimit > 0) && cat.amount === 0;
  const idleCount = sortedCategories.filter(isIdle).length;
  const visibleCategories = showIdle
    ? sortedCategories
    : sortedCategories.filter((cat) => !isIdle(cat) || cat.categoryId === editingCatId);

  const handleSaveLimit = async (catId: string, catName: string) => {
    const val = parseFloat(tempLimit);
    if (!isNaN(val) && val >= 0) {
      try {
        await updateBudgetLimit(catId, val);
        toast.add({
          title: 'Budget updated',
          description: `${catName} limit set to ${formatNepalCurrency(val)}.`,
          type: 'success'
        });
      } catch (err: any) {
        toast.add({
          title: 'Update failed',
          description: err.message || 'Could not update budget limit.',
          type: 'error'
        });
      }
    }
    setEditingCatId(null);
  };

  return (
    <Card className="p-0 gap-0 overflow-hidden">
      <div className="px-5 pt-5 pb-4">
        <SectionHeader
          title="Monthly budgets"
          description="Spending limits by category. Click the pencil to set or change a limit."
        />
      </div>

      {isLoading ? (
        <ul className="divide-y divide-zinc-100 dark:divide-zinc-800 border-t border-zinc-100 dark:border-zinc-800">
          {[...Array(4)].map((_, i) => (
            <li key={i} className="px-5 py-4 animate-pulse">
              <div className="flex items-center gap-3">
                <div className="h-8 w-8 rounded-lg bg-zinc-100 dark:bg-zinc-800" />
                <div className="flex-1 space-y-2">
                  <div className="h-3.5 w-1/3 rounded bg-zinc-100 dark:bg-zinc-800" />
                  <div className="h-1.5 w-full rounded-full bg-zinc-100 dark:bg-zinc-800" />
                </div>
              </div>
            </li>
          ))}
        </ul>
      ) : sortedCategories.length === 0 ? (
        <div className="border-t border-zinc-100 dark:border-zinc-800">
          <EmptyState
            icon={PiggyBank}
            title="No expense categories yet"
            description="Expense categories appear here once you add them. Then you can give each one a monthly limit."
          />
        </div>
      ) : (
        <ul className="divide-y divide-zinc-100 dark:divide-zinc-800 border-t border-zinc-100 dark:border-zinc-800">
          {visibleCategories.map((cat) => {
            const hasLimit = cat.budgetLimit !== undefined && cat.budgetLimit > 0;
            const limit = hasLimit ? cat.budgetLimit! : 0;
            const spent = cat.amount;
            const percentage = hasLimit ? Math.min(100, Math.round((spent / limit) * 100)) : 0;
            const isOver = hasLimit && spent > limit;
            const isNear = hasLimit && percentage >= 80 && !isOver;
            const remaining = limit - spent;
            const isEditing = editingCatId === cat.categoryId;

            return (
              <li key={cat.categoryId} className="px-5 py-4 hover:bg-zinc-50 dark:hover:bg-zinc-800/50 transition-colors">
                <div className="flex items-start gap-3">
                  <div className="mt-0.5 h-8 w-8 shrink-0 rounded-lg flex items-center justify-center bg-zinc-100 dark:bg-zinc-800">
                    <CategoryIcon name={cat.icon} color={cat.color} className="h-4 w-4" />
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-2">
                        <span className="truncate text-sm font-medium text-zinc-900 dark:text-zinc-100">{cat.categoryName}</span>
                        {isOver ? (
                          <Badge variant="destructive">Over limit</Badge>
                        ) : isNear ? (
                          <Badge variant="warning">Near limit</Badge>
                        ) : hasLimit ? (
                          <Badge variant="primary">On track</Badge>
                        ) : null}
                      </div>

                      {!isEditing && (
                        <div className="flex shrink-0 items-center gap-1">
                          <span className="text-sm tabular-nums text-right">
                            <span className="font-medium text-zinc-900 dark:text-zinc-100">{maskCurrency(spent, isAmountHidden)}</span>
                            {hasLimit && (
                              <span className="text-zinc-500 dark:text-zinc-400"> of {maskCurrency(limit, isAmountHidden)}</span>
                            )}
                          </span>
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            onClick={() => {
                              setEditingCatId(cat.categoryId);
                              setTempLimit(hasLimit ? limit.toString() : '');
                            }}
                            className="text-zinc-400"
                            title={hasLimit ? 'Edit limit' : 'Set limit'}
                            aria-label={hasLimit ? `Edit limit for ${cat.categoryName}` : `Set limit for ${cat.categoryName}`}
                          >
                            <Edit2 />
                          </Button>
                        </div>
                      )}
                    </div>

                    {isEditing && (
                      <div className="mt-3 flex items-center gap-2">
                        <div className="relative w-40">
                          <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-zinc-400">Rs</span>
                          <Input
                            type="number"
                            value={tempLimit}
                            onChange={(e) => setTempLimit(e.target.value)}
                            placeholder="0"
                            className="h-9 pl-9 text-right tabular-nums"
                            aria-label={`Monthly limit for ${cat.categoryName}`}
                            autoFocus
                          />
                        </div>
                        <Button
                          size="sm"
                          variant="primary"
                          onClick={() => handleSaveLimit(cat.categoryId, cat.categoryName)}
                        >
                          <Check /> Save
                        </Button>
                        <Button
                          size="icon-sm"
                          variant="ghost"
                          onClick={() => setEditingCatId(null)}
                          aria-label="Cancel"
                        >
                          <X />
                        </Button>
                      </div>
                    )}

                    {hasLimit ? (
                      <div className="mt-2 space-y-1.5">
                        <div
                          className="h-1.5 rounded-full bg-zinc-100 dark:bg-zinc-800 overflow-hidden"
                          role="progressbar"
                          aria-label={`${cat.categoryName} budget used`}
                          aria-valuemin={0}
                          aria-valuemax={100}
                          aria-valuenow={percentage}
                        >
                          <div
                            className={`h-full rounded-full transition-[width] ${isOver
                              ? 'bg-rose-500'
                              : isNear
                                ? 'bg-amber-500'
                                : 'bg-emerald-600 dark:bg-emerald-500'
                              }`}
                            style={{ width: `${percentage}%` }}
                          />
                        </div>
                        <div className="flex items-center justify-between text-xs tabular-nums">
                          <span className="text-zinc-500 dark:text-zinc-400">{percentage}% used</span>
                          <span
                            className={isOver
                              ? 'font-medium text-rose-600 dark:text-rose-400'
                              : isNear
                                ? 'font-medium text-amber-600 dark:text-amber-400'
                                : 'text-zinc-500 dark:text-zinc-400'}
                          >
                            {isOver
                              ? `${maskCurrency(Math.abs(remaining), isAmountHidden)} over`
                              : `${maskCurrency(remaining, isAmountHidden)} left`}
                          </span>
                        </div>
                      </div>
                    ) : (
                      !isEditing && <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">No limit set</p>
                    )}
                  </div>
                </div>
              </li>
            );
          })}
          {idleCount > 0 && (
            <li className="px-5 py-3">
              <button
                type="button"
                onClick={() => setShowIdle((v) => !v)}
                className="text-sm font-medium text-emerald-700 hover:text-emerald-800 dark:text-emerald-400 dark:hover:text-emerald-300"
              >
                {showIdle
                  ? 'Hide categories without a limit'
                  : `Show ${idleCount} more ${idleCount === 1 ? 'category' : 'categories'} without a limit`}
              </button>
            </li>
          )}
        </ul>
      )}
    </Card>
  );
}
