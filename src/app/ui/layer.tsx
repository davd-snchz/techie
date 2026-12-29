'use client';

import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { useEffect, useId, useRef } from 'react';
import styles from './layer.module.css';

type Props = {
  title: string;
  under: string;
  wide?: boolean;
  /** What can be done with it, always in sight. */
  foot?: React.ReactNode;
  children: React.ReactNode;
};

/**
 * What is read or written over a view, without leaving it. On a phone it fills the screen. Its page has an
 * address of its own, and closing it leads to `under`, the address of the view. `wide` leaves room for
 * a calendar beside the words.
 */
export function Layer({ title, under, wide = false, foot, children }: Props) {
  const t = useTranslations('Layer');
  const router = useRouter();
  const id = useId();
  const layer = useRef<HTMLDialogElement>(null);

  // The server can only send it open. This is what leaves the view under it out of reach.
  useEffect(() => {
    const dialog = layer.current;
    if (!dialog || dialog.matches(':modal')) return;
    // A form has already put the person in its first field, and opening the dialog again would take them out.
    const inside = dialog.contains(document.activeElement) ? document.activeElement : null;
    dialog.close();
    dialog.showModal();
    if (inside instanceof HTMLElement) inside.focus();
  }, []);

  return (
    <dialog
      ref={layer}
      open
      className={`${styles.layer} ${wide ? styles.wide : ''}`}
      aria-labelledby={id}
      onCancel={(event) => {
        // React also tells it about a question asked over the layer, which closes alone.
        if (event.target !== event.currentTarget) return;
        event.preventDefault();
        router.push(under, { scroll: false });
      }}
    >
      <header className={styles.header}>
        <h2 id={id}>{title}</h2>
        <Link href={under} scroll={false} className={styles.close} aria-label={t('close')}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M4 2L12 9.8L20 2L22 4L14.2 12L22 20L20 22L12 14.2L4 22L2 20L9.8 12L2 4Z" />
          </svg>
        </Link>
      </header>
      <div className={styles.content}>{children}</div>
      {foot && <footer className={styles.foot}>{foot}</footer>}
    </dialog>
  );
}
