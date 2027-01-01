import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import type { OpportunityFacts, Status } from '@/rules/opportunity';
import { ButtonLink, ButtonLook } from '../ui/button-link';
import { Icon } from '../ui/icons';
import unseen from '../ui/unseen.module.css';
import { useOver } from '../use-over';
import block from './block.module.css';
import styles from './opportunity-words.module.css';

/** What the Timeline and the Galaxy say of an Opportunity. */
export type Shown = { id: string; title: string; status: Status } & Pick<OpportunityFacts, 'link' | 'category' | 'mode' | 'place'> & {
    /** It is of an example, so it has no details to open. */
    invented?: true;
  };

/** Opens the details of one, as its name does. */
export function useDetails(): (of: Shown) => void {
  const over = useOver();
  const router = useRouter();
  return ({ id, invented }) => {
    if (!invented) router.push(over(`/opportunities/${id}`), { scroll: false });
  };
}

/** Its name, which opens the details. With `inBlock`, so does all of the `Block` that it is in. */
export function Title({ of: { id, title, invented }, inBlock = false }: { of: Shown; inBlock?: boolean }) {
  const over = useOver();
  // Only the words are new when another one speaks: the link stays, and the focus on it.
  const words = inBlock ? (
    <span key={id} className={block.said}>
      {title}
    </span>
  ) : (
    title
  );
  if (invented) return words;
  return (
    <Link className={inBlock ? block.whole : undefined} href={over(`/opportunities/${id}`)} scroll={false}>
      {words}
    </Link>
  );
}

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

/** The buttons that lead to its website and to its details. With `inBlock`, the second is only a sign: the `Title` already leads there. */
export function Ways({ to: { id, link, invented }, main, inBlock = false }: { to: Shown; main: boolean; inBlock?: boolean }) {
  const t = useTranslations('Timeline');
  const over = useOver();
  if (invented) return null;
  return (
    <div className={`${styles.buttons} ${inBlock ? block.over : ''}`}>
      {link && (
        <ButtonLink main={main} href={link} rel="noreferrer">
          <Icon name="open" />
          {t('website')}
        </ButtonLink>
      )}
      {inBlock ? (
        <ButtonLook>{t('details')}</ButtonLook>
      ) : (
        <ButtonLink href={over(`/opportunities/${id}`)} scroll={false}>
          {t('details')}
        </ButtonLink>
      )}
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
