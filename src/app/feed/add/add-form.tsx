'use client';

import { useRouter } from 'next/navigation';
import type { Post } from '@/operations/feed';
import { OpportunityForm } from '../../(timeline)/opportunities/opportunity-form';
import { addFromFeed } from '../actions';

type Props = Omit<React.ComponentProps<typeof OpportunityForm>, 'save' | 'filledWith' | 'to'> & { post: Post; doneAt: string };

/** Saves the copy and leaves the person where they were, at `doneAt`. If the action itself led there, it would go up to the top. */
export function AddForm({ post, doneAt, ...form }: Props) {
  const router = useRouter();

  async function save(written: FormData) {
    const added = await addFromFeed(post.id, written);
    if (Array.isArray(added)) return added;
    // If it was not added its page says why: it has passed, it no longer exists or the person already had it.
    router.push(added === 'added' ? doneAt : `/feed/${post.id}`, { scroll: false });
    // The Timeline has one more, wherever it is seen next.
    router.refresh();
    return [];
  }

  return <OpportunityForm {...form} save={save} filledWith={post} />;
}
