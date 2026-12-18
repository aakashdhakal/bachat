import { getAuthSession } from '@/lib/auth-helpers';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
export async function GET(request: Request, { params }: { params: Promise<{ userId: string; file: string }> }) {
  const session = await getAuthSession(request);
  const { userId, file } = await params;
  if (!session || session.user.id !== userId) return Response.json({error:'Unauthorized'},{status:401});
  if (!/^[a-zA-Z0-9_-]+$/.test(userId) || !/^[a-f0-9-]{36}\.(jpg|png)$/.test(file)) return new Response(null,{status:404});
  try {
    const data = await readFile(join(process.cwd(),'private-receipts',userId,file));
    return new Response(data, { headers: { 'Content-Type':file.endsWith('.png')?'image/png':'image/jpeg','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff' } });
  } catch { return new Response(null,{status:404}); }
}
