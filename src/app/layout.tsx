import type { Metadata } from 'next';
import { NextIntlClientProvider } from 'next-intl';
import { getLocale, getMessages, getTranslations } from 'next-intl/server';
import markDay from '@brand/assets/mark-small-day.svg';
import { tokensCss } from '@/brand/tokens';
import { surfaceOf } from '@/rules/day-or-night';
import './fonts.css';
import './globals.css';
import { currentPerson } from './person';
import { described } from './preview';
import { TimeZoneOffer } from './time-zone-offer';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('FirstPage');
  return { ...(await described({ language: await getLocale(), title: 'Techie', description: t('purpose') })), icons: { icon: markDay.src } };
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const person = await currentPerson();
  // Only the page of the Administrator sends its words to the browser: nobody else is told that there is one.
  const messages = { ...(await getMessages()), Reports: undefined };

  return (
    <html lang={await getLocale()} data-surface={surfaceOf(person?.dayOrNight ?? 'by-view', 'day')}>
      <head>
        <style dangerouslySetInnerHTML={{ __html: tokensCss }} />
      </head>
      <body>
        <NextIntlClientProvider messages={messages}>
          {person && <TimeZoneOffer timeZone={person.timeZone} declinedTimeZones={person.declinedTimeZones} />}
          {children}
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
