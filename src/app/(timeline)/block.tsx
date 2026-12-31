import { useState } from 'react';
import styles from './block.module.css';

type Props = Pick<React.ComponentProps<'section'>, 'aria-labelledby' | 'children'> & {
  /** The `id` of the Opportunity that speaks, or none. When it changes, what has the class `said` and a new `key` fades in. */
  about: string | null;
  /** How it places what it says. */
  className?: string;
};

/**
 * The one heavy block of the Timeline, for the one that speaks: a night surface from side to side of the page.
 * With `Title` and `Ways` `inBlock`, pressing anywhere in it opens the details.
 */
export function Block({ about, className = '', ...section }: Props) {
  // Nothing fades when the page arrives.
  const [last, setLast] = useState({ about, hasChanged: false });
  if (last.about !== about) setLast({ about, hasChanged: true });
  return <section {...section} data-surface="night" className={`${styles.block} ${last.hasChanged ? styles.changed : ''} ${className}`} />;
}
