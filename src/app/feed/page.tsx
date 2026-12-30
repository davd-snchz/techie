import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import { readFeedSearch } from '@/rules/feed-search';
import { described } from '../preview';
import { FeedView } from './feed-view';

export default async function FeedPage({ searchParams }: PageProps<'/feed'>) {
  const asked = await searchParams;
  return <FeedView published={asked.published} added={asked.added} reported={asked.reported} upvoted={asked.upvoted} search={readFeedSearch(asked)} />;
}

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('Feed');
  return described({ language: await getLocale(), title: `${t('title')} · Techie`, description: t('foundSomething'), path: '/feed' });
}
