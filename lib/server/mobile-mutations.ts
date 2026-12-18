import { prisma } from '@/lib/prisma';
import { randomUUID } from 'node:crypto';
import { MobileError, text, money, date, choice, contribution } from './mobile-validation';
type Payload = Record<string, unknown>;
const optional = (v: unknown, max = 2000) => v == null || v === '' ? null : text(v, max);
export async function mobileMutation(userId: string, action: string, p: Payload) {
  return prisma.$transaction(async db => {
    const id = p.id ? text(p.id) : randomUUID();
    const account = async (value: unknown) => {
      const a = await db.financialAccount.findFirst({ where: { id: text(value), userId } });
      if (!a) throw new MobileError('Account not found.', 404);
      return a;
    };
    if (action === 'upsertTransaction' || action === 'deleteTransaction') {
      const old = await db.transaction.findUnique({ where: { id } });
      if (old && old.userId !== userId) throw new MobileError('Transaction not found.', 404);
      const partnerId = id.endsWith('-to') ? id.slice(0, -3) : `${id}-to`;
      const partner = (old?.type === 'transfer' || p.type === 'transfer')
        ? await db.transaction.findFirst({ where: { id: partnerId, userId, type: 'transfer' } })
        : null;
      const isPairedTransfer = (old?.type === 'transfer' || p.type === 'transfer') && (partner !== null || id.endsWith('-to'));

      if (isPairedTransfer) {
        const reverse = async (row: typeof old) => {
          if (!row || row.status !== 'paid') return;
          const account = await accountFor(row.accountId);
          if (!account.provider) {
            await db.financialAccount.update({ where: { id: account.id }, data: { balance: { increment: row.id.endsWith('-to') ? -row.amount : row.amount } } });
          }
        };
        const accountFor = async (accountId: string) => account(accountId);
        if (action === 'deleteTransaction') {
          if (old) await reverse(old);
          if (partner) await reverse(partner);
          await db.transaction.deleteMany({ where: { id: { in: [id, partnerId] }, userId } });
          return { id };
        }
        if (old) await reverse(old);
        if (partner) await reverse(partner);
        const amount = money(p.amount), day = date(p.date), status = choice(p.status || old?.status, ['paid','pending','overdue']);
        const title = text(p.title || old?.title);
        const data = { amount, date: day, status, title, note: optional(p.note), vendor_name: optional(p.vendor_name, 200), receipt_url: optional(p.receipt_url) };
        await db.transaction.update({ where: { id }, data });
        if (partner) {
          await db.transaction.update({ where: { id: partner.id }, data: { amount, date: day, status, note: data.note } });
        }
        if (status === 'paid') {
          const oldIsDest = id.endsWith('-to');
          if (old) {
            const oldAccount = await account(old.accountId);
            if (!oldAccount.provider) {
              await db.financialAccount.update({
                where: { id: oldAccount.id },
                data: { balance: { [oldIsDest ? 'increment' : 'decrement']: amount } }
              });
            }
          }
          if (partner) {
            const partnerAccount = await account(partner.accountId);
            if (!partnerAccount.provider) {
              await db.financialAccount.update({
                where: { id: partnerAccount.id },
                data: { balance: { [oldIsDest ? 'decrement' : 'increment']: amount } }
              });
            }
          }
        }
        return { id };
      }
      if (old) {
        const a = await account(old.accountId);
        if (!a.provider) await db.financialAccount.update({ where: { id: a.id }, data: { balance: { decrement: contribution(old.type, old.status, old.amount) } } });
      }
      if (action === 'deleteTransaction') {
        if (!old) throw new MobileError('Transaction not found.', 404);
        await db.transaction.delete({ where: { id } }); return { id };
      }
      const a = await account(p.accountId), categoryId = text(p.categoryId);
      const category = await db.category.findFirst({ where: { id: categoryId, OR: [{ is_default: true }, { id: { startsWith: `u-${userId}-` } }] } });
      const type = choice(p.type, ['expense','income','transfer']);
      if (!category || (type !== 'transfer' && category.type !== type)) throw new MobileError('Choose a matching category.');
      const status = choice(p.status || 'paid', ['paid','pending','overdue']), amount = money(p.amount);
      const receipt = optional(p.receipt_url);
      if (receipt && !receipt.startsWith(`/api/v1/receipts/${userId}/`)) throw new MobileError('Upload the receipt before attaching it.');
      const bill = optional(p.bill_id, 200);
      if (bill && !await db.bill.count({ where: { id: bill, userId } })) throw new MobileError('Bill not found.');
      const data = { userId, accountId: a.id, categoryId, title: text(p.title), type, status, amount, date: date(p.date), note: optional(p.note), vendor_name: optional(p.vendor_name,200), is_recurring: p.is_recurring === true, recurring_period: p.is_recurring ? choice(p.recurring_period, ['daily','weekly','monthly','yearly']) : null, receipt_url: receipt, bill_id: bill };
      await db.transaction.upsert({ where: { id }, create: { id, ...data }, update: data });
      if (!a.provider) await db.financialAccount.update({ where: { id: a.id }, data: { balance: { increment: contribution(type, status, amount) } } });
      if (bill && type === 'expense' && status === 'paid') await db.bill.update({ where: { id: bill, userId }, data: { status: 'paid', lastPaidDate: new Date(data.date), lastPaidAmount: amount, lastPaidTxnId: id } });
      return { id };
    }
    if (action === 'transfer') {
      const a = await account(p.accountId), b = await account(p.toAccountId);
      if (a.id === b.id || a.currency !== b.currency || a.provider || b.provider) throw new MobileError('Choose two manual accounts with the same currency.');
      if (await db.transaction.count({ where: { id, userId, type: 'transfer' } })) return { id };
      const amount = money(p.amount), day = date(p.date), categoryId = `u-${userId}-transfer`;
      await db.category.upsert({ where: { id: categoryId }, create: { id: categoryId, name: 'Transfer', type: 'expense', icon: 'swap_horiz', color: '#53796A', is_default: false }, update: {} });
      await db.transaction.createMany({ data: [{ id, userId, accountId: a.id, categoryId, type: 'transfer', amount, title: `To ${b.name}`, status: 'paid', date: day }, { id: `${id}-to`, userId, accountId: b.id, categoryId, type: 'transfer', amount, title: `From ${a.name}`, status: 'paid', date: day }] });
      await db.financialAccount.update({ where: { id: a.id }, data: { balance: { decrement: amount } } });
      await db.financialAccount.update({ where: { id: b.id }, data: { balance: { increment: amount } } });
      return { id };
    }
    if (action === 'disconnectAccount') {
      const a = await account(id);
      await db.financialAccount.update({ where: { id: a.id }, data: { provider: null, token: null, deviceId: null, idx: null, rawDetails: null, lastSyncedAt: null } });
      return { id };
    }
    if (action === 'upsertAccount' || action === 'deleteAccount') {
      const old = await db.financialAccount.findUnique({ where: { id } });
      if (old && old.userId !== userId) throw new MobileError('Account not found.',404);
      if (action === 'deleteAccount') {
        if (await db.transaction.count({ where: { accountId: id } })) throw new MobileError('An account with history cannot be deleted.');
        await db.financialAccount.deleteMany({ where: { id, userId } });
      } else {
        const data: any = { name: text(p.name), type: text(p.type,40), currency: text(p.currency,3).toUpperCase(), icon: 'wallet', color: '#53796A', account_number: optional(p.account_number,100) };
        if (p.provider !== undefined) data.provider = optional(p.provider, 100);
        if (p.token !== undefined) data.token = p.token;
        if (p.deviceId !== undefined) data.deviceId = optional(p.deviceId, 200);
        if (p.idx !== undefined) data.idx = optional(p.idx, 200);
        if (p.rawDetails !== undefined) data.rawDetails = p.rawDetails == null ? null : typeof p.rawDetails === 'string' ? p.rawDetails : JSON.stringify(p.rawDetails);
        if (p.lastSyncedAt !== undefined) data.lastSyncedAt = p.lastSyncedAt ? new Date(text(p.lastSyncedAt, 40)) : null;
        if (!/^[A-Z]{3}$/.test(data.currency)) throw new MobileError('Use a three-letter currency code.');
        if (old?.provider && p.provider !== null && p.balance !== undefined) data.balance = money(p.balance, true);
        if (old && old.currency !== data.currency) throw new MobileError('Existing account currency cannot change.');
        await db.financialAccount.upsert({ where: { id }, create: { id, userId, balance: money(p.balance || 0,true), ...data }, update: data });
      } return { id };
    }
    if (action === 'upsertCategory' || action === 'deleteCategory') {
      const cid = p.id ? id : `u-${userId}-${randomUUID()}`;
      if (!cid.startsWith(`u-${userId}-`)) throw new MobileError('Shared categories are read-only.');
      if (action === 'deleteCategory') {
        if (await db.transaction.count({ where: { categoryId: cid } }) || await db.budget.count({ where: { categoryId: cid } })) throw new MobileError('This category is in use.');
        await db.category.deleteMany({ where: { id: cid } });
      } else await db.category.upsert({ where: { id: cid }, create: { id: cid, name: text(p.name), type: choice(p.type,['expense','income']), icon: text(p.icon || 'category',60), color: '#53796A', is_default: false }, update: { name: text(p.name), icon: text(p.icon || 'category',60) } });
      return { id: cid };
    }
    if (action === 'updateSettings') {
      if (typeof p.isAmountHidden === 'boolean') {
        await db.systemSetting.upsert({
          where: { key: `user:${userId}:hide_amount` },
          create: { key: `user:${userId}:hide_amount`, value: String(p.isAmountHidden) },
          update: { value: String(p.isAmountHidden) },
        });
      }
      if (p.currency || p.dateSystem) {
        const data = {
          ...(p.currency ? { currency: text(p.currency, 3).toUpperCase() } : {}),
          ...(p.dateSystem ? { dateSystem: choice(p.dateSystem, ['AD', 'BS']) } : {}),
        };
        await db.userSettings.upsert({
          where: { userId },
          create: { userId, currency: data.currency || 'NPR', dateSystem: data.dateSystem || 'BS' },
          update: data,
        });
      }
      return {};
    }
    if (action === 'upsertBudget' || action === 'deleteBudget') {
      const old = await db.budget.findUnique({ where: { id } });
      if (old && old.userId !== userId) throw new MobileError('Budget not found.',404);
      if (action === 'deleteBudget') await db.budget.deleteMany({ where: { id,userId } });
      else {
        const categoryId = text(p.categoryId);
        if (!await db.category.count({ where: { id: categoryId, OR: [{ is_default: true },{ id: { startsWith: `u-${userId}-` } }] } })) throw new MobileError('Category not found.');
        const data = { userId,categoryId,amount_limit: money(p.amount_limit),period: choice(p.period,['monthly','weekly','yearly']) };
        await db.budget.upsert({ where: { id },create: { id,...data },update: data });
      } return { id };
    }
    if (action === 'upsertBill' || action === 'deleteBill') {
      const old = await db.bill.findUnique({ where: { id } });
      if (old && old.userId !== userId) throw new MobileError('Bill not found.',404);
      if (action === 'deleteBill') await db.bill.deleteMany({ where: { id,userId } });
      else {
        const billType = p.type ? choice(p.type, ['nea', 'worldlink', 'custom']) : (old?.type || 'custom');
        const data: any = { name: text(p.name), type: billType, amount: money(p.amount,true), dueDate: p.dueDate ? new Date(date(String(p.dueDate).slice(0, 10))) : null, status: choice(p.status || 'pending',['pending','paid']) };
        if (p.provider !== undefined) data.provider = optional(p.provider, 100);
        if (p.customerName !== undefined) data.customerName = optional(p.customerName, 200);
        if (p.credentials !== undefined) data.credentials = p.credentials;
        await db.bill.upsert({ where: { id }, create: { id, userId, ...data }, update: data });
      } return { id };
    }
    if (action === 'repayLoan') {
      const loanId = text(p.loanId);
      const old = await db.loan.findFirst({ where: { id: loanId, userId } });
      if (!old) throw new MobileError('Loan not found.', 404);
      if (await db.transaction.count({ where: { id, userId } })) return { id };
      const amount = money(p.amount), day = date(p.date);
      if (amount > old.balance) throw new MobileError('Repayment exceeds the remaining balance.');
      const a = p.accountId ? await account(p.accountId) : null;
      const type = old.direction === 'lent' ? 'income' : 'expense';
      if (a && p.recordTransaction === true) {
        const categoryId = `u-${userId}-loan-${type}`;
        await db.category.upsert({ where: { id: categoryId }, create: { id: categoryId, name: 'Loan repayment', type, icon: 'handshake', color: '#53796A', is_default: false }, update: {} });
        await db.transaction.create({ data: { id, userId, accountId: a.id, categoryId, title: `Loan repayment: ${old.person_name}`, type, status: 'paid', amount, date: day, note: `Loan: ${loanId}` } });
      }
      if (a && !a.provider && p.updateAccountBalance === true) await db.financialAccount.update({ where: { id: a.id }, data: { balance: { increment: contribution(type, 'paid', amount) } } });
      const balance = Math.round((old.balance - amount) * 100) / 100;
      await db.loan.update({ where: { id: loanId }, data: { balance, is_settled: balance === 0, settled_date: balance === 0 ? day : null } });
      return { id };
    }
    if (action === 'upsertLoan' || action === 'deleteLoan') {
      const old = await db.loan.findUnique({ where: { id } });
      if (old && old.userId !== userId) throw new MobileError('Loan not found.',404);
      if (action === 'deleteLoan') await db.loan.deleteMany({ where: { id,userId } });
      else {
        const balance = money(p.balance,true), amount = money(p.amount);
        if (balance > amount) throw new MobileError('Remaining balance cannot exceed the original amount.');
        const a = p.account_id ? await account(p.account_id) : null;
        const data = { userId,person_name:text(p.person_name),direction:choice(p.direction,['lent','borrowed']),amount,balance,description:optional(p.description),due_date:p.due_date?date(p.due_date):null,is_settled:balance===0, account_id: a?.id ?? null, settled_date: balance === 0 ? (old?.settled_date || new Date().toISOString().slice(0,10)) : null };
        await db.loan.upsert({ where:{id},create:{id,...data},update:data });
        if (!old && a) {
          const type = data.direction === 'lent' ? 'expense' : 'income';
          if (p.recordTransaction === true) {
            const categoryId = `u-${userId}-loan-${type}`;
            await db.category.upsert({ where: { id: categoryId }, create: { id: categoryId, name: 'Loans', type, icon: 'handshake', color: '#53796A', is_default: false }, update: {} });
            await db.transaction.create({ data: { id: `${id}-opening`, userId, accountId: a.id, categoryId, title: `Loan: ${data.person_name}`, type, status: 'paid', amount, date: new Date().toISOString().slice(0,10) } });
          }
          if (!a.provider && p.updateAccountBalance === true) await db.financialAccount.update({ where: { id: a.id }, data: { balance: { increment: contribution(type, 'paid', amount) } } });
        }
      } return {id};
    }
    if (action === 'upsertSavingsGoal' || action === 'deleteSavingsGoal') {
      const old = await db.savingsGoal.findUnique({ where:{id} });
      if (old && old.userId !== userId) throw new MobileError('Goal not found.',404);
      if (action === 'deleteSavingsGoal') await db.savingsGoal.deleteMany({where:{id,userId}});
      else {
        const data = {userId,name:text(p.name),target_amount:money(p.target_amount),current_amount:money(p.current_amount,true),deadline:date(p.deadline),color:'#53796A',icon:'savings'};
        await db.savingsGoal.upsert({where:{id},create:{id,...data},update:data});
      } return {id};
    }
    if (action === 'confirmRecurring') {
      const txId = text(p.transactionId || p.id);
      await db.transaction.update({ where: { id: txId, userId }, data: { status: 'paid' } });
      if (p.notificationId) {
        await db.notification.updateMany({ where: { id: text(p.notificationId), userId }, data: { status: 'read', read_at: new Date() } });
      }
      return { id: txId, status: 'paid' };
    }
    if (action === 'declineRecurring') {
      const txId = text(p.transactionId || p.id);
      await db.transaction.update({ where: { id: txId, userId }, data: { status: 'declined' } });
      if (p.notificationId) {
        await db.notification.updateMany({ where: { id: text(p.notificationId), userId }, data: { status: 'read', read_at: new Date() } });
      }
      return { id: txId, status: 'declined' };
    }
    if (action === 'markNotificationRead') {
      const nId = text(p.id);
      await db.notification.updateMany({ where: { id: nId, userId }, data: { status: 'read', read_at: new Date() } });
      return { id: nId };
    }
    if (action === 'markAllNotificationsRead') {
      await db.notification.updateMany({ where: { userId, status: 'unread' }, data: { status: 'read', read_at: new Date() } });
      return { success: true };
    }
    if (action === 'deleteNotification') {
      const nId = text(p.id);
      await db.notification.deleteMany({ where: { id: nId, userId } });
      return { id: nId };
    }
    throw new MobileError('This operation is not supported.');
  }, { isolationLevel: 'Serializable' });
}


