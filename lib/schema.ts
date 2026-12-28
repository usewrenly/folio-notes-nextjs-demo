import { pgTable, uuid, varchar, text, timestamp, index } from 'drizzle-orm/pg-core';
export const users = pgTable('users', {
 id: uuid('id').primaryKey(), email: varchar('email', { length: 254 }).notNull().unique(), passwordHash: text('password_hash').notNull(), createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull()
});
export const sessions = pgTable('sessions', {
 tokenHash: varchar('token_hash', { length: 64 }).primaryKey(), userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }), expiresAt: timestamp('expires_at', { withTimezone: true }).notNull()
}, t => [index('sessions_user_idx').on(t.userId)]);
export const notes = pgTable('notes', {
 id: uuid('id').primaryKey(), userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }), title: varchar('title', { length: 160 }).notNull(), body: text('body').notNull().default(''), createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(), updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow()
}, t => [index('notes_owner_updated_idx').on(t.userId, t.updatedAt)]);
