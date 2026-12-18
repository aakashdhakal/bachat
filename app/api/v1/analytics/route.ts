import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getAuthSession } from '@/lib/auth-helpers';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET(request: Request) {
  try {
    const session = await getAuthSession(request);
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const userId = session.user.id;
    const [accounts, transactions, categories] = await Promise.all([
      prisma.financialAccount.findMany({ where: { userId } }),
      prisma.transaction.findMany({ where: { userId } }),
      prisma.category.findMany()
    ]);

    const isSelfTransfer = (t: any) => {
      const catId = (t.categoryId || '').toLowerCase();
      if (
        catId === 'cat-self-transfer-expense' ||
        catId === 'cat-self-transfer-income' ||
        catId.includes('self-transfer')
      ) {
        return true;
      }
      if (t.service_category === 'Account Transfer') {
        return true;
      }
      const cat = categories.find(c => c.id === t.categoryId);
      if (cat) {
        const catName = cat.name.toLowerCase();
        if (catName === 'self transfer' || catName.includes('self transfer')) return true;
      }
      return false;
    };

    const isIncomeTx = (t: any) => {
      if (isSelfTransfer(t)) return false;
      if (t.type === 'income') return true;
      if (t.type === 'transfer') {
        const cat = categories.find(c => c.id === t.categoryId);
        return cat?.type === 'income' || t.categoryId === 'cat-20';
      }
      return false;
    };

    const isExpenseTx = (t: any) => {
      if (isSelfTransfer(t)) return false;
      if (t.type === 'expense' || !t.type) return true;
      if (t.type === 'transfer') {
        const cat = categories.find(c => c.id === t.categoryId);
        return cat?.type !== 'income' && t.categoryId !== 'cat-20';
      }
      return false;
    };

    const totalBalance = accounts.reduce((sum, a) => sum + Number(a.balance || 0), 0);
    const monthlyIncome = transactions
      .filter(t => isIncomeTx(t))
      .reduce((sum, t) => sum + Number(t.amount || 0), 0);
    const monthlyExpenses = transactions
      .filter(t => isExpenseTx(t))
      .reduce((sum, t) => sum + Number(t.amount || 0), 0);

    const netSavings = monthlyIncome - monthlyExpenses;
    const savingsRate = monthlyIncome > 0 ? ((netSavings / monthlyIncome) * 100).toFixed(1) : 0;

    // Aggregate category expenses (including transfers, excluding self transfers)
    const catMap = new Map<string, number>();
    transactions.forEach(t => {
      if (isExpenseTx(t)) {
        const catId = t.categoryId || 'cat-16';
        catMap.set(catId, (catMap.get(catId) || 0) + Number(t.amount || 0));
      }
    });

    const topExpenseCategories = Array.from(catMap.entries())
      .map(([catId, amount]) => {
        const cat = categories.find(c => c.id === catId);
        return {
          categoryId: catId,
          name: cat?.name || catId,
          amount,
          color: cat?.color || '#64748b',
          icon: cat?.icon || 'Tag'
        };
      })
      .sort((a, b) => b.amount - a.amount);

    return NextResponse.json({
      summary: {
        totalBalance,
        monthlyIncome,
        monthlyExpenses,
        netSavings,
        savingsRate: Number(savingsRate),
        currency: 'NPR',
      },
      topExpenseCategories,
      aiInsight: 'Analytics populated from live database.'
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
