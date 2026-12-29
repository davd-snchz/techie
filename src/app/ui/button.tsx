'use client';

import { useFormStatus } from 'react-dom';
import styles from './button.module.css';
import { Icon } from './icons';

type Props = React.ComponentProps<'button'> & { main?: boolean; quiet?: boolean };

/**
 * The button of a form. There is one `main` per view, and what deletes is `quiet`. While its form is being sent, the
 * one that sends it turns a star, and all of them rest.
 */
export function Button({ main = false, quiet = false, children, ...button }: Props) {
  const { pending, data } = useFormStatus();
  // With several, the form says which one was pressed by its name.
  const sends = pending && button.type !== 'button' && (!button.name || data.get(button.name) === button.value);
  const look = `${styles.button} ${main ? styles.main : ''} ${quiet ? styles.quiet : ''}`;
  return (
    <button {...button} className={look} disabled={pending} aria-busy={sends || undefined}>
      {sends && <Icon name="loading" />}
      {children}
    </button>
  );
}
