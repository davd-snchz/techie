// The tables of Techie. After a change here, `npm run db:generate` writes the migration to review.
import { sql } from 'drizzle-orm';
import { boolean, index, integer, pgTable, text, timestamp, uniqueIndex } from 'drizzle-orm/pg-core';
import { languages } from '../rules/language.ts';

const moment = (name: string) => timestamp(name, { withTimezone: true });

// `user`, `session`, `account` and `verification` belong to Better Auth, which asks for these names and columns.

/** A person with an account. There is no row until they have given a Public Name and their age. */
export const user = pgTable(
  'user',
  {
    id: text('id').primaryKey(),
    publicName: text('public_name').notNull(),
    email: text('email').notNull().unique(),
    emailVerified: boolean('email_verified').notNull(),
    image: text('image'),
    language: text('language', { enum: languages }).notNull(),
    timeZone: text('time_zone').notNull(),
    createdAt: moment('created_at').notNull(),
    updatedAt: moment('updated_at').notNull(),
  },
  (table) => [
    // With the collation of Postgres itself, so that capitals are the same on every computer.
    uniqueIndex('user_public_name_unique').on(sql`lower(${table.publicName} collate "pg_c_utf8")`),
  ],
);

export const session = pgTable(
  'session',
  {
    id: text('id').primaryKey(),
    token: text('token').notNull().unique(),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    expiresAt: moment('expires_at').notNull(),
    ipAddress: text('ip_address'),
    userAgent: text('user_agent'),
    createdAt: moment('created_at').notNull(),
    updatedAt: moment('updated_at').notNull(),
  },
  (table) => [index('session_user_id').on(table.userId)],
);

/**
 * What Better Auth calls an account: a service, such as Google, that a person also signs in with. Nothing
 * writes here yet, but Better Auth does not start without it.
 */
export const account = pgTable(
  'account',
  {
    id: text('id').primaryKey(),
    providerId: text('provider_id').notNull(),
    accountId: text('account_id').notNull(),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    accessToken: text('access_token'),
    refreshToken: text('refresh_token'),
    idToken: text('id_token'),
    accessTokenExpiresAt: moment('access_token_expires_at'),
    refreshTokenExpiresAt: moment('refresh_token_expires_at'),
    scope: text('scope'),
    password: text('password'),
    createdAt: moment('created_at').notNull(),
    updatedAt: moment('updated_at').notNull(),
  },
  (table) => [
    index('account_user_id').on(table.userId),
    // Better Auth does not ask for it, and nothing else stops two people from sharing one.
    uniqueIndex('account_provider_unique').on(table.providerId, table.accountId),
  ],
);

/** What is waiting to be proved, such as a code. `identifier` and `value` are hashed. */
export const verification = pgTable(
  'verification',
  {
    id: text('id').primaryKey(),
    identifier: text('identifier').notNull(),
    value: text('value').notNull(),
    expiresAt: moment('expires_at').notNull(),
    createdAt: moment('created_at').notNull(),
    updatedAt: moment('updated_at').notNull(),
  },
  (table) => [index('verification_identifier').on(table.identifier)],
);

/** Each code asked for in the last day, once for each limit it counts in. `askedBy` is hashed: it says who shares it. */
export const codeRequest = pgTable(
  'code_request',
  {
    id: integer('id').primaryKey().generatedAlwaysAsIdentity(),
    askedBy: text('asked_by').notNull(),
    askedAt: moment('asked_at').notNull(),
  },
  (table) => [index('code_request_asked_by').on(table.askedBy, table.askedAt), index('code_request_asked_at').on(table.askedAt)],
);

/** Each email sent in the last day, whatever it says, because the server only accepts so many. It never says to whom. */
export const sentEmail = pgTable(
  'sent_email',
  {
    id: integer('id').primaryKey().generatedAlwaysAsIdentity(),
    kind: text('kind', { enum: ['code', 'almost-out'] }).notNull(),
    sentAt: moment('sent_at').notNull(),
  },
  (table) => [index('sent_email_sent_at').on(table.sentAt)],
);
