import { createHmac } from 'node:crypto';
import { betterAuth } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { emailOTP, jwt } from 'better-auth/plugins';
import { cimd } from '@better-auth/cimd';
import { fetchClientMetadataResource } from '@better-auth/cimd/node';
import { mcp } from '@better-auth/mcp';
import type { Database } from '../database/client.ts';
import * as schema from '../database/schema.ts';
import { sendCode } from './mail.ts';
import { holdNewAccounts, pendingAccount } from './pending-account.ts';
import { accessScope, lab, mcpAddress } from './settings.ts';

/** Google only vouches for Gmail and Workspace addresses. Any other could belong to someone else by now. */
function googleVouches(profile: { email: string; email_verified: boolean; hd?: string }) {
  return profile.email_verified && (profile.email.toLowerCase().endsWith('@gmail.com') || Boolean(profile.hd));
}

export function createAuth(database: Database) {
  return betterAuth({
    appName: 'Techie',
    baseURL: lab.publicUrl,
    secret: lab.secret,
    telemetry: { enabled: false },
    database: drizzleAdapter(database, { provider: 'pg', schema, transaction: true }),
    // Without this the email of whoever asked for a code stays readable next to it.
    verification: { storeIdentifier: 'hashed' },
    session: { expiresIn: lab.sessionSeconds, updateAge: 60 * 60 * 24, freshAge: 60 * 10 },
    user: { validateUserInfo: holdNewAccounts },
    account: { updateAccountOnSignIn: false },
    databaseHooks: {
      // Techie never calls Google again, so it has no use for its tokens.
      account: {
        create: {
          before: async (account) => ({
            data: { ...account, accessToken: null, refreshToken: null, idToken: null, accessTokenExpiresAt: null },
          }),
        },
      },
    },
    socialProviders: lab.googleClientId
      ? {
          google: {
            clientId: lab.googleClientId,
            clientSecret: lab.googleClientSecret,
            mapProfileToUser: (profile) => ({ emailVerified: googleVouches(profile) }),
            ...(lab.fakeGoogleUrl ? { authorizationEndpoint: `${lab.fakeGoogleUrl}/authorize` } : {}),
          },
        }
      : {},
    advanced: { ipAddress: { ipAddressHeaders: [lab.ipHeader] } },
    rateLimit: { enabled: true, storage: 'memory' },
    disabledPaths: ['/token'],
    plugins: [
      emailOTP({
        otpLength: 6,
        expiresIn: lab.codeSeconds,
        allowedAttempts: lab.codeAttempts,
        // A plain hash of six digits is undone by trying the million of them. This one needs the secret too.
        storeOTP: { hash: async (code) => createHmac('sha256', lab.secret).update(code).digest('hex') },
        sendVerificationOTP: ({ email, otp }) => sendCode(email, otp),
      }),
      pendingAccount(),
      jwt({ disableSettingJwtHeader: true }),
      mcp({
        loginPage: '/lab/sign-in',
        consentPage: '/lab/consent',
        resource: mcpAddress,
        scopes: [accessScope, 'offline_access'],
        grantTypes: ['authorization_code', 'refresh_token'],
        accessTokenExpiresIn: 60 * 60,
        refreshTokenExpiresIn: lab.connectionSeconds,
        // The default is 10 minutes, too short for a new person who waits for a code and picks a name.
        signedQueryExpiresIn: 60 * 60,
        allowDynamicClientRegistration: true,
        allowUnauthenticatedClientRegistration: true,
        clientRegistrationDefaultApplicationType: 'infer',
        // Otherwise any person with an account could create and list clients through the API.
        clientPrivileges: () => false,
        resourcePrivileges: () => false,
      }),
      cimd({ fetchClientMetadataResource, metadataProfile: 'mcp-2026-07-28' }),
    ],
  });
}
