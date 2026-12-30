import { getLocale } from 'next-intl/server';
import { redirect } from 'next/navigation';
import { landingPath } from '@/rules/language';
import { currentPerson } from '../person';

/** The layout is already the whole front page of a person. A visitor finds the landing, in their language. */
export default async function FrontPage() {
  if (!(await currentPerson())) redirect(landingPath(await getLocale()));
  return null;
}
