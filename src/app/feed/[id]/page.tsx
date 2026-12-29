import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { cache } from 'react';
import { now } from '@/clock';
import { appDatabase } from '@/database/app';
import { openPost } from '@/operations/feed';
import { currentPerson } from '../../person';
import { Shell } from '../../shell';
import { WholePost } from './whole-post';

/** One Post, for anyone, also once it has passed. */
export default async function PostPage({ params }: PageProps<'/feed/[id]'>) {
  const post = await postAt((await params).id);
  if (!post) notFound();
  const person = await currentPerson();
  return (
    <Shell at="feed">
      <WholePost post={post} now={now()} timeZone={person?.timeZone ?? null} />
    </Shell>
  );
}

export async function generateMetadata({ params }: PageProps<'/feed/[id]'>): Promise<Metadata> {
  const post = await postAt((await params).id);
  return post ? { title: `${post.title} · Techie` } : {};
}

const postAt = cache(async (id: string) => openPost(appDatabase(), await currentPerson(), id));
