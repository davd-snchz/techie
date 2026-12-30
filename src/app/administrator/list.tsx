'use client';

import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { useRef } from 'react';
import type { ReportedPost } from '@/operations/administrator';
import { reasons, type Reason } from '@/rules/report';
import { Byline, PostFacts } from '../feed/post-words';
import { ReasonFields } from '../feed/report/reason-fields';
import type { Viewer } from '../feed/viewer';
import { Button } from '../ui/button';
import { DeleteQuestion } from '../ui/delete-question';
import { Icon } from '../ui/icons';
import { block, dismiss, takeDown } from './actions';
import styles from './reports.module.css';

/** Each reported Post, as anyone can read it, with why it was reported and what the Administrator can do. */
export default function ReportedPostList({ reported, viewer }: { reported: ReportedPost[]; viewer: Viewer }) {
  return (
    <ul>
      {reported.map((one) => (
        // Another version of the Post is another decision, with a form of its own.
        <li key={`${one.post.id} ${one.seenEdits}`}>
          <Reported {...one} viewer={viewer} />
        </li>
      ))}
    </ul>
  );
}

function Reported({ post, seenEdits, canBlock, reports, viewer }: ReportedPost & { viewer: Viewer }) {
  const t = useTranslations('Reports');
  const words = useTranslations('Report');
  const question = useRef<HTMLDialogElement>(null);
  const why = byReason(reports);
  const name = `reported-${post.id}`;

  return (
    <article aria-labelledby={name} className={styles.reported}>
      <div>
        <h2 id={name}>
          <Link href={`/feed/${post.id}`} prefetch={false}>
            {post.title}
          </Link>
        </h2>
        <Byline post={post} viewer={viewer} />
      </div>
      <PostFacts post={post} />
      {post.description && (
        <details>
          <summary>{t('whatItSays')}</summary>
          <p className={styles.description}>{post.description}</p>
        </details>
      )}
      <ul className={styles.why}>
        {why.map(([reason, given]) => (
          <li key={reason}>
            <p className={styles.reason}>{t('ofReason', { reason: words(`reasons.${reason}`), count: given.length })}</p>
            {given.map(
              ({ id, words, beforeEdit }) =>
                (words || beforeEdit) && (
                  <div key={id} className={styles.said}>
                    {beforeEdit && <p className={styles.before}>{t('beforeEdit')}</p>}
                    {words && <p>{words}</p>}
                  </div>
                ),
            )}
          </li>
        ))}
      </ul>
      <div className={styles.ways}>
        <Button type="button" onClick={() => question.current?.showModal()} aria-describedby={name}>
          <Icon name="remove" />
          {t('delete')}
        </Button>
        {canBlock && (
          <form action={block}>
            <input type="hidden" name="id" value={post.id} />
            <input type="hidden" name="seenEdits" value={seenEdits} />
            <Button aria-describedby={name}>
              <Icon name="block" />
              {t('block')}
            </Button>
          </form>
        )}
        <form action={dismiss}>
          <input type="hidden" name="id" value={post.id} />
          <input type="hidden" name="seenEdits" value={seenEdits} />
          {reports.map(({ id }) => (
            <input key={id} type="hidden" name="report" value={id} />
          ))}
          <Button quiet aria-describedby={name}>
            {t('dismiss', { count: reports.length })}
          </Button>
        </form>
      </div>
      <DeleteQuestion ref={question} id={post.id} title={post.title} remove={takeDown}>
        <input type="hidden" name="seenEdits" value={seenEdits} />
        <ReasonFields
          label={t('reason')}
          first={why[0]![0]}
          // "Other" alone would tell its author nothing.
          words={(reason) => ({ label: t(reason === 'other' ? 'tellAuthorWhy' : 'tellAuthor'), note: t('authorReads'), required: reason === 'other' })}
        />
      </DeleteQuestion>
    </article>
  );
}

/** What was given most often first. */
function byReason(reports: ReportedPost['reports']): [Reason, ReportedPost['reports']][] {
  return reasons
    .map((reason): [Reason, ReportedPost['reports']] => [reason, reports.filter((one) => one.reason === reason)])
    .filter(([, given]) => given.length > 0)
    .toSorted(([, one], [, other]) => other.length - one.length);
}
