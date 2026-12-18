import { prisma } from '@/lib/prisma';
import { sendPushNotificationToUser } from './push-service';
import { deliverNotificationAsync } from './notifications/delivery';

export function nextRecurringDate(fromStr: string, period: string): string {
  const [yearStr, monthStr, dayStr] = fromStr.slice(0, 10).split('-');
  const y = parseInt(yearStr, 10);
  const m = parseInt(monthStr, 10);
  const d = parseInt(dayStr, 10);

  if (period === 'daily') {
    const dt = new Date(Date.UTC(y, m - 1, d + 1));
    return dt.toISOString().slice(0, 10);
  }
  if (period === 'weekly') {
    const dt = new Date(Date.UTC(y, m - 1, d + 7));
    return dt.toISOString().slice(0, 10);
  }
  if (period === 'yearly') {
    const nextY = y + 1;
    const maxDays = new Date(Date.UTC(nextY, m, 0)).getUTCDate();
    const day = Math.min(d, maxDays);
    return `${nextY}-${String(m).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  }

  // default: monthly
  let nextM = m + 1;
  let nextY = y;
  if (nextM > 12) {
    nextM = 1;
    nextY += 1;
  }
  const maxDays = new Date(Date.UTC(nextY, nextM, 0)).getUTCDate();
  const day = Math.min(d, maxDays);
  return `${nextY}-${String(nextM).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

/**
 * Calculates a standard period key for a bill based on its frequency and dueDate / current time.
 * Monthly: "YYYY-MM" (e.g. "2026-10")
 * Quarterly: "YYYY-Q#" (e.g. "2026-Q4")
 * Yearly: "YYYY" (e.g. "2026")
 * Weekly: "YYYY-W#" (e.g. "2026-W42")
 */
export function getBillPeriodKey(bill: {
  dueDate?: Date | string | null;
  credentials?: any;
}): string {
  const creds = (bill.credentials as any) || {};
  const freq = String(creds.frequency || 'monthly').toLowerCase();

  let baseDate = new Date();
  if (bill.dueDate) {
    const d = new Date(bill.dueDate);
    if (!isNaN(d.getTime())) {
      baseDate = d;
    }
  }

  const y = baseDate.getFullYear();
  const m = baseDate.getMonth() + 1;

  if (freq === 'yearly') {
    return `${y}`;
  }
  if (freq === 'quarterly') {
    const q = Math.ceil(m / 3);
    return `${y}-Q${q}`;
  }
  if (freq === 'weekly') {
    const startOfYear = new Date(y, 0, 1);
    const dayOffset = Math.floor((baseDate.getTime() - startOfYear.getTime()) / (1000 * 60 * 60 * 24));
    const weekNum = Math.max(1, Math.ceil((dayOffset + startOfYear.getDay() + 1) / 7));
    return `${y}-W${weekNum}`;
  }

  // Default: monthly (e.g. 2026-10)
  return `${y}-${String(m).padStart(2, '0')}`;
}

/**
 * Checks unpaid bills and recurring transaction dates for the user.
 * Generates pending transactions for due recurring items, creates notifications,
 * and sends push notifications to registered devices.
 * Ensures notifications are never duplicated across page reloads or after dismissal.
 */
export async function checkAndGenerateNotifications(userId: string) {
  const today = new Date().toISOString().slice(0, 10);

  // ── 1. CHECK UNPAID & OVERDUE BILLS ──
  const [bills, existingBillNotifs, existingTxNotifs] = await Promise.all([
    prisma.bill.findMany({
      where: { userId },
    }),
    prisma.notification.findMany({
      where: {
        userId,
        type: { in: ['BILL_UNPAID', 'BILL_OVERDUE'] },
      },
      select: { id: true, type: true, status: true, data: true, created_at: true },
      orderBy: { created_at: 'desc' },
    }),
    prisma.notification.findMany({
      where: {
        userId,
        type: 'RECURRING_DUE',
      },
      select: { id: true, data: true },
    }),
  ]);

  // Clean up any historical duplicate unread notifications for the same bill + period
  const seenBillPeriods = new Set<string>();
  const duplicatesToArchive: string[] = [];

  for (const notif of existingBillNotifs) {
    if (notif.status === 'archived') continue;
    const data = notif.data as any;
    if (data?.billId) {
      const period = data.periodKey || `${new Date(notif.created_at).getFullYear()}-${String(new Date(notif.created_at).getMonth() + 1).padStart(2, '0')}`;
      const key = `${data.billId}_${period}`;
      if (seenBillPeriods.has(key)) {
        duplicatesToArchive.push(notif.id);
      } else {
        seenBillPeriods.add(key);
      }
    }
  }

  if (duplicatesToArchive.length > 0) {
    await prisma.notification.updateMany({
      where: { id: { in: duplicatesToArchive } },
      data: { status: 'archived' },
    }).catch(() => {});
  }

  for (const bill of bills) {
    const isPaid = bill.status === 'paid';
    if (isPaid) {
      // If bill is paid, resolve any open unpaid notifications for it
      const unreadForBill = existingBillNotifs.filter(
        (n) => (n.data as any)?.billId === bill.id && n.status === 'unread'
      );
      if (unreadForBill.length > 0) {
        await prisma.notification.updateMany({
          where: { id: { in: unreadForBill.map((n) => n.id) } },
          data: { status: 'read', read_at: new Date() },
        }).catch(() => {});
      }
      continue;
    }

    const isPending =
      bill.status === 'pending' ||
      (bill.amount !== null && bill.amount !== undefined && bill.amount > 0 && bill.status !== 'paid');

    if (isPending) {
      const creds = (bill.credentials as any) || {};
      const currentPeriodKey = getBillPeriodKey(bill);

      // Check if bill was already dismissed or notified for this period
      const isDismissedForPeriod =
        Array.isArray(creds.dismissedPeriods) &&
        creds.dismissedPeriods.includes(currentPeriodKey);

      const isNotifiedForPeriodInCreds =
        creds.lastNotifiedPeriod === currentPeriodKey;

      // Check if ANY notification (unread, read, or archived) exists for this bill in this period
      const alreadyNotifiedInPeriod = existingBillNotifs.some((n) => {
        const notifData = n.data as any;
        if (notifData?.billId !== bill.id) return false;
        if (notifData?.periodKey) {
          return notifData.periodKey === currentPeriodKey;
        }
        // Fallback for older notifications
        const notifDate = new Date(n.created_at);
        const notifMonth = `${notifDate.getFullYear()}-${String(notifDate.getMonth() + 1).padStart(2, '0')}`;
        return notifMonth === currentPeriodKey;
      });

      if (!isDismissedForPeriod && !isNotifiedForPeriodInCreds && !alreadyNotifiedInPeriod) {
        const isOverdue =
          bill.dueDate && new Date(bill.dueDate).getTime() < Date.now();
        const notifType = isOverdue ? 'BILL_OVERDUE' : 'BILL_UNPAID';
        const formattedAmt =
          bill.amount !== null && bill.amount !== undefined && bill.amount > 0
            ? `Rs. ${bill.amount.toLocaleString()}`
            : 'Amount Pending';

        const notifTitle = isOverdue
          ? `Overdue Bill: ${bill.name}`
          : `Unpaid Bill: ${bill.name}`;

        const notifMsg = `Your ${bill.name} bill (${formattedAmt}) is ${
          isOverdue ? 'overdue' : 'pending payment'
        }.${
          bill.dueDate
            ? ` Due date: ${new Date(bill.dueDate).toISOString().slice(0, 10)}.`
            : ''
        }`;

        const createdNotif = await prisma.notification.create({
          data: {
            userId,
            title: notifTitle,
            message: notifMsg,
            type: notifType,
            status: 'unread',
            actionType: 'view_bill',
            actionUrl: `/bills/${bill.id}`,
            data: {
              billId: bill.id,
              periodKey: currentPeriodKey,
              billName: bill.name,
              amount: bill.amount,
              dueDate: bill.dueDate,
              type: bill.type,
            },
          },
        });

        // Store lastNotifiedPeriod directly on the bill credentials
        await prisma.bill.update({
          where: { id: bill.id },
          data: {
            credentials: {
              ...creds,
              lastNotifiedPeriod: currentPeriodKey,
              lastNotifiedAt: new Date().toISOString(),
            },
          },
        }).catch((e) => console.error('Failed to update bill lastNotifiedPeriod:', e));

        // Dispatch push notifications (FCM & WebPush)
        deliverNotificationAsync(createdNotif.id);
      }
    }
  }

  // ── 2. PROCESS RECURRING TRANSACTIONS ──
  const recurring = await prisma.transaction.findMany({
    where: { userId, is_recurring: true },
    orderBy: { date: 'asc' },
  });

  if (recurring.length > 0) {
    const seriesMap = new Map<string, typeof recurring>();
    for (const t of recurring) {
      const key = `${t.accountId}_${t.categoryId}_${t.type}_${t.title}_${t.amount}_${t.recurring_period}`;
      const list = seriesMap.get(key) || [];
      list.push(t);
      seriesMap.set(key, list);
    }

    for (const list of seriesMap.values()) {
      list.sort((a, b) => a.date.localeCompare(b.date));
      let latest = list[list.length - 1];
      const period = latest.recurring_period || 'monthly';
      let safety = 6;

      while (safety-- > 0) {
        const nextDate = nextRecurringDate(latest.date, period);
        if (nextDate.localeCompare(today) > 0) break;

        const existing = await prisma.transaction.findFirst({
          where: {
            userId,
            accountId: latest.accountId,
            categoryId: latest.categoryId,
            title: latest.title,
            amount: latest.amount,
            date: nextDate,
          },
        });

        if (!existing) {
          // Create next recurring transaction in PENDING status (don't mark paid automatically!)
          const createdTx = await prisma.transaction.create({
            data: {
              userId,
              accountId: latest.accountId,
              categoryId: latest.categoryId,
              title: latest.title,
              type: latest.type,
              status: 'pending', // Awaiting user confirmation!
              amount: latest.amount,
              date: nextDate,
              note: latest.note ? `${latest.note} (Recurring)` : 'Recurring payment',
              vendor_name: latest.vendor_name,
              is_recurring: true,
              recurring_period: period,
              bill_id: latest.bill_id,
              service_category: latest.service_category,
            },
          });

          // Create notification for user confirmation
          const notifTitle = `Recurring ${createdTx.type === 'income' ? 'Income' : 'Payment'}: ${createdTx.title}`;
          const notifMsg = `Recurring ${createdTx.type} of Rs. ${createdTx.amount.toLocaleString()} is due (${nextDate}). Confirm to apply or decline to skip.`;

          const createdNotif = await prisma.notification.create({
            data: {
              userId,
              title: notifTitle,
              message: notifMsg,
              type: 'RECURRING_DUE',
              status: 'unread',
              actionType: 'confirm_recurring',
              actionUrl: `/transactions?search=${encodeURIComponent(createdTx.title)}`,
              data: {
                transactionId: createdTx.id,
                amount: createdTx.amount,
                title: createdTx.title,
                type: createdTx.type,
                date: nextDate,
                recurringPeriod: period,
                accountId: createdTx.accountId,
              },
            },
          });

          // Dispatch push notification to app and browser
          sendPushNotificationToUser(userId, {
            title: notifTitle,
            body: notifMsg,
            url: `/transactions?search=${encodeURIComponent(createdTx.title)}`,
            type: 'RECURRING_DUE',
            actionType: 'confirm_recurring',
            data: {
              transactionId: createdTx.id,
              notificationId: createdNotif.id,
              amount: createdTx.amount,
              title: createdTx.title,
            },
          }).catch((e) => console.error('[Push Notification Error for Recurring]:', e));

          latest = createdTx;
        } else {
          // If transaction exists and is pending, check if ANY notification exists for it (unread, read, or archived)
          if (existing.status === 'pending') {
            const hasNotif = existingTxNotifs.some((n) => {
              const d = n.data as any;
              return d?.transactionId === existing.id;
            });

            if (!hasNotif) {
              const notifTitle = `Recurring ${existing.type === 'income' ? 'Income' : 'Payment'}: ${existing.title}`;
              const notifMsg = `Pending recurring ${existing.type} of Rs. ${existing.amount.toLocaleString()} awaits your confirmation.`;

              const createdNotif = await prisma.notification.create({
                data: {
                  userId,
                  title: notifTitle,
                  message: notifMsg,
                  type: 'RECURRING_DUE',
                  status: 'unread',
                  actionType: 'confirm_recurring',
                  actionUrl: `/transactions?search=${encodeURIComponent(existing.title)}`,
                  data: {
                    transactionId: existing.id,
                    amount: existing.amount,
                    title: existing.title,
                    type: existing.type,
                    date: existing.date,
                    recurringPeriod: period,
                    accountId: existing.accountId,
                  },
                },
              });

              // Dispatch push notifications (FCM & WebPush)
              deliverNotificationAsync(createdNotif.id);
            }
          }
          latest = existing;
        }
      }
    }
  }
}

/**
 * Confirms a recurring transaction, marking it as 'paid'.
 */
export async function confirmRecurringTransaction(
  userId: string,
  transactionId: string,
  notificationId?: string
) {
  const tx = await prisma.transaction.update({
    where: { id: transactionId, userId },
    data: { status: 'paid' },
  });

  if (notificationId) {
    await prisma.notification.updateMany({
      where: { id: notificationId, userId },
      data: { status: 'read', read_at: new Date() },
    });
  } else {
    // Find unread notification related to this transaction and mark as read
    const notifs = await prisma.notification.findMany({
      where: { userId, type: 'RECURRING_DUE', status: 'unread' },
    });
    for (const n of notifs) {
      if ((n.data as any)?.transactionId === transactionId) {
        await prisma.notification.update({
          where: { id: n.id },
          data: { status: 'read', read_at: new Date() },
        });
      }
    }
  }

  return tx;
}

/**
 * Declines a recurring transaction, setting status to 'declined'.
 * This prevents re-triggering the same date's recurring cycle while keeping the ledger clean.
 */
export async function declineRecurringTransaction(
  userId: string,
  transactionId: string,
  notificationId?: string
) {
  const tx = await prisma.transaction.update({
    where: { id: transactionId, userId },
    data: { status: 'declined' },
  });

  if (notificationId) {
    await prisma.notification.updateMany({
      where: { id: notificationId, userId },
      data: { status: 'read', read_at: new Date() },
    });
  } else {
    const notifs = await prisma.notification.findMany({
      where: { userId, type: 'RECURRING_DUE', status: 'unread' },
    });
    for (const n of notifs) {
      if ((n.data as any)?.transactionId === transactionId) {
        await prisma.notification.update({
          where: { id: n.id },
          data: { status: 'read', read_at: new Date() },
        });
      }
    }
  }

  return tx;
}

export async function getUserNotifications(userId: string, limit = 50) {
  return prisma.notification.findMany({
    where: { userId, status: { not: 'archived' } },
    orderBy: { created_at: 'desc' },
    take: limit,
  });
}

export async function markNotificationAsRead(userId: string, notificationId: string) {
  const notif = await prisma.notification.findUnique({
    where: { id: notificationId },
  });
  if (!notif || notif.userId !== userId) return null;

  const data = notif.data as any;
  if (data?.billId) {
    try {
      const bill = await prisma.bill.findUnique({ where: { id: data.billId } });
      if (bill) {
        const creds = (bill.credentials as any) || {};
        const periodKey = data.periodKey || getBillPeriodKey(bill);
        await prisma.bill.update({
          where: { id: bill.id },
          data: {
            credentials: {
              ...creds,
              lastNotifiedPeriod: periodKey,
            },
          },
        });
      }
    } catch (e) {
      console.error('Error recording bill read state:', e);
    }
  }

  return prisma.notification.updateMany({
    where: { id: notificationId, userId },
    data: { status: 'read', read_at: new Date() },
  });
}

export async function markAllNotificationsAsRead(userId: string) {
  const unreadNotifs = await prisma.notification.findMany({
    where: { userId, status: 'unread' },
    select: { id: true, data: true },
  });

  for (const notif of unreadNotifs) {
    const data = notif.data as any;
    if (data?.billId) {
      try {
        const bill = await prisma.bill.findUnique({ where: { id: data.billId } });
        if (bill) {
          const creds = (bill.credentials as any) || {};
          const periodKey = data.periodKey || getBillPeriodKey(bill);
          await prisma.bill.update({
            where: { id: bill.id },
            data: {
              credentials: {
                ...creds,
                lastNotifiedPeriod: periodKey,
              },
            },
          });
        }
      } catch (e) {}
    }
  }

  return prisma.notification.updateMany({
    where: { userId, status: 'unread' },
    data: { status: 'read', read_at: new Date() },
  });
}

export async function deleteNotificationById(userId: string, notificationId: string) {
  const notif = await prisma.notification.findUnique({
    where: { id: notificationId },
  });
  if (!notif || notif.userId !== userId) return null;

  const data = notif.data as any;
  if (data?.billId) {
    try {
      const bill = await prisma.bill.findUnique({ where: { id: data.billId } });
      if (bill) {
        const creds = (bill.credentials as any) || {};
        const periodKey = data.periodKey || getBillPeriodKey(bill);
        const dismissed = Array.isArray(creds.dismissedPeriods) ? [...creds.dismissedPeriods] : [];
        if (!dismissed.includes(periodKey)) {
          dismissed.push(periodKey);
        }
        await prisma.bill.update({
          where: { id: bill.id },
          data: {
            credentials: {
              ...creds,
              lastNotifiedPeriod: periodKey,
              dismissedPeriods: dismissed,
            },
          },
        });
      }
    } catch (e) {
      console.error('Error recording bill dismissal on delete:', e);
    }
  }

  // Soft delete: set status to archived so it is never displayed or regenerated
  return prisma.notification.updateMany({
    where: { id: notificationId, userId },
    data: { status: 'archived' },
  });
}

export async function clearAllNotifications(userId: string) {
  const activeNotifs = await prisma.notification.findMany({
    where: { userId, status: { not: 'archived' } },
    select: { id: true, data: true },
  });

  for (const notif of activeNotifs) {
    const data = notif.data as any;
    if (data?.billId) {
      try {
        const bill = await prisma.bill.findUnique({ where: { id: data.billId } });
        if (bill) {
          const creds = (bill.credentials as any) || {};
          const periodKey = data.periodKey || getBillPeriodKey(bill);
          const dismissed = Array.isArray(creds.dismissedPeriods) ? [...creds.dismissedPeriods] : [];
          if (!dismissed.includes(periodKey)) {
            dismissed.push(periodKey);
          }
          await prisma.bill.update({
            where: { id: bill.id },
            data: {
              credentials: {
                ...creds,
                lastNotifiedPeriod: periodKey,
                dismissedPeriods: dismissed,
              },
            },
          });
        }
      } catch (e) {}
    }
  }

  return prisma.notification.updateMany({
    where: { userId, status: { not: 'archived' } },
    data: { status: 'archived' },
  });
}
