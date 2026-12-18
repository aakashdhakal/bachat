import { prisma } from '@/lib/prisma';
import { shouldDeliver } from './preferences';
import { deliverNotificationAsync } from './delivery';
import { NotificationPayload } from './types';

/**
 * Emits a notification through the centralized notification pipeline.
 * Handles deduplication, preferences, persistence, and non-blocking delivery.
 */
export async function emitNotification(payload: NotificationPayload) {
  const {
    userId,
    title,
    message,
    type,
    category,
    actionType,
    actionUrl,
    data,
    idempotencyKey,
    expiresAt,
  } = payload;

  // 1. Idempotency and deduplication check
  if (idempotencyKey) {
    const twentyFourHoursAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const existing = await prisma.notification.findFirst({
      where: {
        userId,
        type,
        created_at: { gte: twentyFourHoursAgo },
      },
    });

    if (existing && (existing.data as any)?.idempotencyKey === idempotencyKey) {
      // Duplicate event, skip creation
      return existing;
    }
  }

  // 2. Check user's inApp delivery preference
  const isInAppAllowed = await shouldDeliver(userId, category, 'inApp');

  // 3. Persist notification record
  const notification = await prisma.notification.create({
    data: {
      userId,
      title,
      message,
      type,
      status: isInAppAllowed ? 'unread' : 'archived',
      actionType: actionType || null,
      actionUrl: actionUrl || null,
      data: {
        ...(data || {}),
        category,
        ...(idempotencyKey ? { idempotencyKey } : {}),
      },
      expires_at: expiresAt || null,
    },
  });

  // 4. Trigger asynchronous background push delivery
  deliverNotificationAsync(notification.id);

  return notification;
}

/**
 * Specialized helpers for existing Bachat business operations
 */

export async function emitBillReminder(params: {
  userId: string;
  billId: string;
  billName: string;
  amount?: number | null;
  dueDate?: Date | null;
  isOverdue: boolean;
}) {
  const { userId, billId, billName, amount, dueDate, isOverdue } = params;
  const formattedAmt = amount ? `Rs. ${amount.toLocaleString()}` : '';

  return emitNotification({
    userId,
    title: isOverdue ? `Bill Overdue: ${billName}` : `Bill Due Soon: ${billName}`,
    message: isOverdue
      ? `Your ${billName} bill${formattedAmt ? ` of ${formattedAmt}` : ''} was due on ${dueDate ? new Date(dueDate).toLocaleDateString() : 'today'}. Pay now to avoid penalty.`
      : `Your ${billName} bill${formattedAmt ? ` of ${formattedAmt}` : ''} is due ${dueDate ? `on ${new Date(dueDate).toLocaleDateString()}` : 'soon'}.`,
    type: isOverdue ? 'BILL_OVERDUE' : 'BILL_UNPAID',
    category: 'bills',
    actionType: 'view_bill',
    actionUrl: `/bills/${billId}`,
    data: { billId, amount, dueDate },
    idempotencyKey: `BILL_${billId}_${isOverdue ? 'OVERDUE' : 'DUE'}_${new Date().toISOString().slice(0, 10)}`,
  });
}

export async function emitRecurringDue(params: {
  userId: string;
  transactionId: string;
  title: string;
  amount: number;
  period: string;
  date: string;
}) {
  const { userId, transactionId, title, amount, period, date } = params;

  return emitNotification({
    userId,
    title: `Recurring Payment Due: ${title}`,
    message: `Your ${period} expense "${title}" of Rs. ${amount.toLocaleString()} is due today. Tap to confirm or skip.`,
    type: 'RECURRING_DUE',
    category: 'recurring',
    actionType: 'confirm_recurring',
    actionUrl: '/transactions',
    data: {
      transactionId,
      amount,
      period,
      date,
    },
    idempotencyKey: `REC_${transactionId}_${date}`,
  });
}

export async function emitTransactionDetected(params: {
  userId: string;
  transactionId: string;
  title: string;
  amount: number;
  type: 'income' | 'expense' | 'transfer';
  vendor?: string | null;
}) {
  const { userId, transactionId, title, amount, type, vendor } = params;

  return emitNotification({
    userId,
    title: type === 'income' ? 'Income Received' : 'New Transaction',
    message: type === 'income'
      ? `Rs. ${amount.toLocaleString()} received${vendor ? ` from ${vendor}` : ''}.`
      : `Rs. ${amount.toLocaleString()} spent on ${title}.`,
    type: 'TRANSACTION',
    category: 'transactions',
    actionType: 'view_transaction',
    actionUrl: '/transactions',
    data: { transactionId, amount, type, vendor },
    idempotencyKey: `TX_${transactionId}`,
  });
}

export async function emitBudgetThreshold(params: {
  userId: string;
  budgetId: string;
  categoryName: string;
  spent: number;
  limit: number;
  percentage: number;
}) {
  const { userId, budgetId, categoryName, spent, limit, percentage } = params;

  return emitNotification({
    userId,
    title: percentage >= 100 ? `Budget Exceeded: ${categoryName}` : `Budget Alert: ${categoryName}`,
    message: percentage >= 100
      ? `You have exceeded your ${categoryName} budget (Rs. ${spent.toLocaleString()} / Rs. ${limit.toLocaleString()}).`
      : `You have reached ${percentage}% of your ${categoryName} budget (Rs. ${spent.toLocaleString()} / Rs. ${limit.toLocaleString()}).`,
    type: 'BUDGET_EXCEEDED',
    category: 'budgets',
    actionType: 'view_budget',
    actionUrl: '/budgets',
    data: { budgetId, categoryName, spent, limit, percentage },
    idempotencyKey: `BUDGET_${budgetId}_${new Date().toISOString().slice(0, 7)}_${percentage >= 100 ? '100' : '80'}`,
  });
}
