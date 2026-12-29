'use client';

import Image from 'next/image';
import { useTranslations } from 'next-intl';
import { useFormStatus } from 'react-dom';
import { continueWithGoogle } from './actions';
import styles from './google-button.module.css';
import logo from './google-logo.png';

/**
 * Google says how it looks, and not the brand: https://developers.google.com/identity/branding-guidelines
 * `sent` is what goes with the form.
 */
export function GoogleForm({ action = continueWithGoogle, sent }: { action?: (form: FormData) => Promise<void>; sent: Record<string, string> }) {
  return (
    <form action={action}>
      {Object.entries(sent).map(([name, value]) => (
        <input key={name} type="hidden" name={name} value={value} />
      ))}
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
