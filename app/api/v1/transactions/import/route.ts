import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getAuthSession } from '@/lib/auth-helpers';
import { importMobileTransactions } from '@/lib/server/mobile-import';
import { mobileResponse } from '@/lib/server/mobile-response';

export async function POST(request: Request) {
  try {
    const session = await getAuthSession(request);
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const userId = session.user.id;
    const body = await request.json();
    if (new URL(request.url).searchParams.get('mobile') === '1') return mobileResponse(() => importMobileTransactions(userId, body));
    const { transactions, accountId } = body;

    if (!transactions || !Array.isArray(transactions) || transactions.length === 0) {
      return NextResponse.json({ error: 'No transactions provided.' }, { status: 400 });
    }

    if (!accountId) {
      return NextResponse.json({ error: 'Account ID is required.' }, { status: 400 });
    }

    // Verify account ownership
    const account = await prisma.financialAccount.findUnique({
      where: { id: accountId }
    });

    if (!account || account.userId !== userId) {
      return NextResponse.json({ error: 'Account not found or unauthorized.' }, { status: 404 });
    }

    // Determine date range to fetch existing transactions for duplicate detection
    const dates = transactions.map(t => new Date(t.date).getTime()).filter(t => !isNaN(t));
    if (dates.length === 0) {
      return NextResponse.json({ error: 'Invalid dates in transactions.' }, { status: 400 });
    }

    const minDate = new Date(Math.min(...dates)).toISOString().split('T')[0];
    const maxDate = new Date(Math.max(...dates)).toISOString().split('T')[0];

    // Fetch existing transactions in this range for this account
    const existingTxs = await prisma.transaction.findMany({
      where: {
        userId,
        accountId,
        date: {
          gte: minDate,
          lte: maxDate
        }
      }
    });

    // Helper to check for duplicates
    // We consider it a duplicate if date, amount, type, and a closely matching title exist.
    const isDuplicate = (t: any) => {
      return existingTxs.some(ext => 
        ext.date === t.date &&
        Math.abs(ext.amount - t.amount) < 0.01 &&
        ext.type === t.type &&
        ext.title.toLowerCase().trim() === t.title.toLowerCase().trim()
      );
    };

    const newTransactions: any[] = [];
    let duplicateCount = 0;
    let netDelta = 0;

    for (const t of transactions) {
      if (isDuplicate(t)) {
        duplicateCount++;
      } else {
        newTransactions.push({
          userId,
          accountId,
          categoryId: t.categoryId,
          type: t.type,
          amount: t.amount,
          title: t.title,
          status: 'paid',
          date: t.date,
          is_recurring: false
        });
        
        if (t.type === 'income') {
          netDelta += t.amount;
        } else if (t.type === 'expense') {
          netDelta -= t.amount;
        }
      }
    }

    if (newTransactions.length > 0) {
      await prisma.$transaction(async (tx) => {
        // Bulk insert new transactions
        await tx.transaction.createMany({
          data: newTransactions
        });

        // Update account balance
        await tx.financialAccount.update({
          where: { id: accountId },
          data: { balance: { increment: netDelta } }
        });
      });
    }

    return NextResponse.json({ 
      success: true, 
      importedCount: newTransactions.length, 
      duplicateCount 
    });

  } catch (error: any) {
    console.error('Import error:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to import transactions.' },
      { status: 500 }
    );
  }
}
