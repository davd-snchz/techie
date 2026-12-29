import type { Auth } from '@/auth/auth';
import type { Person } from '@/operations/sign-in';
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
