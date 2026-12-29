import { appDatabase } from '@/database/app';
import { aiSettingsIn } from './ai-settings';
import { createAuth, type Auth } from './auth';
import { codeSettingsIn } from './code-settings';
import type { GoogleClient } from './google';

// Kept in `globalThis` because `next dev` loads this module again after each change.
const kept = globalThis as typeof globalThis & { techieAuth?: Auth };

/** The sign-in of the running app, prepared the first time an edge needs it: `next build` has no secret. */
export function appAuth(): Auth {
  return (kept.techieAuth ??= createAuth({
    database: appDatabase(),
    secret: secret(),
    publicUrl: publicUrl(),
    codes: codeSettingsIn(process.env),
    google: googleClient(),
    ais: aiSettingsIn(process.env),
  }));
}

/** The address people open, such as `https://techie.example`. */
export function publicUrl(): string {
  const url = process.env.PUBLIC_URL;
  if (!url) throw new Error('PUBLIC_URL is not set');
  return new URL(url).origin;
}

/** Techie works without it, and then it does not offer to sign in with Google. */
function googleClient(): GoogleClient | undefined {
  const { GOOGLE_CLIENT_ID: clientId, GOOGLE_CLIENT_SECRET: clientSecret } = process.env;
  return clientId && clientSecret ? { clientId, clientSecret } : undefined;
}

function secret(): string {
  const given = process.env.AUTH_SECRET;
  if (!given || given.length < 32) throw new Error('AUTH_SECRET must have at least 32 characters');
  return given;
}
