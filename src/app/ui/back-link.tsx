import Link from 'next/link';
import styles from './back-link.module.css';
import { Icon } from './icons';

/** The way to the page that this one belongs to, by its name. */
export function BackLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className={styles.back}>
      <Icon name="back" />
      {children}
    </Link>
  );
}
