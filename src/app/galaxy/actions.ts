'use server';

import { now } from '@/clock';
import { appDatabase } from '@/database/app';
import { noteGalaxyVisit, passedSinceVisit } from '@/operations/galaxy-visit';
import { armOf } from '@/rules/galaxy';
import { currentPerson } from '../person';
import type { SinceVisit } from './passing';

/** What the Black Hole has to swallow now. The browser asks by itself, so without a session it leads nowhere. */
export async function whatFalls(): Promise<SinceVisit | null> {
  const person = await currentPerson();
  if (!person) return null;
  const at = now();
  const { passed, next } = await passedSinceVisit(appDatabase(), person, at);
  return {
    at,
    fallen: passed.map(({ opportunity: { id, category }, last: { name } }) => ({ id, arm: armOf(category), name })),
    next: next && next.getTime() - at.getTime(),
  };
}

/** The person has seen fall all that had passed at a moment, so it does not fall again on any device. */
export async function noteVisit(at: Date): Promise<void> {
  const person = await currentPerson();
  if (!person || !(at instanceof Date) || Number.isNaN(at.getTime())) return;
  await noteGalaxyVisit(appDatabase(), person, at, now());
}
