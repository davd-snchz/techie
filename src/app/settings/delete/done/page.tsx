import { useTranslations } from 'next-intl';
import { redirect } from 'next/navigation';
import { currentPerson } from '../../../person';
import { Shell } from '../../../shell';
import { ButtonLink } from '../../../ui/button-link';

export default async function AccountDeletedPage() {
  // Whoever has a session would read that their account is gone when it is not.
  if (await currentPerson()) redirect('/settings');
  return <AccountDeleted />;
}

function AccountDeleted() {
  const t = useTranslations('DeleteAccount');
  return (
    <Shell slim>
      <h1>{t('deleted')}</h1>
      <p>{t('gone')}</p>
      <div>
        <ButtonLink href="/">{t('start')}</ButtonLink>
      </div>
    </Shell>
  );
}
