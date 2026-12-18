import { prisma } from '@/lib/prisma';
import { choice, date, money, text, MobileError } from './mobile-validation';

export async function importMobileTransactions(userId: string, body: Record<string, unknown>) {
  const accountId = text(body.accountId);
  if (!Array.isArray(body.transactions) || !body.transactions.length || body.transactions.length > 2000) throw new MobileError('Choose between 1 and 2,000 transactions.');
  const rows = body.transactions.map(t => ({ title: text(t.title), amount: money(t.amount), type: choice(t.type, ['income','expense']), date: date(t.date), categoryId: text(t.categoryId) }));
  return prisma.$transaction(async db => {
    const account = await db.financialAccount.findFirst({ where: { id: accountId, userId } });
    if (!account) throw new MobileError('Account not found.',404);
    const categories = await db.category.findMany({ where: { OR: [{ is_default: true },{ id: { startsWith: `u-${userId}-` } }] } });
    for (const row of rows) if (!categories.some(c => c.id === row.categoryId && c.type === row.type)) throw new MobileError('Choose a matching category for every transaction.');
    const dates = rows.map(t => t.date).sort();
    const existing = await db.transaction.findMany({ where: { userId, accountId, date: { gte: dates[0], lte: dates.at(-1) } } });
    const key = (t: { date: string; amount: number; type: string; title: string }) => JSON.stringify([t.date,t.amount.toFixed(2),t.type,t.title.trim().toLowerCase()]);
    const seen = new Set(existing.map(key));
    const fresh = rows.filter(t => { const k = key(t); if (seen.has(k)) return false; seen.add(k); return true; });
    if (fresh.length) {
      await db.transaction.createMany({ data: fresh.map(t => ({ ...t, userId, accountId, status: 'paid', is_recurring: false })) });
      if (!account.provider) await db.financialAccount.update({ where: { id: accountId }, data: { balance: { increment: fresh.reduce((sum,t) => sum + (t.type === 'income' ? t.amount : -t.amount),0) } } });
    }
    return { success: true, importedCount: fresh.length, duplicateCount: rows.length - fresh.length };
  }, { isolationLevel: 'Serializable' });
}
