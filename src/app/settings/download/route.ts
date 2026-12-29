import { redirect } from 'next/navigation';
import { appAuth } from '@/auth/app';
import { now } from '@/clock';
import { personalData } from '@/operations/personal-data';
import { step } from '../../sign-in/steps';

/** All the data of whoever is asking, as a file. */
export async function GET(request: Request) {
  const moment = now();
  const data = await personalData(appAuth(), request.headers, moment);
  if (!data) redirect(step('email', '/settings'));

  return new Response(JSON.stringify(data, null, 2), {
    headers: {
      'Content-Type': 'application/json',
      'Content-Disposition': `attachment; filename="techie-${moment.toISOString().slice(0, 10)}.json"`,
      'Cache-Control': 'no-store',
    },
  });
}
