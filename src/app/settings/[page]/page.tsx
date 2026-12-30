import { notFound } from 'next/navigation';
import { ReportsPage } from '../../administrator/reports';
import { reportsPath } from '../../administrator/path';

/**
 * The page of the Administrator. It takes every address of Settings that no other page has, so for anyone else its
 * own answers like one that does not exist, byte by byte. The rest of it is in `src/app/administrator/`, because
 * Next.js sends the names of the folders that are beside this one.
 */
export default async function HiddenPage({ params, searchParams }: PageProps<'/settings/[page]'>) {
  if (`/settings/${(await params).page}` !== reportsPath) notFound();
  return <ReportsPage answer={(await searchParams).answer} />;
}
