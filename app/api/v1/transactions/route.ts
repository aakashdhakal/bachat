import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getAuthSession } from '@/lib/auth-helpers';
import { mobileTransactions } from '@/lib/server/mobile-read';
import { mobileResponse } from '@/lib/server/mobile-response';

export async function GET(request: Request) {
  try {
    const session = await getAuthSession(request);
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    if (searchParams.get('mobile') === '1') return mobileResponse(() => mobileTransactions(session.user.id, searchParams));
    const type = searchParams.get('type');
    const limit = parseInt(searchParams.get('limit') || '50');

    const status = searchParams.get('status');
    const transactions = await prisma.transaction.findMany({
      where: {
        userId: session.user.id,
        ...(type ? { type } : {}),
        status: status ? status : { not: 'declined' },
      },
      orderBy: { date: 'desc' },
      take: limit,
      include: {
        account: true,
        category: true,
      }
    });

    return NextResponse.json({
      source: 'prisma',
      count: transactions.length,
      transactions,
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const session = await getAuthSession(request);
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const {
      title,
      amount,
      type,
      accountId,
      categoryId,
      date,
      note,
      status,
      is_recurring,
      recurring_period,
      receipt_url,
      vendor_name,
      service_category,
      merchant_txn_id,
      bill_id
    } = body;

    if (!title || amount === undefined || !type || !accountId || !categoryId) {
      return NextResponse.json(
        { error: 'Missing required fields' },
        { status: 400 }
      );
    }

    const transaction = await prisma.transaction.create({
      data: {
        title,
        amount: parseFloat(amount),
        type,
        accountId,
        categoryId,
        date: date || new Date().toISOString().split('T')[0],
        note: note || '',
        status: status || 'paid',
        is_recurring: Boolean(is_recurring),
        recurring_period: recurring_period || null,
        receipt_url: receipt_url || null,
        vendor_name: vendor_name || null,
        service_category: service_category || null,
        merchant_txn_id: merchant_txn_id || null,
        bill_id: bill_id || null,
        userId: session.user.id
      }
    });

    return NextResponse.json({ message: 'Transaction created successfully', transaction });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
