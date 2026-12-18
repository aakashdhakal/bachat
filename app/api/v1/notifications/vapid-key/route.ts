import { NextResponse } from 'next/server';
import { getVapidPublicKey } from '@/lib/server/push-service';

export async function GET() {
  const publicKey = getVapidPublicKey();
  return NextResponse.json({ publicKey });
}
