'use client';

import { useFormStatus } from 'react-dom';
import styles from './button.module.css';

/** The button of a form. There is one `main` per view, and what deletes is `quiet`. It rests while its form is being sent. */
export function Button({ main = false, quiet = false, children }: { main?: boolean; quiet?: boolean; children: React.ReactNode }) {
  const { pending } = useFormStatus();
  return (
    <button className={`${styles.button} ${main ? styles.main : ''} ${quiet ? styles.quiet : ''}`} disabled={pending}>
      {children}
    </button>
  );
}
