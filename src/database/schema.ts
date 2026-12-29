// The tables of Techie. After a change here, `npm run db:generate` writes the migration to review.
import { sql } from 'drizzle-orm';
import { boolean, check, date, index, integer, pgTable, text, time, timestamp, uniqueIndex, type AnyPgColumn } from 'drizzle-orm/pg-core';
import { dayOrNightChoices } from '../rules/day-or-night.ts';
import { languages } from '../rules/language.ts';
import { categories, modes, statuses } from '../rules/opportunity.ts';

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
    dayOrNight: text('day_or_night', { enum: dayOrNightChoices }).notNull().default('by-view'),
    /** The zones of a device that the person did not want instead of `timeZone`. */
    declinedTimeZones: text('declined_time_zones').array().notNull().default([]),
    /** The last time that the person used Techie, give or take an hour: see `noteUse`. */
    lastUsedAt: moment('last_used_at').notNull().defaultNow(),
    /** When the email left that says the account is going to be deleted, if nobody has used it since. */
    warnedAt: moment('warned_at'),
    /** The day of `runningDays` when it left. */
    warnedOnDay: integer('warned_on_day'),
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
 * What Better Auth calls an account: a service that a person also signs in with. Today only Google, where
 * `accountId` is its `sub`. The tokens stay empty, because Techie does not use them.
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

/** What describes an Opportunity, which its Post has too. */
const content = () => ({
  title: text('title').notNull(),
  // The Application Window.
  opensOn: date('opens_on'),
  opensTime: time('opens_time'),
  opensTimeZone: text('opens_time_zone'),
  closesOn: date('closes_on'),
  closesTime: time('closes_time'),
  closesTimeZone: text('closes_time_zone'),
  // The Event.
  startsOn: date('starts_on'),
  startsTime: time('starts_time'),
  startsTimeZone: text('starts_time_zone'),
  endsOn: date('ends_on'),
  endsTime: time('ends_time'),
  endsTimeZone: text('ends_time_zone'),
  link: text('link'),
  category: text('category', { enum: categories }),
  mode: text('mode', { enum: modes }),
  place: text('place'),
  description: text('description'),
});

type Content = Record<keyof ReturnType<typeof content>, AnyPgColumn>;

const contentChecks = (name: string, table: Content) => [
  check(`${name}_has_a_part`, sql`${table.closesOn} is not null or ${table.startsOn} is not null`),
  check(`${name}_window_closes`, sql`${table.opensOn} is null or ${table.closesOn} is not null`),
  check(`${name}_event_starts`, sql`${table.endsOn} is null or ${table.startsOn} is not null`),
  // A date has a time and its zone, or neither.
  check(`${name}_opens_time`, sql`num_nonnulls(${table.opensTime}, ${table.opensTimeZone}) = 0 or num_nonnulls(${table.opensOn}, ${table.opensTime}, ${table.opensTimeZone}) = 3`),
  check(`${name}_closes_time`, sql`num_nonnulls(${table.closesTime}, ${table.closesTimeZone}) = 0 or num_nonnulls(${table.closesOn}, ${table.closesTime}, ${table.closesTimeZone}) = 3`),
  check(`${name}_starts_time`, sql`num_nonnulls(${table.startsTime}, ${table.startsTimeZone}) = 0 or num_nonnulls(${table.startsOn}, ${table.startsTime}, ${table.startsTimeZone}) = 3`),
  check(`${name}_ends_time`, sql`num_nonnulls(${table.endsTime}, ${table.endsTimeZone}) = 0 or num_nonnulls(${table.endsOn}, ${table.endsTime}, ${table.endsTimeZone}) = 3`),
];

/** The day by which a Post passes, as it is written: the one that `standingOfPost` looks at. */
export const lastDayOf = (table: Content) => sql`(coalesce(${table.closesOn}, ${table.endsOn}, ${table.startsOn}))`;

/**
 * Something a person may want to apply to or attend. Its Next Date, and whether it is Urgent or has Passed,
 * are worked out each time and never kept here.
 */
export const opportunity = pgTable(
  'opportunity',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    status: text('status', { enum: statuses }).notNull(),
    ...content(),
    createdAt: moment('created_at').notNull(),
    updatedAt: moment('updated_at').notNull(),
  },
  (table) => [
    index('opportunity_user_id').on(table.userId),
    ...contentChecks('opportunity', table),
  ],
);

/**
 * A copy of an Opportunity that its person has published in the Feed. It never has its Status. Whether it has
 * Passed depends on who looks, so it is not kept here.
 */
export const post = pgTable(
  'post',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    /** Only its author ever knows which one it is. The Post stays without it. */
    opportunityId: text('opportunity_id').references(() => opportunity.id, { onDelete: 'set null' }),
    ...content(),
    /** What `comparableLink` makes of the link, to find the Posts that have the same one. */
    comparableLink: text('comparable_link'),
    publishedAt: moment('published_at').notNull(),
  },
  (table) => [
    uniqueIndex('post_opportunity_unique').on(table.opportunityId),
    index('post_user_id').on(table.userId, table.publishedAt),
    index('post_published_at').on(table.publishedAt, table.id),
    index('post_last_day').on(lastDayOf(table)),
    // A link can be too long for the usual kind of index.
    index('post_comparable_link').using('hash', table.comparableLink),
    ...contentChecks('post', table),
  ],
);

/** Each email sent in the last day, whatever it says, because the server only accepts so many. It never says to whom. */
export const sentEmail = pgTable(
  'sent_email',
  {
    id: integer('id').primaryKey().generatedAlwaysAsIdentity(),
    kind: text('kind', { enum: ['code', 'almost-out', 'unused-account'] }).notNull(),
    sentAt: moment('sent_at').notNull(),
  },
  (table) => [index('sent_email_sent_at').on(table.sentAt)],
);

/**
 * How many days Techie has been running, in a single row. A date can be wrong, because the clock of the computer
 * jumps or because it was off meanwhile. This number only goes up after a day of work: see `startDay`.
 */
export const runningDays = pgTable(
  'running_days',
  {
    id: integer('id').primaryKey().default(1),
    days: integer('days').notNull(),
    countedAt: moment('counted_at').notNull(),
  },
  (table) => [check('running_days_one_row', sql`${table.id} = 1`)],
);
