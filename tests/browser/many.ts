import { eq } from 'drizzle-orm';
import { user } from '@/database/schema';
import { createOpportunity, updateOpportunity } from '@/operations/opportunities';
import type { Person } from '@/operations/sign-in';
import type { OpportunityDraft, Status } from '@/rules/opportunity';
import { inDatabase } from './database';
import { testNow } from './now';

/** Gives a person more Opportunities than a test could write by hand. The app does not notice until it is asked again. `now` is when they are added. */
export async function giveMany(email: string, drafts: (OpportunityDraft & { status?: Status })[], now = new Date(testNow)): Promise<void> {
  await inDatabase(async (database) => {
    const [found] = await database.select({ id: user.id, timeZone: user.timeZone }).from(user).where(eq(user.email, email));
    for (const { status, ...draft } of drafts) {
      const created = await createOpportunity(database, found as Person, draft, now);
      if (status && created.is === 'created') await updateOpportunity(database, found as Person, created.id, { status }, now);
    }
  });
}
