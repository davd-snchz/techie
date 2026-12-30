import { useTranslations } from 'next-intl';
import { Shell } from '../../shell';
import { ButtonLink } from '../../ui/button-link';

/** For a Post of a blocked account, without saying why nor what it was. */
export function HiddenPost() {
  const t = useTranslations('Post');
  return (
    <Shell at="feed" slim>
      <h1>{t('hidden')}</h1>
      <div>
        <ButtonLink main href="/feed">
          {t('seeFeed')}
        </ButtonLink>
      </div>
    </Shell>
  );
}
