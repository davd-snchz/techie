import { betterAuth } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { emailOTP } from 'better-auth/plugins';
import type { Database } from '@/database/client';
import * as schema from '@/database/schema';
import { noteUse } from '@/operations/unused-accounts';
import { visitorIpHeader } from '@/rules/visitor-ip';
import { aiSettings, type AiSettings } from './ai-settings';
import { codesByBrowser } from './code-key';
import { codeSettings, type CodeSettings } from './code-settings';
import { connectedAis, failedPath, type ReadProgram } from './connected-ais';
import { googleProvider, googleSignIn, type GoogleClient } from './google';
import { heldAccounts, refuseAccountsNotFinished } from './held-account';
import { keyedHash } from './keyed-hash';
import { recentSessions } from './recent-session';
import { slidingLimit } from './sliding-limit';

const minute = 60;
const hour = 60 * minute;
const day = 24 * hour;

/** How many times a code can be tried. */
export const codeTries = 3;

export type AuthSettings = {
  database: Database;
  /** Signs the cookies and is part of every hash. Whoever has it can sign in as anyone. */
  secret: string;
  /** The address people open, such as `https://techie.example`. With `https`, cookies never travel without it. */
  publicUrl: string;
  /** The limits of the emailed codes, where they are not the usual ones. */
  codes?: Partial<CodeSettings>;
  /** Who Techie is for Google. Without it, Techie does not offer to sign in with Google. */
  google?: GoogleClient | undefined;
  /** The limits of the Connected AIs, where they are not the usual ones. */
  ais?: Partial<AiSettings>;
  /** How to read what a program publishes about itself. By default, from the public internet and nowhere else. */
  readProgram?: ReadProgram;
};

/** Better Auth as Techie uses it, with what the operations of signing in need beside it. */
export function createAuth({ database, secret, publicUrl, codes, google, ais, readProgram }: AuthSettings) {
  const hash = keyedHash(secret);
  const { withCodesOf, codeKey, codeOfNobody } = codesByBrowser();

  const better = betterAuth({
    appName: 'Techie',
    baseURL: publicUrl,
    secret,
    telemetry: { enabled: false },
    database: drizzleAdapter(database, { provider: 'pg', schema, transaction: true }),
    user: {
      fields: { name: 'publicName' },
      // Every account has them. Better Auth must not ask for them: `createAccount` gives the first two, and the
      // database the others.
      additionalFields: {
        language: { type: 'string', required: false, input: false },
        timeZone: { type: 'string', required: false, input: false },
        dayOrNight: { type: 'string', required: false, input: false },
        declinedTimeZones: { type: 'string[]', required: false, input: false },
      },
      validateUserInfo: refuseAccountsNotFinished,
    },
    // Renewed at most once an hour, so that not every visit writes to the database.
    // `freshAge` is how recent a sign-in must be to delete the account or connect an AI.
    session: { expiresIn: 30 * day, updateAge: hour, freshAge: 10 * minute },
    // Signing in is a use of the account, whatever the way in.
    databaseHooks: { session: { create: { after: ({ userId, createdAt }) => noteUse(database, userId, createdAt) } } },
    verification: {
      storeIdentifier: {
        default: 'hashed',
        overrides: { 'sign-in-otp-': { hash: async (identifier) => hash('code for', codeKey(), identifier) } },
      },
    },
    socialProviders: google ? { google: googleProvider(google) } : {},
    // What waits for the answer of Google travels sealed in the browser, not in a table.
    account: { storeStateStrategy: 'cookie' },
    advanced: { ipAddress: { ipAddressHeaders: [visitorIpHeader] } },
    // Its limits are not used: see `slidingLimit`.
    rateLimit: { enabled: false },
    // What it refuses it answers by itself. What nobody expects it would write whole in the logs, so it goes to `answerOf`.
    onAPIError: { errorURL: publicUrl + failedPath, throw: true },
    plugins: [
      emailOTP({
        otpLength: 6,
        expiresIn: 10 * minute,
        allowedAttempts: codeTries,
        generateOTP: codeOfNobody,
        // A plain hash of six digits is undone by trying the million of them.
        storeOTP: { hash: async (code) => hash('code', code) },
        sendVerificationOTP: () => Promise.reject(new Error('Codes are asked for with `askForCode`')),
      }),
      heldAccounts(),
      googleSignIn(),
      recentSessions(),
      ...connectedAis(publicUrl, readProgram),
    ],
  });

  const { callsPerMinute, createdPerDay, registrationsPerVisitorHour } = { ...aiSettings, ...ais };
  return {
    database,
    publicUrl,
    hash,
    withCodesOf,
    better,
    codes: { ...codeSettings, ...codes },
    offersGoogle: google !== undefined,
    aiCalls: slidingLimit({ atMost: callsPerMinute, within: minute * 1000 }),
    aiCreationsPerDay: createdPerDay,
    aiRegistrations: slidingLimit({ atMost: registrationsPerVisitorHour, within: hour * 1000 }),
  };
}

export type Auth = ReturnType<typeof createAuth>;
