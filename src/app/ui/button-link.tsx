import Link from 'next/link';
import styles from './button.module.css';

/** A link to another page that looks like a button. */
export function ButtonLink({ main = false, quiet = false, ...link }: React.ComponentProps<typeof Link> & { main?: boolean; quiet?: boolean }) {
  return <Link {...link} className={`${styles.button} ${main ? styles.main : ''} ${quiet ? styles.quiet : ''}`} />;
}
