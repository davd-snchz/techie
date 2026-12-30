import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { useId } from 'react';
import { Button } from '../../ui/button';
import { Icon } from '../../ui/icons';
import menu from '../../ui/menu.module.css';
import styles from './more.module.css';

type Props = {
  /** Whether the person has already reported the Post. */
  reported: boolean;
  /** Whether their account is blocked, so that they cannot report. */
  blocked: boolean;
  /** Where the reason is chosen. */
  report: string;
  /** The id of its title, where there are several. */
  describedBy?: string;
  /** Whether the button is on the left of its view, and the menu opens to the right. */
  atStart?: boolean;
};

/** What is done less often to someone else's Post: today, only reporting it. */
export function PostMore({ reported, blocked, report, describedBy, atStart = false }: Props) {
  const t = useTranslations('Report');
  const id = useId();
  if (reported) {
    return (
      <p className={styles.already}>
        <Icon name="report" />
        {t('already')}
      </p>
    );
  }
  if (blocked) return null;
  return (
    <div>
      <Button type="button" quiet popoverTarget={id} aria-describedby={describedBy}>
        <Icon name="more" />
        {t('more')}
      </Button>
      <div id={id} popover="auto" className={`${menu.menu} ${atStart ? menu.fromStart : ''}`}>
        <Link href={report} scroll={false} prefetch={false}>
          <Icon name="report" />
          {t('report')}
        </Link>
      </div>
    </div>
  );
}
