import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useFormatter, useTranslations } from 'next-intl';
import { useOptimistic, useState } from 'react';
import type { Post } from '@/operations/feed';
import type { Upvotes } from '@/operations/upvotes';
import { step } from '../sign-in/steps';
import { Problem } from '../ui/field';
import { Icon } from '../ui/icons';
import unseen from '../ui/unseen.module.css';
import { saveUpvote } from './actions';
import styles from './upvote.module.css';
import { keepSaid, useUpvotesOf } from './upvotes-said';

export type Upvote = Upvotes & {
  /** Gives it or takes it back. */
  change: () => Promise<void>;
  /** Why the last change was not saved. */
  refused: 'passed' | 'gone' | 'hidden' | 'blocked' | 'not-saved' | null;
};

/** The Upvotes of a Post, with the one of whoever looks as they want it: if the server refuses, it goes back to how it was. */
export function useUpvote(post: Post): Upvote {
  const router = useRouter();
  const known = useUpvotesOf(post);
  const [upvoted, want] = useOptimistic(known.upvoted);
  const [refused, setRefused] = useState<Upvote['refused']>(null);

  async function change() {
    want(!upvoted);
    try {
      const answer = await saveUpvote(post.id, !upvoted);
      // The session is over, or was closed somewhere else.
      if (answer.is === 'signed-out') return router.push(signInFrom(post));
      if (answer.is === 'not-found') return setRefused('gone');
      if (answer.is === 'hidden' || answer.is === 'blocked') return setRefused(answer.is);
      keepSaid(post.id, answer);
      setRefused(answer.is === 'saved' ? null : answer.is === 'passed' ? 'passed' : 'not-saved');
    } catch {
      setRefused('not-saved');
    }
  }

  return { upvotes: known.upvotes + Number(upvoted) - Number(known.upvoted), upvoted, change, refused };
}

/** Signing in, and then back to the page of the Post. */
const signInFrom = ({ id }: Post) => step('email', `/feed/${id}`);

type Props = {
  post: Post;
  upvote: Upvote;
  hasAccount: boolean;
  /** Whether whoever looks is blocked, and only sees the number. */
  blocked: boolean;
  passed?: boolean;
  /** In a single line, to go with other buttons. */
  flat?: boolean;
  /** The id of its title, where there are several. */
  describedBy?: string;
};

/** The button that upvotes a Post. On one's own, or while blocked, it is only the number, and without an account it leads to sign-in. */
export function UpvoteButton({ post, upvote: { upvotes, upvoted, change }, hasAccount, blocked, passed = false, flat = false, describedBy }: Props) {
  const t = useTranslations('Upvote');
  const look = `${styles.upvote} ${flat ? styles.flat : ''}`;
  if (post.mine || blocked) return <UpvoteCount upvotes={upvotes} className={look} />;

  const words = (
    <>
      <Icon name="vote" />
      <span className={unseen.unseen}>{t('upvote')}</span> <Count upvotes={upvotes} />
    </>
  );
  if (!hasAccount && !passed) {
    return (
      <Link href={signInFrom(post)} prefetch={false} rel="nofollow" className={`${look} ${styles.button}`} aria-describedby={describedBy}>
        {words}
      </Link>
    );
  }
  return (
    <form action={change}>
      <button className={`${look} ${styles.button}`} aria-pressed={upvoted} aria-describedby={describedBy} disabled={passed}>
        {words}
      </button>
    </form>
  );
}

/** Only the number, with its icon. */
export function UpvoteCount({ upvotes, className }: { upvotes: number; className?: string | undefined }) {
  const t = useTranslations('Upvote');
  return (
    <span className={className}>
      <Icon name="vote" />
      <Count upvotes={upvotes} /> <span className={unseen.unseen}>{t('upvotes', { upvotes })}</span>
    </span>
  );
}

/** Whole while it fits, and then as "12K". */
function Count({ upvotes }: { upvotes: number }) {
  return <span>{useFormatter().number(upvotes, { notation: upvotes < 10_000 ? 'standard' : 'compact' })}</span>;
}

/** Said beside the button when an Upvote was not saved. */
export function UpvoteProblem({ upvote: { refused } }: { upvote: Upvote }) {
  const t = useTranslations('Upvote.refused');
  return refused && <Problem>{t(refused)}</Problem>;
}
