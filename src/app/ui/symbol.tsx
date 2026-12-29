import type { Category } from '@/rules/opportunity';
import styles from './symbol.module.css';

/** The icons of the brand, from `brand/templates/ui/icons.mjs`. Next.js keeps the name `icon.tsx` for itself. */
const paths = {
  open: 'M9 3H21V15L18.2 12.2L18 8.2L5 21L3 19L15.8 6L11.8 5.8Z',
  previous: 'M17 2V22L4 12Z',
  next: 'M7 2V22L20 12Z',
  scholarship: 'M12 3L23 9L12 15L1 9ZM5 13L12 17L19 13V18L12 22L5 18Z',
  internship: 'M9 2H15V6H22V21H2V6H9ZM11 4V6H13V4ZM4.2 12V8.2H19.8V12L13.5 14V12H10.5V14Z',
  job: 'M2 22V8L9 12V8L16 12V2H22V22ZM6 16V19H9V16ZM12 16V19H15V16Z',
  hackathon: 'M8 5L10 7L5 12L10 17L8 19L1 12ZM16 5L23 12L16 19L14 17L19 12L14 7ZM12.6 3H15L11.4 21H9Z',
  course: 'M1 3L11 6V21L1 18ZM23 3L13 6V21L23 18Z',
  talk: 'M2 3H22V16H12L6 22V16H2ZM6 7V9H18V7ZM6 11V13H14V11Z',
  meetup: 'M7 3L11 7.5L7 12L3 7.5ZM17 3L21 7.5L17 12L13 7.5ZM1 21L4 13L7 15L10 13L12 18L14 13L17 15L20 13L23 21Z',
  other: 'M12 1L23 12L12 23L1 12ZM12 5L5 12L12 19L19 12Z',
} satisfies Record<Category, string> & Record<string, string>;

export type IconName = keyof typeof paths;

/** It is never read aloud: whatever has only an icon needs a name of its own. */
export function Icon({ name }: { name: IconName }) {
  return (
    <svg className={styles.icon} viewBox="0 0 24 24" aria-hidden="true">
      <path fillRule="evenodd" d={paths[name]} />
    </svg>
  );
}
