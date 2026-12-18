import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getAuthSession } from '@/lib/auth-helpers';

export async function GET(request: Request) {
  try {
    const session = await getAuthSession(request);
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const accounts = await prisma.financialAccount.findMany({
      where: { userId: session.user.id },
      orderBy: { created_at: 'asc' }
    });

    const totalBalance = accounts.reduce((sum: number, a: any) => sum + (parseFloat(a.balance) || 0), 0);

    return NextResponse.json({
      source: 'prisma',
      accounts,
      totalBalance,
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
    const { name, type, balance, currency, color, icon, account_number } = body;

    const account = await prisma.financialAccount.create({
      data: {
        userId: session.user.id,
        name,
        type,
        balance: parseFloat(balance) || 0,
        currency: currency || 'NPR',
        color: color || '#10b981',
        icon: icon || 'Landmark',
        account_number: account_number || null,
      }
    });

    return NextResponse.json({ message: 'Account created', account });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
