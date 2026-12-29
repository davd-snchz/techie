'use client';

import { useRouter } from 'next/navigation';
import type { Post } from '@/operations/feed';
import { OpportunityForm } from '../../(timeline)/opportunities/opportunity-form';
import { addFromFeed, type AddedFrom } from '../actions';

type Props = Omit<React.ComponentProps<typeof OpportunityForm>, 'save' | 'filledWith' | 'to'> & { post: Post; from: AddedFrom };

/** Saves the copy and leaves the person where they were. If the action itself led there, it would go up to the top. */
export function AddForm({ post, from, ...form }: Props) {
  const router = useRouter();

  async function save(written: FormData) {
    const added = await addFromFeed(post.id, from, written);
    if (Array.isArray(added)) return added;
    router.push(added.leadsTo, { scroll: false });
    // The Timeline has one more, wherever it is seen next.
    router.refresh();
    return [];
  }

  return <OpportunityForm {...form} save={save} filledWith={post} />;
}
