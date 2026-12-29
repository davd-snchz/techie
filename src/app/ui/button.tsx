'use client';

import { useFormStatus } from 'react-dom';
import styles from './button.module.css';

/** The button of a form. There is one `main` per view. It rests while its form is being sent. */
export function Button({ main = false, children }: { main?: boolean; children: React.ReactNode }) {
  const { pending } = useFormStatus();
  return (
    <button className={`${styles.button} ${main ? styles.main : ''}`} disabled={pending}>
      {children}
    </button>
  );
}
