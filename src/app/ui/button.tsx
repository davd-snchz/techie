'use client';

import { useFormStatus } from 'react-dom';
import styles from './button.module.css';

/** The button of a form. There is one `main` per view. It rests while its form is being sent. */
export function Button({ main = false, ...button }: React.ComponentProps<'button'> & { main?: boolean }) {
  const { pending } = useFormStatus();
  return <button {...button} className={`${styles.button} ${main ? styles.main : ''}`} disabled={pending} />;
}
