import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { postAt } from './post-at';
import { PostView } from './post-view';

/** One Post, for anyone, also once it has passed. */
export default async function PostPage({ params, searchParams }: PageProps<'/feed/[id]'>) {
  const post = await postAt((await params).id);
  if (!post) notFound();
  const asked = await searchParams;
  return <PostView post={post} added={'added' in asked} justReported={'reported' in asked} />;
}

export async function generateMetadata({ params }: PageProps<'/feed/[id]'>): Promise<Metadata> {
  const post = await postAt((await params).id);
  return post ? { title: `${post.title} · Techie` } : {};
}
