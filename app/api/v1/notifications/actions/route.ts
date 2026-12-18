import { NextResponse } from 'next/server';
import { getAuthSession } from '@/lib/auth-helpers';
import {
  confirmRecurringTransaction,
  declineRecurringTransaction,
} from '@/lib/server/notifications-service';

export async function POST(request: Request) {
  try {
    const session = await getAuthSession(request);
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const userId = session.user.id;
    const { action, transactionId, notificationId } = await request.json();

    if (!transactionId) {
      return NextResponse.json(
        { error: 'transactionId is required' },
        { status: 400 }
      );
    }

    if (action === 'confirm') {
      const updatedTx = await confirmRecurringTransaction(
        userId,
        transactionId,
        notificationId
      );
      return NextResponse.json({
        success: true,
        message: 'Transaction confirmed and marked as paid.',
        transaction: updatedTx,
      });
    }

    if (action === 'decline') {
      const updatedTx = await declineRecurringTransaction(
        userId,
        transactionId,
        notificationId
      );
      return NextResponse.json({
        success: true,
        message: 'Transaction declined and skipped for this period.',
        transaction: updatedTx,
      });
    }

    return NextResponse.json(
      { error: 'Invalid action. Expected "confirm" or "decline".' },
      { status: 400 }
    );
  } catch (err: any) {
    console.error('[Notification Action Error]:', err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
