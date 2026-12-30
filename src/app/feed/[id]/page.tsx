import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { appDatabase } from '@/database/app';
import { isHidden } from '@/operations/block';
import { described } from '../../preview';
import { HiddenPost } from './hidden-post';
import { postAt } from './post-at';
import { PostView } from './post-view';

/** One Post, for anyone, also once it has passed. */
export default async function PostPage({ params, searchParams }: PageProps<'/feed/[id]'>) {
  const { id } = await params;
  const post = await postAt(id);
  if (!post) {
    if (await isHidden(appDatabase(), id)) return <HiddenPost />;
    notFound();
  }
  const asked = await searchParams;
  return <PostView post={post} added={'added' in asked} justReported={'reported' in asked} upvoteRefused={'refused' in asked} />;
}

export async function generateMetadata({ params }: PageProps<'/feed/[id]'>): Promise<Metadata> {
  const post = await postAt((await params).id);
  // One that is hidden is a page as any other, and no search engine has to keep it.
  if (!post) return { robots: { index: false } };
  const t = await getTranslations('Post');
  return described({ language: await getLocale(), title: `${post.title} · Techie`, description: t('whatTechieIs'), path: `/feed/${post.id}` });
}
