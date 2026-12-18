'use client';

import React, { useState } from 'react';
import { useBudget } from '@/lib/context/BudgetContext';
import { SavingsGoal } from '@/lib/types/budget';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { SectionHeader } from '@/components/ui/section-header';
import { EmptyState } from '@/components/ui/empty-state';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Plus, Loader2, Edit2, Trash2, Target } from 'lucide-react';
import { toast } from '@/components/ui/toast';
import { formatAppDate } from '@/lib/utils/nepaliDate';
import { formatNepalCurrency, maskCurrency } from '@/lib/utils';
import { AppDatePicker } from '@/components/AppDatePicker';

interface SavingsGoalsTrackerProps {
  isAddGoalOpen?: boolean;
  onAddGoalOpenChange?: (open: boolean) => void;
}

export function SavingsGoalsTracker({
  isAddGoalOpen: externalIsAddGoalOpen,
  onAddGoalOpenChange
}: SavingsGoalsTrackerProps = {}) {
  const {
    savingsGoals,
    updateSavingsGoal,
    addSavingsGoal,
    editSavingsGoal,
    deleteSavingsGoal,
    dateSystem,
    isAmountHidden
  } = useBudget();

  const [selectedGoalId, setSelectedGoalId] = useState<string | null>(null);
  const [isDepositModalOpen, setIsDepositModalOpen] = useState(false);
  const [depositAmount, setDepositAmount] = useState<string>('');
  const [internalIsAddGoalOpen, setInternalIsAddGoalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Edit Goal state
  const [editingGoal, setEditingGoal] = useState<SavingsGoal | null>(null);
  const [editGoalName, setEditGoalName] = useState('');
  const [editTargetAmount, setEditTargetAmount] = useState('');
  const [editCurrentAmount, setEditCurrentAmount] = useState('');
  const [editDeadline, setEditDeadline] = useState('');

  // Delete Confirmation state
  const [goalToDelete, setGoalToDelete] = useState<SavingsGoal | null>(null);

  // Validation error states
  const [depositErrors, setDepositErrors] = useState<Record<string, string>>({});
  const [createErrors, setCreateErrors] = useState<Record<string, string>>({});
  const [editErrors, setEditErrors] = useState<Record<string, string>>({});

  const isAddGoalOpen = externalIsAddGoalOpen !== undefined ? externalIsAddGoalOpen : internalIsAddGoalOpen;
  const setIsAddGoalOpen = (open: boolean) => {
    if (open) setCreateErrors({});
    if (onAddGoalOpenChange) {
      onAddGoalOpenChange(open);
    } else {
      setInternalIsAddGoalOpen(open);
    }
  };

  // New goal form state
  const [goalName, setGoalName] = useState('');
  const [targetAmount, setTargetAmount] = useState('');
  const [deadline, setDeadline] = useState(new Date().toISOString().split('T')[0]);

  const handleDepositSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const newErrors: Record<string, string> = {};
    if (!selectedGoalId) {
      newErrors.goalId = 'Please select a savings goal.';
    }
    const numAmt = parseFloat(depositAmount);
    if (!depositAmount || isNaN(numAmt) || numAmt <= 0) {
      newErrors.amount = 'Please enter a valid deposit amount greater than 0.';
    }

    if (Object.keys(newErrors).length > 0) {
      setDepositErrors(newErrors);
      toast.add({
        title: 'Check the form',
        description: Object.values(newErrors)[0],
        type: 'error'
      });
      return;
    }

    setIsSubmitting(true);
    try {
      if (!selectedGoalId) return;
      const goal = savingsGoals.find(g => g.id === selectedGoalId);
      await updateSavingsGoal(selectedGoalId, parseFloat(depositAmount));
      toast.add({
        title: 'Deposit added',
        description: `Added ${formatNepalCurrency(parseFloat(depositAmount))} to ${goal?.name || 'goal'}.`,
        type: 'success'
      });
      setIsDepositModalOpen(false);
      setSelectedGoalId(null);
      setDepositAmount('');
      setDepositErrors({});
    } catch (err: any) {
      toast.add({
        title: 'Deposit failed',
        description: err.message || 'Could not update savings goal.',
        type: 'error'
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCreateGoalSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const newErrors: Record<string, string> = {};
    if (!goalName.trim()) {
      newErrors.name = 'Please enter a savings goal name.';
    }
    const numAmt = parseFloat(targetAmount);
    if (!targetAmount || isNaN(numAmt) || numAmt <= 0) {
      newErrors.targetAmount = 'Please enter a valid target amount greater than 0.';
    }
    if (!deadline) {
      newErrors.deadline = 'Please select a target deadline.';
    }

    if (Object.keys(newErrors).length > 0) {
      setCreateErrors(newErrors);
      toast.add({
        title: 'Check the form',
        description: Object.values(newErrors)[0],
        type: 'error'
      });
      return;
    }

    setIsSubmitting(true);
    try {
      await addSavingsGoal({
        name: goalName.trim(),
        target_amount: parseFloat(targetAmount),
        current_amount: 0,
        deadline,
        color: '#10b981',
        icon: 'Target',
        category: 'Personal'
      });
      toast.add({
        title: 'Goal created',
        description: `${goalName} set with target ${formatNepalCurrency(parseFloat(targetAmount))}.`,
        type: 'success'
      });
      setGoalName('');
      setTargetAmount('');
      setCreateErrors({});
      setIsAddGoalOpen(false);
    } catch (err: any) {
      toast.add({
        title: 'Could not create goal',
        description: err.message || 'Could not create savings goal.',
        type: 'error'
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleOpenEditGoal = (goal: SavingsGoal) => {
    setEditingGoal(goal);
    setEditGoalName(goal.name);
    setEditTargetAmount(goal.target_amount.toString());
    setEditCurrentAmount(goal.current_amount.toString());
    setEditDeadline(goal.deadline);
    setEditErrors({});
  };

  const handleEditGoalSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingGoal) return;

    const newErrors: Record<string, string> = {};
    if (!editGoalName.trim()) {
      newErrors.name = 'Please enter a goal name.';
    }
    const targetAmt = parseFloat(editTargetAmount);
    if (!editTargetAmount || isNaN(targetAmt) || targetAmt <= 0) {
      newErrors.targetAmount = 'Please enter a valid target amount greater than 0.';
    }
    const currentAmt = parseFloat(editCurrentAmount);
    if (editCurrentAmount === '' || isNaN(currentAmt) || currentAmt < 0) {
      newErrors.currentAmount = 'Please enter a valid current saved amount (0 or positive).';
    }

    if (Object.keys(newErrors).length > 0) {
      setEditErrors(newErrors);
      toast.add({
        title: 'Check the form',
        description: Object.values(newErrors)[0],
        type: 'error'
      });
      return;
    }

    setIsSubmitting(true);
    try {
      await editSavingsGoal(editingGoal.id, {
        name: editGoalName.trim(),
        target_amount: targetAmt,
        current_amount: currentAmt,
        deadline: editDeadline || editingGoal.deadline
      });
      toast.add({
        title: 'Goal updated',
        description: `Savings goal "${editGoalName}" has been updated.`,
        type: 'success'
      });
      setEditingGoal(null);
      setEditErrors({});
    } catch (err: any) {
      toast.add({
        title: 'Update failed',
        description: err.message || 'Could not update savings goal.',
        type: 'error'
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleConfirmDeleteGoal = async () => {
    if (!goalToDelete) return;
    setIsSubmitting(true);
    try {
      await deleteSavingsGoal(goalToDelete.id);
      toast.add({
        title: 'Goal deleted',
        description: `Savings goal "${goalToDelete.name}" was removed.`,
        type: 'success'
      });
      setGoalToDelete(null);
      setEditingGoal(null);
    } catch (err: any) {
      toast.add({
        title: 'Delete failed',
        description: err.message || 'Could not delete savings goal.',
        type: 'error'
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const openDepositForGoal = (goalId?: string) => {
    const targetId = goalId || savingsGoals[0]?.id || null;
    setSelectedGoalId(targetId);
    setDepositAmount('');
    setIsDepositModalOpen(true);
  };

  return (
    <Card className="p-0 gap-0 overflow-hidden h-full">
      <div className="px-5 pt-5 pb-4">
        <SectionHeader
          title="Savings goals"
          description="What you're saving for and how close you are"
          actions={
            <Button size="sm" variant="outline" onClick={() => setIsAddGoalOpen(true)}>
              <Plus /> New goal
            </Button>
          }
        />
      </div>

      {savingsGoals.length === 0 ? (
        <div className="border-t border-zinc-100 dark:border-zinc-800">
          <EmptyState
            icon={Target}
            title="No savings goals yet"
            description="Set a target amount and date, then add deposits as you save."
            action={
              <Button size="sm" onClick={() => setIsAddGoalOpen(true)}>
                <Plus /> New goal
              </Button>
            }
          />
        </div>
      ) : (
        <ul className="divide-y divide-zinc-100 dark:divide-zinc-800 border-t border-zinc-100 dark:border-zinc-800">
          {savingsGoals.map((goal) => {
            const pct = Math.min(100, Math.round((goal.current_amount / goal.target_amount) * 100));
            const isCompleted = goal.current_amount >= goal.target_amount;

            return (
              <li key={goal.id} className="px-5 py-4 hover:bg-zinc-50 dark:hover:bg-zinc-800/50 transition-colors">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="truncate text-sm font-medium text-zinc-900 dark:text-zinc-100">{goal.name}</span>
                      {isCompleted && <Badge variant="primary">Completed</Badge>}
                    </div>
                    <p className="mt-0.5 text-[13px] text-zinc-500 dark:text-zinc-400">
                      Target date {formatAppDate(goal.deadline, dateSystem)}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={isCompleted}
                      onClick={() => openDepositForGoal(goal.id)}
                    >
                      <Plus /> Deposit
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      onClick={() => handleOpenEditGoal(goal)}
                      className="text-zinc-400"
                      title="Edit goal"
                      aria-label={`Edit ${goal.name}`}
                    >
                      <Edit2 />
                    </Button>
                  </div>
                </div>

                <div className="mt-3 space-y-1.5">
                  <div
                    className="h-1.5 rounded-full bg-zinc-100 dark:bg-zinc-800 overflow-hidden"
                    role="progressbar"
                    aria-label={`${goal.name} progress`}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={pct}
                  >
                    <div
                      className="h-full rounded-full bg-emerald-600 dark:bg-emerald-500 transition-[width]"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-xs tabular-nums">
                    <span>
                      <span className="font-medium text-zinc-900 dark:text-zinc-100">{maskCurrency(goal.current_amount, isAmountHidden)}</span>
                      <span className="text-zinc-500 dark:text-zinc-400"> of {maskCurrency(goal.target_amount, isAmountHidden)}</span>
                    </span>
                    <span className="text-zinc-500 dark:text-zinc-400">{pct}%</span>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {/* Deposit Modal */}
      <Dialog open={isDepositModalOpen} onOpenChange={setIsDepositModalOpen}>
        <DialogContent className="sm:max-w-[420px]">
          <DialogHeader>
            <DialogTitle>Add deposit</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleDepositSubmit} className="space-y-4 mt-2">
            <div className="space-y-1.5">
              <Label className="text-[13px] text-zinc-700 dark:text-zinc-300">
                Goal
              </Label>
              <Select
                value={selectedGoalId || ''}
                onValueChange={(val) => {
                  setSelectedGoalId(val);
                  if (depositErrors.goalId) setDepositErrors(prev => ({ ...prev, goalId: '' }));
                }}
              >
                <SelectTrigger className={`${depositErrors.goalId ? 'border-rose-500 ring-2 ring-rose-500/20' : ''}`}>
                  <SelectValue placeholder="Choose savings goal">
                    {savingsGoals.find(g => g.id === selectedGoalId)?.name || "Choose savings goal"}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {savingsGoals.map((g) => (
                    <SelectItem key={g.id} value={g.id}>
                      {g.name} ({maskCurrency(g.current_amount, isAmountHidden)} of {maskCurrency(g.target_amount, isAmountHidden)})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {depositErrors.goalId && (
                <p className="text-xs text-rose-600 dark:text-rose-400 mt-1">{depositErrors.goalId}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label className="text-[13px] text-zinc-700 dark:text-zinc-300">
                Amount (Rs)
              </Label>
              <Input
                type="number"
                value={depositAmount}
                onChange={(e) => {
                  setDepositAmount(e.target.value);
                  if (depositErrors.amount) setDepositErrors(prev => ({ ...prev, amount: '' }));
                }}
                placeholder="5000"
                className={`text-right tabular-nums ${depositErrors.amount ? 'border-rose-500 ring-2 ring-rose-500/20' : ''}`}
                autoFocus
                required
              />
              {depositErrors.amount && (
                <p className="text-xs text-rose-600 dark:text-rose-400 mt-1">{depositErrors.amount}</p>
              )}
            </div>

            <DialogFooter className="pt-2">
              <Button
                type="button"
                variant="ghost"
                onClick={() => setIsDepositModalOpen(false)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                variant="primary"
                disabled={isSubmitting || !selectedGoalId}
              >
                {isSubmitting ? <Loader2 className="animate-spin" /> : 'Add deposit'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Create New Goal Modal */}
      <Dialog open={isAddGoalOpen} onOpenChange={setIsAddGoalOpen}>
        <DialogContent className="sm:max-w-[440px]">
          <DialogHeader>
            <DialogTitle>New savings goal</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreateGoalSubmit} className="space-y-4 mt-2">
            <div className="space-y-1.5">
              <Label className="text-[13px] text-zinc-700 dark:text-zinc-300">
                Goal name
              </Label>
              <Input
                value={goalName}
                onChange={(e) => {
                  setGoalName(e.target.value);
                  if (createErrors.name) setCreateErrors(prev => ({ ...prev, name: '' }));
                }}
                placeholder="e.g. Emergency Fund"
                className={`${createErrors.name ? 'border-rose-500 ring-2 ring-rose-500/20' : ''}`}
                required
              />
              {createErrors.name && (
                <p className="text-xs text-rose-600 dark:text-rose-400 mt-1">{createErrors.name}</p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label className="text-[13px] text-zinc-700 dark:text-zinc-300">
                Target amount (Rs)
              </Label>
              <Input
                type="number"
                value={targetAmount}
                onChange={(e) => {
                  setTargetAmount(e.target.value);
                  if (createErrors.targetAmount) setCreateErrors(prev => ({ ...prev, targetAmount: '' }));
                }}
                placeholder="100000"
                className={`text-right tabular-nums ${createErrors.targetAmount ? 'border-rose-500 ring-2 ring-rose-500/20' : ''}`}
                required
              />
              {createErrors.targetAmount && (
                <p className="text-xs text-rose-600 dark:text-rose-400 mt-1">{createErrors.targetAmount}</p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label className="text-[13px] text-zinc-700 dark:text-zinc-300">
                Target date
              </Label>
              <AppDatePicker
                value={deadline}
                onChange={(d) => {
                  setDeadline(d);
                  if (createErrors.deadline) setCreateErrors(prev => ({ ...prev, deadline: '' }));
                }}
                className={`w-full ${createErrors.deadline ? 'border-rose-500 ring-2 ring-rose-500/20' : ''}`}
              />
              {createErrors.deadline && (
                <p className="text-xs text-rose-600 dark:text-rose-400 mt-1">{createErrors.deadline}</p>
              )}
            </div>
            <DialogFooter className="pt-2">
              <Button
                type="button"
                variant="ghost"
                onClick={() => setIsAddGoalOpen(false)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                variant="primary"
                disabled={isSubmitting}
              >
                {isSubmitting ? <Loader2 className="animate-spin" /> : 'Create goal'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Edit Goal Modal */}
      <Dialog open={Boolean(editingGoal)} onOpenChange={(open) => !open && setEditingGoal(null)}>
        <DialogContent className="sm:max-w-[440px]">
          <DialogHeader>
            <DialogTitle>Edit savings goal</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleEditGoalSubmit} className="space-y-4 mt-2">
            <div className="space-y-1.5">
              <Label className="text-[13px] text-zinc-700 dark:text-zinc-300">
                Goal name
              </Label>
              <Input
                value={editGoalName}
                onChange={(e) => {
                  setEditGoalName(e.target.value);
                  if (editErrors.name) setEditErrors(prev => ({ ...prev, name: '' }));
                }}
                className={`${editErrors.name ? 'border-rose-500 ring-2 ring-rose-500/20' : ''}`}
                required
              />
              {editErrors.name && (
                <p className="text-xs text-rose-600 dark:text-rose-400 mt-1">{editErrors.name}</p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label className="text-[13px] text-zinc-700 dark:text-zinc-300">
                Target amount (Rs)
              </Label>
              <Input
                type="number"
                value={editTargetAmount}
                onChange={(e) => {
                  setEditTargetAmount(e.target.value);
                  if (editErrors.targetAmount) setEditErrors(prev => ({ ...prev, targetAmount: '' }));
                }}
                className={`text-right tabular-nums ${editErrors.targetAmount ? 'border-rose-500 ring-2 ring-rose-500/20' : ''}`}
                required
              />
              {editErrors.targetAmount && (
                <p className="text-xs text-rose-600 dark:text-rose-400 mt-1">{editErrors.targetAmount}</p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label className="text-[13px] text-zinc-700 dark:text-zinc-300">
                Saved so far (Rs)
              </Label>
              <Input
                type="number"
                value={editCurrentAmount}
                onChange={(e) => {
                  setEditCurrentAmount(e.target.value);
                  if (editErrors.currentAmount) setEditErrors(prev => ({ ...prev, currentAmount: '' }));
                }}
                className={`text-right tabular-nums ${editErrors.currentAmount ? 'border-rose-500 ring-2 ring-rose-500/20' : ''}`}
                required
              />
              {editErrors.currentAmount && (
                <p className="text-xs text-rose-600 dark:text-rose-400 mt-1">{editErrors.currentAmount}</p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label className="text-[13px] text-zinc-700 dark:text-zinc-300">Target date <span className="text-zinc-400">(optional)</span></Label>
              <AppDatePicker
                value={editDeadline}
                onChange={(d) => setEditDeadline(d)}
                className="w-full"
              />
            </div>
            <DialogFooter className="pt-2 flex-row items-center sm:justify-between w-full">
              <Button
                type="button"
                variant="ghost"
                onClick={() => setGoalToDelete(editingGoal)}
                disabled={isSubmitting}
                className="text-rose-600 hover:text-rose-700 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-500/10"
              >
                <Trash2 /> Delete goal
              </Button>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => setEditingGoal(null)}
                  disabled={isSubmitting}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  disabled={isSubmitting}
                >
                  {isSubmitting ? <Loader2 className="animate-spin" /> : 'Save changes'}
                </Button>
              </div>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog open={Boolean(goalToDelete)} onOpenChange={(open) => !open && setGoalToDelete(null)}>
        <DialogContent className="sm:max-w-[400px]">
          <DialogHeader>
            <DialogTitle>Delete this savings goal?</DialogTitle>
          </DialogHeader>
          <div className="py-2 text-sm text-zinc-600 dark:text-zinc-400">
            Are you sure you want to permanently delete{' '}
            <span className="font-semibold text-zinc-900 dark:text-white">&ldquo;{goalToDelete?.name}&rdquo;</span>? This will remove the goal and its progress tracking.
          </div>
          <DialogFooter className="pt-2">
            <Button
              type="button"
              variant="ghost"
              onClick={() => setGoalToDelete(null)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={handleConfirmDeleteGoal}
              disabled={isSubmitting}
            >
              {isSubmitting ? <Loader2 className="animate-spin" /> : 'Delete goal'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
