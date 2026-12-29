import { useTranslations } from 'next-intl';

/** Always there, because a screen reader only says what changes inside a status it already knew. */
export function Saved({ when }: { when: boolean }) {
  const t = useTranslations('Settings');
  return <p role="status">{when && t('saved')}</p>;
}
