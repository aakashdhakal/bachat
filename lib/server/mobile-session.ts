import { createHash, randomBytes } from 'node:crypto';
import { prisma } from '@/lib/prisma';

const digest = (token: string) => createHash('sha256').update(token).digest('hex');
export async function createMobileSession(userId: string) {
  const token = `bm_${randomBytes(32).toString('base64url')}`;
  const expires = new Date(Date.now() + 30 * 86400000);
  await prisma.session.create({ data: { userId, sessionToken: digest(token), expires } });
  return { token, expiresAt: expires.toISOString() };
}
export async function resolveMobileSession(token: string) {
  if (!/^bm_[A-Za-z0-9_-]{43}$/.test(token)) return null;
  const session = await prisma.session.findUnique({ where: { sessionToken: digest(token) }, include: { user: true } });
  if (!session || session.expires <= new Date()) return null;
  return { id: session.user.id, email: session.user.email || '', name: session.user.name, role: session.user.role };
}
export async function revokeMobileSession(token: string) {
  await prisma.session.deleteMany({ where: { sessionToken: digest(token) } });
}
