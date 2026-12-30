import type { Auth } from '@/auth/auth';
import type { Database } from '@/database/client';
import { publishNew, type Published } from '@/operations/feed';
import type { Person } from '@/operations/sign-in';
import type { OpportunityDraft } from '@/rules/opportunity';
import { createTestAuth, Visitor } from './visitor';

/** Techie with an account for each name, whose email is `name@example.com`. */
export async function techieWith<const Names extends string[]>(...names: Names) {
  const auth: Auth = await createTestAuth();
  const visitors: Visitor[] = [];
  const people: Person[] = [];
  for (const name of names) {
    const visitor = new Visitor(auth);
    await visitor.signIn(`${name}@example.com`, name);
    visitors.push(visitor);
    people.push((await visitor.person())!);
  }
  return {
    auth,
    database: auth.database,
    visitors: visitors as { [Index in keyof Names]: Visitor },
    people: people as { [Index in keyof Names]: Person },
  };
}

/** The id of what was published. */
export function idOf(published: Published): string {
  if (published.is !== 'published') throw new Error(`It was not published: ${published.is}`);
  return published.id;
}

/** Makes what publishes the `draft` of a test, with what each time is `given` in its place, and says the id of the new Post. */
export const posting =
  (draft: OpportunityDraft, now: Date) =>
  async (database: Database, author: Person, given: Partial<OpportunityDraft> = {}, at = now): Promise<string> =>
    idOf(await publishNew(database, author, { ...draft, ...given }, at, { postsPerDay: 1000 }));
