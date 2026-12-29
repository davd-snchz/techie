'use client';

import { useFormStatus } from 'react-dom';
import styles from './button.module.css';

/** The button of a form. There is one `main` per view, and what deletes is `quiet`. It rests while its form is being sent. */
export function Button({ main = false, quiet = false, ...button }: React.ComponentProps<'button'> & { main?: boolean; quiet?: boolean }) {
  const { pending } = useFormStatus();
  const look = `${styles.button} ${main ? styles.main : ''} ${quiet ? styles.quiet : ''}`;
  return <button {...button} className={look} disabled={pending} />;
}
