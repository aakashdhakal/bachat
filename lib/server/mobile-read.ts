import { prisma } from '@/lib/prisma';
import { Prisma } from '@prisma/client';
import { date, choice, money, pageLimit, MobileError } from './mobile-validation';
import { checkAndGenerateNotifications } from './notifications-service';
import { containsInsensitive } from "@/lib/db-provider";

export const accountSelect = { id: true, name: true, type: true, balance: true, currency: true, color: true, icon: true, account_number: true, provider: true, lastSyncedAt: true, deviceId: true, idx: true, rawDetails: true } as const;
export const txInclude = { account: { select: accountSelect }, category: true } as const;

export async function mobileTransactions(userId: string, p: URLSearchParams) {
  const limit = pageLimit(p.get('limit'));
  const sort = p.get('sort') === 'oldest' ? 'asc' : 'desc';
  const where: Prisma.TransactionWhereInput = { userId, status: { not: 'declined' } };
  for (const key of ['accountId','categoryId','id'] as const) if (p.get(key)) where[key] = p.get(key)!;
  if (p.get('type')) where.type = choice(p.get('type'), ['income','expense','transfer']);
  if (p.get('status')) where.status = choice(p.get('status'), ['paid','pending','overdue']);
  if (p.get('recurring') === 'true') where.is_recurring = true;
  if (p.get('from') || p.get('to')) where.date = { ...(p.get('from') ? { gte: date(p.get('from')) } : {}), ...(p.get('to') ? { lte: date(p.get('to')) } : {}) };
  if (p.get('min') || p.get('max')) where.amount = { ...(p.get('min') ? { gte: money(p.get('min'), true) } : {}), ...(p.get('max') ? { lte: money(p.get('max'), true) } : {}) };
  const q = p.get('q')?.trim().slice(0, 200);
  if (q) where.OR = ['title','vendor_name','note','merchant_txn_id'].map(k => ({ [k]: containsInsensitive(q) }));
  if (p.get('cursor')) {
    try {
      const c = JSON.parse(Buffer.from(p.get('cursor')!, 'base64url').toString());
      date(c.date);
      if (typeof c.id !== 'string' || c.id.length > 200) throw new Error();
      const op = sort === 'desc' ? 'lt' : 'gt';
      where.AND = [{ OR: [{ date: { [op]: c.date } }, { date: c.date, id: { [op]: c.id } }] }];
    } catch { throw new MobileError('Invalid page cursor.'); }
  }
  const rows = await prisma.transaction.findMany({ where, include: txInclude, orderBy: [{ date: sort }, { id: sort }], take: limit + 1 });
  const transactions = rows.slice(0, limit);
  const last = transactions.at(-1);
  return { transactions, nextCursor: rows.length > limit && last ? Buffer.from(JSON.stringify({ date: last.date, id: last.id })).toString('base64url') : null };
}

export async function mobileOverview(userId: string, p: URLSearchParams) {
  await checkAndGenerateNotifications(userId);
  const now = new Date();
  const from = date(p.get('from') || `${now.toISOString().slice(0,7)}-01`);
  const to = date(p.get('to') || now.toISOString().slice(0,10));
  const [accounts, categories, budgets, bills, settings, loans, savingsGoals, user, notifications, hideAmountSetting] = await Promise.all([
    prisma.financialAccount.findMany({ where: { userId }, select: accountSelect, orderBy: { created_at: 'asc' } }),
    prisma.category.findMany({ where: { OR: [{ is_default: true }, { id: { startsWith: `u-${userId}-` } }] }, orderBy: { name: 'asc' } }),
    prisma.budget.findMany({ where: { userId }, take: 200 }),
    prisma.bill.findMany({ where: { userId }, orderBy: { dueDate: 'asc' }, take: 200 }),
    prisma.userSettings.findUnique({ where: { userId } }),
    prisma.loan.findMany({ where: { userId }, take: 200 }),
    prisma.savingsGoal.findMany({ where: { userId }, take: 200 }),
    prisma.user.findUnique({ where: { id: userId }, select: { name: true, email: true, phone: true } }),
    prisma.notification.findMany({ where: { userId, status: { not: 'archived' } }, orderBy: { created_at: 'desc' }, take: 50 }),
    prisma.systemSetting.findUnique({ where: { key: `user:${userId}:hide_amount` } }).catch(() => null),
  ]);
  const financialWhere: Prisma.TransactionWhereInput = { userId, status: 'paid', type: { in: ['income','expense','transfer'] }, NOT: { categoryId: { contains: 'self-transfer' } }, OR: [{ service_category: null }, { service_category: { not: 'Account Transfer' } }], category: { NOT: { name: containsInsensitive('self transfer') } } };
  const groups = await prisma.transaction.groupBy({ by: ['accountId','type','categoryId'], where: { ...financialWhere, date: { gte: from, lte: to } }, _sum: { amount: true } });
  const summary = accounts.reduce<Record<string, { balance: number; income: number; expense: number }>>((out, a) => { out[a.currency] ??= { balance: 0, income: 0, expense: 0 }; out[a.currency].balance += a.balance; return out; }, {});
  const breakdown: Record<string, { categoryId: string; currency: string; amount: number }> = {};
  for (const g of groups) {
    const currency = accounts.find(a => a.id === g.accountId)?.currency;
    if (!currency) continue;
    const amount = g._sum.amount || 0;
    const isInc = g.type === 'income' || (g.type === 'transfer' && (g.categoryId === 'cat-20' || categories.find(c => c.id === g.categoryId)?.type === 'income'));
    if (isInc) summary[currency].income += amount;
    else { summary[currency].expense += amount; const key = `${currency}:${g.categoryId}`; breakdown[key] ??= { categoryId: g.categoryId, currency, amount: 0 }; breakdown[key].amount += amount; }
  }
  const currency = settings?.currency || 'NPR';
  const budgetProgress = await Promise.all(budgets.map(async budget => {
    const end = new Date(`${to}T00:00:00Z`), start = new Date(end);
    if (budget.period === 'yearly') { start.setUTCMonth(0,1); }
    else if (budget.period === 'weekly') { start.setUTCDate(start.getUTCDate() - (start.getUTCDay()+6)%7); }
    else { start.setUTCDate(1); }
    const sum = await prisma.transaction.aggregate({where:{...financialWhere,OR: [{type:'expense'},{type:'transfer',categoryId:{not:'cat-20'}}],categoryId:budget.categoryId,account:{currency},date:{gte:start.toISOString().slice(0,10),lte:to}},_sum:{amount:true}});
    return {...budget,spent:sum._sum.amount||0,currency};
  }));
  const [recent, recurringTransactions] = await Promise.all([
    prisma.transaction.findMany({where:{userId,status:{not:'declined'}},include:txInclude,orderBy:[{date:'desc'},{id:'desc'}],take:5}),
    prisma.transaction.findMany({where:{userId,is_recurring:true,status:{not:'declined'}},include:txInclude,orderBy:[{date:'desc'},{id:'desc'}]}),
  ]);
  const mergedSettings = settings || hideAmountSetting
    ? { currency: settings?.currency || 'NPR', dateSystem: settings?.dateSystem || 'BS', ...(settings || {}), ...(hideAmountSetting ? { isAmountHidden: hideAmountSetting.value === 'true' } : {}) }
    : null;
  return { accounts, categories, budgets:budgetProgress, bills, settings: mergedSettings, loans, savingsGoals, user, summary, recent, recurringTransactions, notifications, breakdown: Object.values(breakdown).sort((a,b) => b.amount-a.amount), period: { from, to } };
}
