import { cookies } from 'next/headers';
import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { and, eq, gt } from 'drizzle-orm';
import { db } from './db';
import { sessions, users } from './schema';
export const cookieName = 'folio_session';
export const digest = (token: string) => createHash('sha256').update(token).digest('hex');
function derive(password: string, salt: string): Promise<Buffer> { return new Promise((resolve, reject) => scrypt(password, salt, 64, (error, key) => error ? reject(error) : resolve(key))); }
export async function hashPassword(password: string) { const salt = randomBytes(16).toString('hex'); return salt + ':' + (await derive(password, salt)).toString('hex'); }
export async function verifyPassword(password: string, stored: string) { const [salt, hash] = stored.split(':'); const key = await derive(password, salt); const expected = Buffer.from(hash, 'hex'); return expected.length === key.length && timingSafeEqual(key, expected); }
export async function currentUser() {
 const token = (await cookies()).get(cookieName)?.value;
 if (!token || !/^[a-f0-9]{64}$/.test(token)) return null;
 const [row] = await db.select({ id: users.id, email: users.email }).from(sessions).innerJoin(users, eq(sessions.userId, users.id)).where(and(eq(sessions.tokenHash, digest(token)), gt(sessions.expiresAt, new Date()))).limit(1);
 return row ?? null;
}
export function sameOrigin(request: Request) {
 const origin = request.headers.get('origin');
 const proto = request.headers.get('x-forwarded-proto')?.split(',')[0]?.trim() || new URL(request.url).protocol.slice(0, -1);
 const host = request.headers.get('x-forwarded-host')?.split(',')[0]?.trim() || request.headers.get('host');
 return Boolean(origin && host && origin === `${proto}://${host}`);
}
export function failure(message: string, status = 400) { return Response.json({ error: message }, { status, headers: { 'Cache-Control': 'no-store' } }); }
