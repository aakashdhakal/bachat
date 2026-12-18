import { revokeMobileSession } from '@/lib/server/mobile-session';
export async function POST(request: Request) {
  const token = request.headers.get('authorization')?.replace(/^Bearer /i, '') || '';
  if (token.startsWith('bm_')) await revokeMobileSession(token);
  return Response.json({ success: true }, { headers: { 'Cache-Control': 'no-store' } });
}
