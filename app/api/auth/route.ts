import { randomBytes, randomUUID } from 'node:crypto';
import { cookies } from 'next/headers';
import { eq } from 'drizzle-orm';
import { db } from '../../../lib/db';
import { users, sessions } from '../../../lib/schema';
import { cookieName, currentUser, digest, failure, hashPassword, sameOrigin, verifyPassword } from '../../../lib/auth';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export async function GET() { try { return Response.json({ user: await currentUser() }, { headers: { 'Cache-Control': 'no-store' } }); } catch { return failure('Unable to connect. Please retry.', 503); } }
export async function POST(request: Request) {
 if (!sameOrigin(request)) return failure('Invalid request origin.', 403);
 try {
  const data: unknown = await request.json();
  if (!data || typeof data !== 'object') return failure('Invalid form.');
  const { email, password, mode } = data as Record<string, unknown>;
  if (typeof email !== 'string' || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || typeof password !== 'string' || password.length < 12 || password.length > 128 || (mode !== 'signup' && mode !== 'signin')) return failure('Use a valid email and a password of 12–128 characters.');
  const address = email.trim().toLowerCase();
  let user: { id: string; email: string };
  if (mode === 'signup') {
   const rows = await db.insert(users).values({ id: randomUUID(), email: address, passwordHash: await hashPassword(password) }).onConflictDoNothing().returning({ id: users.id, email: users.email });
   if (!rows[0]) return failure('Unable to create account. Try signing in or use another email.', 409);
   user = rows[0];
  } else {
   const [found] = await db.select().from(users).where(eq(users.email, address)).limit(1);
   const fallback = '00000000000000000000000000000000:' + '00'.repeat(64);
   const valid = await verifyPassword(password, found?.passwordHash ?? fallback);
   if (!found || !valid) return failure('Email or password is incorrect.', 401);
   user = { id: found.id, email: found.email };
  }
  const token = randomBytes(32).toString('hex');
  const expires = new Date(Date.now() + 7 * 86400000);
  await db.insert(sessions).values({ tokenHash: digest(token), userId: user.id, expiresAt: expires });
  (await cookies()).set(cookieName, token, { httpOnly: true, secure: (request.headers.get('x-forwarded-proto')?.split(',')[0]?.trim() ?? '') === 'https', sameSite: 'lax', path: '/', expires });
  return Response.json({ user });
 } catch { return failure('Unable to complete authentication. Please retry.', 503); }
}
export async function DELETE(request: Request) {
 if (!sameOrigin(request)) return failure('Invalid request origin.', 403);
 try {
  const jar = await cookies(); const token = jar.get(cookieName)?.value;
  if (token) await db.delete(sessions).where(eq(sessions.tokenHash, digest(token)));
  jar.delete(cookieName);
  return Response.json({ ok: true });
 } catch { return failure('Could not sign out. Please retry.', 503); }
}
