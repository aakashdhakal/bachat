import { auth } from '@/auth';
import { SignJWT, jwtVerify } from 'jose';
import { resolveMobileSession } from '@/lib/server/mobile-session';

const JWT_SECRET_STRING = process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET || 'bachat-secret-key-default-2026-secure';
const JWT_SECRET = new TextEncoder().encode(JWT_SECRET_STRING);

export interface JwtPayload {
  id: string;
  email: string;
  name?: string | null;
  role?: string | null;
}

export interface AuthSessionUser {
  id: string;
  email?: string | null;
  name?: string | null;
  role?: string | null;
}

export interface AuthSessionResult {
  user: AuthSessionUser;
}

/**
 * Signs a JWT token for mobile app authentication (valid for 30 days).
 */
export async function signJwtToken(payload: JwtPayload): Promise<string> {
  return await new SignJWT({ ...payload })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('30d')
    .sign(JWT_SECRET);
}

/**
 * Verifies a JWT token and returns the payload or null.
 */
export async function verifyJwtToken(token: string): Promise<JwtPayload | null> {
  try {
    const { payload } = await jwtVerify(token, JWT_SECRET);
    if (!payload || !payload.id) {
      return null;
    }
    return {
      id: payload.id as string,
      email: (payload.email as string) || '',
      name: (payload.name as string) || null,
      role: (payload.role as string) || null,
    };
  } catch (err) {
    return null;
  }
}

/**
 * Universal auth session resolver.
 * 1. Checks Bearer JWT in the Authorization header (used by Mobile app).
 * 2. Falls back to NextAuth cookie-based session via auth() (used by Web app).
 */
export async function getAuthSession(request?: Request): Promise<AuthSessionResult | null> {
  // 1. Check Bearer token from Request Authorization header (Mobile App)
  if (request) {
    const authHeader = request.headers.get('authorization') || request.headers.get('Authorization');
    if (authHeader && authHeader.toLowerCase().startsWith('bearer ')) {
      const token = authHeader.substring(7).trim();
      if (token.startsWith('bm_')) {
        const user = await resolveMobileSession(token);
        return user ? { user } : null;
      }
      if (token) {
        const decoded = await verifyJwtToken(token);
        if (decoded && decoded.id) {
          return {
            user: {
              id: decoded.id,
              email: decoded.email,
              name: decoded.name,
              role: decoded.role,
            }
          };
        }
      }
      return null;
    }
  }

  // 2. Fallback to NextAuth cookie session (Web App)
  try {
    const session = await auth();
    if (session?.user?.id) {
      return {
        user: {
          id: session.user.id,
          email: session.user.email,
          name: session.user.name,
          role: (session.user as any).role,
        }
      };
    }
  } catch (err) {
    console.error('[getAuthSession] NextAuth auth() error:', err);
  }

  return null;
}
