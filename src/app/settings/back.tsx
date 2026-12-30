import { useTranslations } from 'next-intl';
import { BackLink } from '../ui/back-link';

/** The way back from a page of Settings. */
export function Back() {
  const t = useTranslations('Settings');
  return <BackLink href="/settings">{t('title')}</BackLink>;
}
