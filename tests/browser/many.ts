import { eq } from 'drizzle-orm';
import { openDatabase } from '@/database/client';
import { user } from '@/database/schema';
import { createOpportunity } from '@/operations/opportunities';
import type { Person } from '@/operations/sign-in';
import type { OpportunityDraft } from '@/rules/opportunity';
import { testNow } from './now';

/** Gives a person more Opportunities than a test could write by hand. The app does not notice until it is asked again. */
export async function giveMany(email: string, drafts: OpportunityDraft[]): Promise<void> {
  const database = openDatabase(`postgres://test:test@localhost:${process.env.POSTGRES_TEST_PORT}/test`);
  try {
    const [found] = await database.select({ id: user.id, timeZone: user.timeZone }).from(user).where(eq(user.email, email));
    for (const draft of drafts) await createOpportunity(database, found as Person, draft, new Date(testNow));
  } finally {
    await database.$client.end();
  }
}
