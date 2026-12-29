import Link from 'next/link';
import styles from './back-link.module.css';

/** The way to the page that this one belongs to, by its name. */
export function BackLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className={styles.back}>
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M10 4L2 12L10 20L12 18L7.4 13.4H22V10.6H7.4L12 6Z" />
      </svg>
      {children}
    </Link>
  );
}
