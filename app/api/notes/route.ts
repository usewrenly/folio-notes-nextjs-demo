import { randomUUID } from 'node:crypto';
import { and, desc, eq } from 'drizzle-orm';
import { db } from '../../../lib/db';
import { notes } from '../../../lib/schema';
import { currentUser, failure, sameOrigin } from '../../../lib/auth';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
const fields = { id: notes.id, title: notes.title, body: notes.body, createdAt: notes.createdAt, updatedAt: notes.updatedAt };
export async function GET() {
 try { const user = await currentUser(); if (!user) return failure('Please sign in again.', 401); return Response.json({ notes: await db.select(fields).from(notes).where(eq(notes.userId, user.id)).orderBy(desc(notes.updatedAt)) }, { headers: { 'Cache-Control': 'no-store' } }); }
 catch { return failure('Could not load your notes. Please retry.', 503); }
}
async function mutate(request: Request) {
 if (!sameOrigin(request)) return failure('Invalid request origin.', 403);
 try {
  const user = await currentUser(); if (!user) return failure('Please sign in again.', 401);
  const data: unknown = await request.json(); if (!data || typeof data !== 'object') return failure('Invalid note.');
  const { id, title, body } = data as Record<string, unknown>;
  if (request.method !== 'POST' && (typeof id !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id))) return failure('Invalid note ID.');
  if (request.method === 'DELETE') {
   const rows = await db.delete(notes).where(and(eq(notes.id, id as string), eq(notes.userId, user.id))).returning({ id: notes.id });
   return rows.length ? Response.json({ ok: true }) : failure('Note not found.', 404);
  }
  if (typeof title !== 'string' || !title.trim() || title.trim().length > 160 || typeof body !== 'string' || body.length > 100000) return failure('Add a title up to 160 characters and a body up to 100,000 characters.');
  const rows = request.method === 'POST'
   ? await db.insert(notes).values({ id: randomUUID(), userId: user.id, title: title.trim(), body }).returning(fields)
   : await db.update(notes).set({ title: title.trim(), body, updatedAt: new Date() }).where(and(eq(notes.id, id as string), eq(notes.userId, user.id))).returning(fields);
  return rows[0] ? Response.json({ note: rows[0] }) : failure('Note not found.', 404);
 } catch { return failure('Could not save your changes. Please retry.', 503); }
}
export const POST = mutate;
export const PATCH = mutate;
export const DELETE = mutate;
