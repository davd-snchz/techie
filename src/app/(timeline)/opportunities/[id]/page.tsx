import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import { now } from '@/clock';
import { appDatabase } from '@/database/app';
import { openPost, originalOf, postOf, type Post } from '@/operations/feed';
import type { Opportunity } from '@/operations/opportunities';
import { monthToOpen } from '@/rules/calendar';
import { calendarDay, dayInWords } from '@/rules/day';
import { asksIfApplied, datesOf, eventAhead, standing } from '@/rules/next-date';
import { isAhead } from '@/rules/post';
import { amBlocked } from '../../../feed/own-block';
import { Button } from '../../../ui/button';
import { ButtonLink } from '../../../ui/button-link';
import { Dates, Fact, Facts } from '../../../ui/facts';
import { Icon } from '../../../ui/icons';
import { Layer } from '../../../ui/layer';
import { TimeLeft } from '../../../ui/time-left';
import { domainOf } from '../../../ui/web-link';
import { over, type View } from '../../../view';
import { viewAsked } from '../../../view-asked';
import beside from '../beside-calendar.module.css';
import { Calendar } from '../calendar';
import { More } from './more';
import { opportunityAt } from './opportunity';
import styles from './page.module.css';
import { statusForm } from './status-form';
import { StatusTabs } from './status-tabs';

export default async function OpportunityPage({ params }: PageProps<'/opportunities/[id]'>) {
  const { person, opportunity } = await opportunityAt(params);
  const postId = await postOf(appDatabase(), person, opportunity.id);
  const post = postId ? await openPost(appDatabase(), person, postId) : null;
  const moment = now();
  const original = await originalOf(appDatabase(), person, opportunity, moment);
  const blocked = await amBlocked();
  return (
    <Details
      under={await viewAsked()}
      opportunity={opportunity}
      post={post}
      // While it is hidden, going to publish the copy says why it cannot be.
      originalId={original && !original.hidden ? original.id : null}
      blocked={blocked}
      now={moment}
      timeZone={person.timeZone}
    />
  );
}

type Props = { under: View; opportunity: Opportunity; post: Post | null; originalId: string | null; blocked: boolean; now: Date; timeZone: string };

function Details({ under, opportunity, post, originalId, blocked, now, timeZone }: Props) {
  const t = useTranslations('Opportunity');
  const { link, category, mode, place, description, addedByAi, editedByAi, fromFeed } = opportunity;
  const dates = datesOf(opportunity, now, timeZone);

  const foot = (
    <div className={styles.foot}>
      <StatusTabs opportunity={opportunity} eventAhead={eventAhead(opportunity, now, timeZone)} />
      <div className={styles.actions}>
        <ButtonLink main href={over(under, `/opportunities/${opportunity.id}/edit`)}>
          <Icon name="edit" />
          {t('edit')}
        </ButtonLink>
        <More
          opportunity={opportunity}
          post={post && { id: post.id, inTheFeed: !blocked && isAhead(post, now, timeZone) }}
          originalId={originalId}
          canBePublished={!blocked && isAhead(opportunity, now, timeZone)}
        />
      </div>
    </div>
  );

  return (
    <Layer title={t('details')} under={under} wide foot={foot}>
      <div className={beside.both}>
        <article className={styles.details}>
          <h3 className={styles.title}>{opportunity.title}</h3>
          <TimeLeft standing={standing(opportunity, now, timeZone)} />
          {asksIfApplied(opportunity, now, timeZone) && (
            <div className={styles.question}>
              <Icon name="date" />
              <p>
                <strong>{t('didYouApply')}</strong> {t('comesBack')}
              </p>
              <Button form={statusForm} name="status" value="applied">
                {t('iApplied')}
              </Button>
            </div>
          )}
          <Dates dates={dates} />
          {(link || category || mode || place || addedByAi || editedByAi || fromFeed) && (
            <Facts>
              {link && (
                <Fact name={t('website')}>
                  <a href={link} rel="noreferrer">
                    {domainOf(link)}
                  </a>
                  <Icon name="open" />
                </Fact>
              )}
              {category && (
                <Fact name={t('category')}>
                  <Icon name={category} />
                  {t(`categories.${category}`)}
                </Fact>
              )}
              {mode && <Fact name={t('mode')}>{t(`modes.${mode}`)}</Fact>}
              {place && <Fact name={t('place')}>{place}</Fact>}
              {fromFeed && (
                <Fact name={t('addedFrom')}>
                  <FromFeed {...fromFeed} timeZone={timeZone} />
                </Fact>
              )}
              {addedByAi && (
                <Fact name={t('addedBy')}>
                  <ByAi {...addedByAi} timeZone={timeZone} />
                </Fact>
              )}
              {editedByAi && (
                <Fact name={t('editedBy')}>
                  <ByAi {...editedByAi} timeZone={timeZone} />
                </Fact>
              )}
            </Facts>
          )}
          {description && <p className={styles.description}>{description}</p>}
        </article>
        <div className={beside.calendar}>
          <Calendar dates={dates} today={calendarDay(now, timeZone)} opensOn={monthToOpen(opportunity, now, timeZone)} />
        </div>
      </div>
    </Layer>
  );
}

/** Which Connected AI did something, and what day it was for the person. */
function ByAi({ name, at, timeZone }: { name: string | null; at: Date; timeZone: string }) {
  const t = useTranslations('Opportunity');
  const day = dayInWords(calendarDay(at, timeZone), useLocale());
  return t(name ? 'ai' : 'unnamedAi', { name: name ?? '', day });
}

/** Which Post it is a copy of, while there is one, and what day the person added it. */
function FromFeed({ postId, at, timeZone }: { postId: string | null; at: Date; timeZone: string }) {
  const t = useTranslations('Opportunity');
  const day = dayInWords(calendarDay(at, timeZone), useLocale());
  if (!postId) return t('goneFromFeed', { day });
  // In an element of its own, because each part of a fact is separated from the others.
  return <span>{t.rich('fromFeed', { day, post: (words) => <Link href={`/feed/${postId}`}>{words}</Link> })}</span>;
}
