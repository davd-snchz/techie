import { useTranslations } from 'next-intl';
import { dayInWords } from '@/rules/day';
import type { Language } from '@/rules/language';
import type { DateSeen } from '@/rules/next-date';
import type { OpportunityFacts, Status } from '@/rules/opportunity';
import { ButtonLink } from '../ui/button-link';
import { Icon } from '../ui/icons';
import unseen from '../ui/unseen.module.css';
import { useOver } from '../use-over';
import styles from './opportunity-words.module.css';

/** What the Timeline says of an Opportunity. */
export type Shown = { id: string; title: string; status: Status } & Pick<OpportunityFacts, 'link' | 'category' | 'mode' | 'place'>;

/** `Sat 6 Mar 2027`, with its time if it has one, both as they are for the person. */
export const exactDate = ({ day, time }: DateSeen, language: Language) => dayInWords(day, language) + (time ? `, ${time}` : '');

/** The Category and the place. */
export function Facts({ opportunity: { category, mode, place }, inOneLine = false }: { opportunity: Shown; inOneLine?: boolean }) {
  const t = useTranslations('Opportunity');
  const online = mode === 'online';
  if (!category && !place && !online) return null;
  return (
    <p className={`${styles.facts} ${inOneLine ? styles.inOneLine : ''}`}>
      {category && (
        <span>
          <Icon name={category} />
          <span className={styles.fact}>{t(`categories.${category}`)}</span>
        </span>
      )}{' '}
      {(place || online) && (
        <span>
          <Icon name={online ? 'online' : 'place'} />
          <span className={styles.fact}>{place ?? t('modes.online')}</span>
        </span>
      )}
    </p>
  );
}

/** The buttons that lead to its website and to its details. */
export function Ways({ to: { id, link }, main }: { to: Shown; main: boolean }) {
  const t = useTranslations('Timeline');
  const over = useOver();
  return (
    <div className={styles.buttons}>
      {link && (
        <ButtonLink main={main} href={link} rel="noreferrer">
          <Icon name="open" />
          {t('website')}
        </ButtonLink>
      )}
      <ButtonLink href={over(`/opportunities/${id}`)} scroll={false}>
        {t('details')}
      </ButtonLink>
    </div>
  );
}

/** The check of what is applied to, with its word for whoever does not see it. */
export function Applied({ status }: { status: Status }) {
  const t = useTranslations('Status');
  if (status !== 'applied') return null;
  return (
    <>
      <Icon name="applied" />
      <span className={unseen.unseen}>{t('applied')}. </span>
    </>
  );
}
