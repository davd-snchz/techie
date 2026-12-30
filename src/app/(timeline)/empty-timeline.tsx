import { useTranslations } from 'next-intl';
import { connectedAisPath } from '../settings/connected-ais/path';
import { ButtonLink } from '../ui/button-link';
import { Icon } from '../ui/icons';
import { star, stars } from '../ui/shapes';
import styles from './empty-timeline.module.css';
import { PassedLink } from './passed/link';

/** Only the line and now, because nothing is ahead. */
export function EmptyTimeline({ today, hasPassed }: { today: React.ReactNode; hasPassed: boolean }) {
  const t = useTranslations('Timeline');
  const words = hasPassed ? 'allPassed' : 'nothing';
  return (
    <div className={styles.empty}>
      <svg viewBox="0 0 300 90" aria-hidden="true">
        <path d="M0 41L300 45L0 50Z" />
        <path className={styles.now} d={star(60, 45, 40, stars.now)} />
      </svg>
      <p className={styles.today}>{today}</p>
      <p>
        <strong>{t(`${words}.title`)}</strong> {t(`${words}.add`)}
      </p>
      <ButtonLink main href="/opportunities/new" scroll={false}>
        <Icon name="add" />
        {t('add')}
      </ButtonLink>
      <ButtonLink quiet href="/feed">
        {t('lookAtFeed')}
      </ButtonLink>
      <ButtonLink quiet href={connectedAisPath}>
        {t('connectAi')}
      </ButtonLink>
      {hasPassed && <PassedLink />}
    </div>
  );
}
