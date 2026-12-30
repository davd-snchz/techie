// The tables of Techie. After a change here, `npm run db:generate` writes the migration to review.
import { sql, type SQL } from 'drizzle-orm';
import { boolean, check, customType, date, index, integer, jsonb, pgTable, primaryKey, text, time, timestamp, uniqueIndex, type AnyPgColumn } from 'drizzle-orm/pg-core';
import { dayOrNightChoices } from '../rules/day-or-night.ts';
import { languages } from '../rules/language.ts';
import { aMarkInPostgres } from '../rules/marks.ts';
import { categories, modes, statuses } from '../rules/opportunity.ts';
import { reasons } from '../rules/report.ts';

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
    /** Until when the person has seen the Galaxy, on any device: what passes later falls into the Black Hole. */
    lastGalaxyVisitAt: moment('last_galaxy_visit_at'),
    /** When the email left that says the account is going to be deleted, if nobody has used it since. */
    warnedAt: moment('warned_at'),
    /** The day of `runningDays` when it left. */
    warnedOnDay: integer('warned_on_day'),
    /** Whether they are the Administrator. Only a command on the server changes it: see `setAdministrator`. */
    administrator: boolean('administrator').notNull().default(false),
    /** Since when the Administrator has it blocked, or nothing. Meanwhile its Posts are hidden: see `src/operations/block.ts`. */
    blockedAt: moment('blocked_at'),
    /** When the person closed the notice that says so. */
    blockReadAt: moment('block_read_at'),
    /** When the last summary of the Reports left for them, if they are the Administrator. */
    reportsSummaryAt: moment('reports_summary_at'),
    createdAt: moment('created_at').notNull(),
    updatedAt: moment('updated_at').notNull(),
  },
  (table) => [
    // With the collation of Postgres itself, so that capitals are the same on every computer.
    uniqueIndex('user_public_name_unique').on(sql`lower(${table.publicName} collate "pg_c_utf8")`),
    // The few that are blocked, which every page of the Feed leaves out.
    index('user_blocked').on(table.id).where(sql`${table.blockedAt} is not null`),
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

// From here to `oauthClientAssertion`, what a Connected AI needs. Better Auth asks for these names and columns too,
// and for many that Techie leaves empty.

/** The keys that sign the access of each Connected AI. The private one is encrypted. */
export const jwks = pgTable('jwks', {
  id: text('id').primaryKey(),
  publicKey: text('public_key').notNull(),
  privateKey: text('private_key').notNull(),
  createdAt: moment('created_at').notNull(),
  expiresAt: moment('expires_at'),
  alg: text('alg'),
  crv: text('crv'),
});

/**
 * A program that has asked to connect, such as Claude, and what it says about itself. It is the same row for
 * everyone who connects it, so it is of nobody: `userId` is always empty.
 */
export const oauthClient = pgTable('oauth_client', {
  id: text('id').primaryKey(),
  /** Random letters, or the address where the program describes itself. */
  clientId: text('client_id').notNull().unique(),
  clientSecret: text('client_secret'),
  clientDiscoveryId: text('client_discovery_id'),
  disabled: boolean('disabled').default(false),
  skipConsent: boolean('skip_consent'),
  enableEndSession: boolean('enable_end_session'),
  subjectType: text('subject_type'),
  scopes: text('scopes').array(),
  clientCredentialsScopes: text('client_credentials_scopes').array(),
  userId: text('user_id'),
  createdAt: moment('created_at').notNull(),
  updatedAt: moment('updated_at').notNull(),
  name: text('name'),
  uri: text('uri'),
  icon: text('icon'),
  contacts: text('contacts').array(),
  tos: text('tos'),
  policy: text('policy'),
  softwareId: text('software_id'),
  softwareVersion: text('software_version'),
  softwareStatement: text('software_statement'),
  redirectUris: text('redirect_uris').array().notNull(),
  postLogoutRedirectUris: text('post_logout_redirect_uris').array(),
  backchannelLogoutUri: text('backchannel_logout_uri'),
  backchannelLogoutSessionRequired: boolean('backchannel_logout_session_required'),
  tokenEndpointAuthMethod: text('token_endpoint_auth_method'),
  applicationType: text('application_type'),
  jwks: text('jwks'),
  jwksUri: text('jwks_uri'),
  grantTypes: text('grant_types').array(),
  responseTypes: text('response_types').array(),
  requirePKCE: boolean('require_pkce'),
  dpopBoundAccessTokens: boolean('dpop_bound_access_tokens').default(false),
  referenceId: text('reference_id'),
  metadata: jsonb('metadata'),
});

/** What access is given to. There is one: the address of `/mcp`. */
export const oauthResource = pgTable('oauth_resource', {
  id: text('id').primaryKey(),
  identifier: text('identifier').notNull().unique(),
  name: text('name').notNull(),
  accessTokenTtl: integer('access_token_ttl'),
  refreshTokenTtl: integer('refresh_token_ttl'),
  signingAlgorithm: text('signing_algorithm'),
  signingKeyId: text('signing_key_id'),
  allowedScopes: text('allowed_scopes').array(),
  customClaims: jsonb('custom_claims'),
  dpopBoundAccessTokensRequired: boolean('dpop_bound_access_tokens_required').default(false),
  disabled: boolean('disabled').default(false),
  createdAt: moment('created_at'),
  updatedAt: moment('updated_at'),
  policyVersion: integer('policy_version').default(1),
  metadata: jsonb('metadata'),
});

export const oauthClientResource = pgTable(
  'oauth_client_resource',
  {
    id: text('id').primaryKey(),
    clientId: text('client_id')
      .notNull()
      .references(() => oauthClient.clientId, { onDelete: 'cascade' }),
    resourceId: text('resource_id')
      .notNull()
      .references(() => oauthResource.identifier, { onDelete: 'cascade' }),
    metadata: jsonb('metadata'),
    createdAt: moment('created_at'),
  },
  (table) => [
    uniqueIndex('oauth_client_resource_unique').on(table.clientId, table.resourceId),
    index('oauth_client_resource_resource_id').on(table.resourceId),
  ],
);

/**
 * A connection: a person gave a Connected AI access to their Opportunities. Without this row, or 90 days after
 * `lastUsedAt`, `/mcp` lets it do nothing, whatever it holds.
 */
export const oauthConsent = pgTable(
  'oauth_consent',
  {
    id: text('id').primaryKey(),
    clientId: text('client_id')
      .notNull()
      .references(() => oauthClient.clientId, { onDelete: 'cascade' }),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    referenceId: text('reference_id'),
    resources: text('resources').array(),
    requestedUserInfoClaims: text('requested_user_info_claims').array(),
    scopes: text('scopes').array().notNull(),
    createdAt: moment('created_at').notNull(),
    updatedAt: moment('updated_at').notNull(),
    /** Better Auth does not know this one. It is written on connecting, and then on each use. */
    lastUsedAt: moment('last_used_at'),
  },
  (table) => [
    uniqueIndex('oauth_consent_unique').on(table.userId, table.clientId),
    index('oauth_consent_client_id').on(table.clientId),
  ],
);

/** What a Connected AI uses to renew its access without asking the person again. `token` is hashed. */
export const oauthRefreshToken = pgTable(
  'oauth_refresh_token',
  {
    id: text('id').primaryKey(),
    token: text('token').notNull().unique(),
    clientId: text('client_id')
      .notNull()
      .references(() => oauthClient.clientId, { onDelete: 'cascade' }),
    sessionId: text('session_id').references(() => session.id, { onDelete: 'set null' }),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    referenceId: text('reference_id'),
    authorizationCodeId: text('authorization_code_id'),
    resources: text('resources').array(),
    requestedUserInfoClaims: text('requested_user_info_claims').array(),
    expiresAt: moment('expires_at').notNull(),
    createdAt: moment('created_at').notNull(),
    revoked: moment('revoked'),
    rotatedAt: moment('rotated_at'),
    rotationReplayResponse: text('rotation_replay_response'),
    rotationReplayExpiresAt: moment('rotation_replay_expires_at'),
    authTime: moment('auth_time'),
    confirmation: jsonb('confirmation'),
    scopes: text('scopes').array().notNull(),
  },
  (table) => [
    index('oauth_refresh_token_client_id').on(table.clientId),
    index('oauth_refresh_token_session_id').on(table.sessionId),
    index('oauth_refresh_token_user_id').on(table.userId),
    index('oauth_refresh_token_authorization_code_id').on(table.authorizationCodeId),
  ],
);

/** Access that is not for `/mcp`, so it opens nothing. The one that `/mcp` accepts is signed, and kept nowhere. */
export const oauthAccessToken = pgTable(
  'oauth_access_token',
  {
    id: text('id').primaryKey(),
    token: text('token').notNull().unique(),
    clientId: text('client_id')
      .notNull()
      .references(() => oauthClient.clientId, { onDelete: 'cascade' }),
    sessionId: text('session_id').references(() => session.id, { onDelete: 'set null' }),
    userId: text('user_id').references(() => user.id, { onDelete: 'cascade' }),
    referenceId: text('reference_id'),
    authorizationCodeId: text('authorization_code_id'),
    resources: text('resources').array(),
    requestedUserInfoClaims: text('requested_user_info_claims').array(),
    refreshId: text('refresh_id').references(() => oauthRefreshToken.id, { onDelete: 'cascade' }),
    expiresAt: moment('expires_at').notNull(),
    createdAt: moment('created_at').notNull(),
    revoked: moment('revoked'),
    confirmation: jsonb('confirmation'),
    scopes: text('scopes').array().notNull(),
  },
  (table) => [
    index('oauth_access_token_client_id').on(table.clientId),
    index('oauth_access_token_session_id').on(table.sessionId),
    index('oauth_access_token_user_id').on(table.userId),
    index('oauth_access_token_authorization_code_id').on(table.authorizationCodeId),
    index('oauth_access_token_refresh_id').on(table.refreshId),
  ],
);

/** The proofs with which a program has said who it is, so that none works twice. */
export const oauthClientAssertion = pgTable('oauth_client_assertion', {
  id: text('id').primaryKey(),
  expiresAt: moment('expires_at').notNull(),
});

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
    /**
     * When a Connected AI added it, or nothing if the person did, and what that AI said it was called, if it did.
     * It is a copy: the connection and the program can go away, and this stays.
     */
    addedByAiAt: moment('added_by_ai_at'),
    addedByAiName: text('added_by_ai_name'),
    /** The same of the last time that a Connected AI changed it. What the person changes later does not take it away. */
    editedByAiAt: moment('edited_by_ai_at'),
    editedByAiName: text('edited_by_ai_name'),
    /**
     * When the person copied it from the Feed, if they did, and its Post, while there is one. Nothing here says
     * whose Post it was, so nothing is left of its author when it goes away.
     */
    addedFromFeedAt: moment('added_from_feed_at'),
    postId: text('post_id').references((): AnyPgColumn => post.id, { onDelete: 'set null' }),
    /**
     * Whether any of its words came from the Feed, which an AI is told. Nothing takes it away: neither changing
     * them, because nobody knows what is left of them, nor duplicating it.
     */
    textFromFeed: boolean('text_from_feed').notNull().default(false),
    createdAt: moment('created_at').notNull(),
    updatedAt: moment('updated_at').notNull(),
  },
  (table) => [
    index('opportunity_user_id').on(table.userId),
    // One copy of each Post for each person.
    uniqueIndex('opportunity_post_unique').on(table.postId, table.userId),
    ...contentChecks('opportunity', table),
    check('opportunity_added_by_ai', sql`${table.addedByAiName} is null or ${table.addedByAiAt} is not null`),
    check('opportunity_edited_by_ai', sql`${table.editedByAiName} is null or ${table.editedByAiAt} is not null`),
    check('opportunity_from_feed', sql`(${table.postId} is null or ${table.addedFromFeedAt} is not null) and (${table.addedFromFeedAt} is null or ${table.textFromFeed})`),
  ],
);

const tsvector = customType<{ data: string }>({ dataType: () => 'tsvector' });

/**
 * What the Feed is searched and filtered by, for a single index: each word of the title, the place and the
 * description, without accents or capitals, and the Category and the mode with a sign that no word has. Postgres
 * keeps it, whoever writes the Post. `lookingFor`, in `src/operations/feed-search.ts`, asks for it.
 */
const searchable = (table: Content) => {
  const written = sql`${table.title} || ' ' || coalesce(${table.place}, '') || ' ' || coalesce(${table.description}, '')`;
  const withoutAccents = sql`regexp_replace(normalize(${written}, NFKD), '${sql.raw(aMarkInPostgres)}', '', 'g')`;
  // Only words are left, so Postgres does not take any of it for an address, a file or a label.
  const words = sql`regexp_replace(${withoutAccents}, '[^[:alnum:]]+' collate "pg_c_utf8", ' ', 'g')`;
  return sql`to_tsvector('simple', ${words}) || array_to_tsvector(array_remove(array['#' || ${table.category}, '@' || ${table.mode}], null))`;
};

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
    searchable: tsvector('searchable').generatedAlwaysAs((): SQL => searchable(post)),
    /** How many rows of `upvote` count for it. A trigger of Postgres, in the migration, keeps it whoever writes them. */
    upvotes: integer('upvotes').notNull().default(0),
    publishedAt: moment('published_at').notNull(),
    /** When its author last changed it, or nothing if they never did. */
    editedAt: moment('edited_at'),
    /** How many times they changed it. It says whether what someone saw is still what it says. */
    edits: integer('edits').notNull().default(0),
  },
  (table) => [
    uniqueIndex('post_opportunity_unique').on(table.opportunityId),
    index('post_user_id').on(table.userId, table.publishedAt),
    index('post_published_at').on(table.publishedAt, table.id),
    // A link can be too long for the usual kind of index.
    index('post_comparable_link').using('hash', table.comparableLink),
    index('post_searchable').using('gin', table.searchable),
    // For when almost everything has passed.
    index('post_last_day').on(lastDayOf(table)),
    // What has passed may have the most, and with its last day here it is left out without reading it.
    index('post_upvotes').on(table.upvotes, table.publishedAt, table.id, lastDayOf(table)),
    ...contentChecks('post', table),
  ],
);

/** An Upvote. Who gave it is only for them: everyone else has the number of `post.upvotes`. */
export const upvote = pgTable(
  'upvote',
  {
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    postId: text('post_id')
      .notNull()
      .references(() => post.id, { onDelete: 'cascade' }),
    /** Not while whoever gave it is blocked. */
    counts: boolean('counts').notNull().default(true),
  },
  (table) => [primaryKey({ columns: [table.userId, table.postId] }), index('upvote_post_id').on(table.postId)],
);

/**
 * When a Post that no longer exists was published, so that deleting it leaves no room for more that day. It says
 * nothing else of the Post, and is forgotten once it no longer counts: see `forgetDeletedPosts`.
 */
export const deletedPost = pgTable(
  'deleted_post',
  {
    id: integer('id').primaryKey().generatedAlwaysAsIdentity(),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    publishedAt: moment('published_at').notNull(),
  },
  (table) => [index('deleted_post_user_id').on(table.userId, table.publishedAt)],
);

/**
 * A notice of a person to the Administrator that a Post should not be in the Feed. Its author never knows that it
 * exists, and the Administrator is never told whose it is. It is kept as long as the Post is, so that nobody reports
 * the same thing twice. Without its Post it only counts for the limit of a day: see `forgetReports`.
 */
export const report = pgTable(
  'report',
  {
    id: integer('id').primaryKey().generatedAlwaysAsIdentity(),
    /** Whoever reported it. */
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    postId: text('post_id').references(() => post.id, { onDelete: 'set null' }),
    /** The `edits` that the Post had when they saw it. */
    seenEdits: integer('seen_edits').notNull(),
    reason: text('reason', { enum: reasons }).notNull(),
    words: text('words'),
    reportedAt: moment('reported_at').notNull(),
    /** The `edits` that the Post had when the Administrator dismissed it, or nothing while it waits. */
    dismissedEdits: integer('dismissed_edits'),
  },
  (table) => [
    // One that waits for each person and Post.
    uniqueIndex('report_waiting_unique')
      .on(table.postId, table.userId)
      .where(sql`${table.dismissedEdits} is null`),
    index('report_post_id').on(table.postId),
    index('report_user_id').on(table.userId, table.reportedAt),
  ],
);

/** What the Administrator did to a Post, for its author to know. It is kept until they close it. */
export const notice = pgTable(
  'notice',
  {
    id: integer('id').primaryKey().generatedAlwaysAsIdentity(),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    /** The title of the Post that was deleted. */
    postTitle: text('post_title').notNull(),
    reason: text('reason', { enum: reasons }).notNull(),
    /** What the Administrator wrote for them. Never what is in a Report. */
    words: text('words'),
    createdAt: moment('created_at').notNull(),
  },
  (table) => [index('notice_user_id').on(table.userId)],
);

/** Each email sent in the last day, whatever it says, because the server only accepts so many. It never says to whom. */
export const sentEmail = pgTable(
  'sent_email',
  {
    id: integer('id').primaryKey().generatedAlwaysAsIdentity(),
    kind: text('kind', { enum: ['code', 'almost-out', 'email-changed', 'unused-account', 'reports-summary'] }).notNull(),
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
