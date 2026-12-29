import { eq, sql } from 'drizzle-orm';
import type { Auth } from '@/auth/auth';
import { user } from '@/database/schema';
import { isDayOrNight } from '@/rules/day-or-night';
import { isLanguage } from '@/rules/language';
import { publicName } from '@/rules/public-name';
import { timeZone } from '@/rules/time-zone';
import { alreadyUsed, personAsking } from './sign-in';

type SignedOut = 'signed-out';

/** Changes the Public Name of whoever is asking, with the same rules as when the account was created. */
export async function changePublicName(
  auth: Auth,
  headers: Headers,
  written: string,
  now: Date,
): Promise<'changed' | 'length' | 'taken' | SignedOut> {
  const person = await personAsking(auth, headers);
  if (!person) return 'signed-out';
  const name = publicName(written);
  if (!name) return 'length';

  try {
    await auth.database.update(user).set({ publicName: name, updatedAt: now }).where(eq(user.id, person.id));
    return 'changed';
  } catch (error) {
    if (alreadyUsed(error) === 'user_public_name_unique') return 'taken';
    throw error;
  }
}

/** What a person chose, as it arrives. What is left out stays as it was. */
export type ChosenSettings = { language?: unknown; dayOrNight?: unknown; timeZone?: unknown };

/** Changes how Techie speaks, looks and counts time for whoever is asking. If anything is not valid, nothing changes. */
export async function changeSettings(
  auth: Auth,
  headers: Headers,
  chosen: ChosenSettings,
  now: Date,
): Promise<'changed' | 'not-valid' | SignedOut> {
  const person = await personAsking(auth, headers);
  if (!person) return 'signed-out';

  const changes: Partial<typeof user.$inferInsert> = {};
  if (chosen.language !== undefined) {
    if (!isLanguage(chosen.language)) return 'not-valid';
    changes.language = chosen.language;
  }
  if (chosen.dayOrNight !== undefined) {
    if (!isDayOrNight(chosen.dayOrNight)) return 'not-valid';
    changes.dayOrNight = chosen.dayOrNight;
  }
  if (chosen.timeZone !== undefined) {
    const zone = timeZone(chosen.timeZone);
    if (!zone) return 'not-valid';
    changes.timeZone = zone;
    // They were declined to keep the previous one.
    if (zone !== person.timeZone) changes.declinedTimeZones = [];
  }

  await auth.database.update(user).set({ ...changes, updatedAt: now }).where(eq(user.id, person.id));
  return 'changed';
}

/** Keeps the time zone of whoever is asking, and remembers not to offer this one again. */
export async function declineTimeZone(
  auth: Auth,
  headers: Headers,
  declined: unknown,
  now: Date,
): Promise<'changed' | 'not-valid' | SignedOut> {
  const person = await personAsking(auth, headers);
  if (!person) return 'signed-out';
  const zone = timeZone(declined);
  if (!zone) return 'not-valid';

  // In one step, so that two devices answering at once do not forget each other.
  await auth.database
    .update(user)
    .set({ declinedTimeZones: sql`array_append(array_remove(${user.declinedTimeZones}, ${zone}), ${zone})`, updatedAt: now })
    .where(eq(user.id, person.id));
  return 'changed';
}
