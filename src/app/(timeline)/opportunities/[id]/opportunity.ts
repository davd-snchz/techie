import { notFound } from 'next/navigation';
import { appDatabase } from '@/database/app';
import { openOpportunity } from '@/operations/opportunities';
import { personOrSignIn } from '../../../person';

/** The Opportunity of an address and whose it is. Someone else's is not found. */
export async function opportunityAt(params: Promise<{ id: string }>) {
  const person = await personOrSignIn();
  const opportunity = await openOpportunity(appDatabase(), person, (await params).id);
  if (!opportunity) notFound();
  return { person, opportunity };
}
