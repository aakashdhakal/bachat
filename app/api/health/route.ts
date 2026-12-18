import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    // Check database connectivity
    await prisma.$queryRaw`SELECT 1`;

    return NextResponse.json(
      {
        status: 'healthy',
        product: 'bachat',
        apiVersion: 1,
        capabilities: ['native-session', 'mobile-read', 'mobile-mutations', 'transaction-pages'],
        timestamp: new Date().toISOString(),
        database: 'connected',
        uptime: Math.floor(process.uptime()),
        version: process.env.npm_package_version || '0.1.0',
      },
      { status: 200 }
    );
  } catch (error: any) {
    console.error('Healthcheck database connection error:', error);
    return NextResponse.json(
      {
        status: 'unhealthy',
        timestamp: new Date().toISOString(),
        database: 'disconnected',
        error: error?.message || 'Database unavailable',
      },
      { status: 503 }
    );
  }
}
