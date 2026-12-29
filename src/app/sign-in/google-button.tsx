'use client';

import Image from 'next/image';
import { useTranslations } from 'next-intl';
import { useFormStatus } from 'react-dom';
import { continueWithGoogle } from './actions';
import styles from './google-button.module.css';
import logo from './google-logo.png';

/** Google says how it looks, and not the brand: https://developers.google.com/identity/branding-guidelines */
export function GoogleForm({ next }: { next: string }) {
  return (
    <form action={continueWithGoogle}>
      <input type="hidden" name="next" value={next} />
      <GoogleButton />
    </form>
  );
}

function GoogleButton() {
  const t = useTranslations('SignIn');
  const { pending } = useFormStatus();
  return (
    <button className={styles.button} disabled={pending}>
      <Image src={logo} alt="" width={20} height={20} loading="eager" />
      {t('google')}
    </button>
  );
}
