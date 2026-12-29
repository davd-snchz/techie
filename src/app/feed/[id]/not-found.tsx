import { useTranslations } from 'next-intl';
import { Shell } from '../../shell';
import { ButtonLink } from '../../ui/button-link';

/** For a Post that was deleted and for an address that never had one, which are told apart by nobody. */
export default function NoSuchPost() {
  const t = useTranslations('Post');
  return (
    <Shell at="feed" slim>
      <h1>{t('gone')}</h1>
      <p>{t('whyGone')}</p>
      <div>
        <ButtonLink main href="/feed">
          {t('seeFeed')}
        </ButtonLink>
      </div>
    </Shell>
  );
}
