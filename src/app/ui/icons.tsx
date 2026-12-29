import type { Category } from '@/rules/opportunity';

/**
 * The icons of the brand, on a grid of 24. Their paths are those of `brand/templates/ui/icons.mjs`. The file is
 * not `icon.tsx`, which Next.js would take for the icon of the site.
 */
const paths = {
  account: 'M12 2L17 7.5L12 13L7 7.5ZM2.5 22L6 14.5L12 17.5L18 14.5L21.5 22Z',
  add: 'M10.7 2H13.7L13.3 10.5H22V13.5H13.2L12.8 22H10.2L10.5 13.5H2V10.5H10.6Z',
  alert: 'M12 1L23 12L12 23L1 12ZM10.6 6L11.2 14H12.8L13.4 6ZM12 15.4L10.6 17L12 18.6L13.4 17Z',
  applied: 'M2 13L9 21L22 3L9 14.5Z',
  online: 'M2 4H22V17H14L15.5 21H8.5L10 17H2ZM4.2 6.2V14.8H19.8V6.2Z',
  open: 'M9 3H21V15L18.2 12.2L18 8.2L5 21L3 19L15.8 6L11.8 5.8Z',
  place: 'M12 23L4 9L8 2H16L20 9ZM12 5.5L8.8 9L12 12.5L15.2 9Z',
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
  back: 'M10 4L2 12L10 20L12 18L7.4 13.4H22V10.6H7.4L12 6Z',
  discard: 'M4 2L12 9.8L20 2L22 4L14.2 12L22 20L20 22L12 14.2L4 22L2 20L9.8 12L2 4Z',
  date: 'M6 1H8.5V4H15.5V1H18V4H22V22H2V4H6ZM4.2 9V19.8H19.8V9Z',
  duplicate:
    'M2 2H15V6H22V22H8V17H2ZM4.2 4.2V14.8H8V6H12.8V4.2ZM13.9 9.5V12.9H10.5V15.1H13.9V18.5H16.1V15.1H19.5V12.9H16.1V9.5Z',
  edit: 'M16.5 2L22 7.5L8 21.5L2 22L2.5 16ZM16.5 5.2L14.6 7.1L16.9 9.4L18.8 7.5Z',
  more: 'M12 1.5L14.6 4.5L12 7.5L9.4 4.5ZM12 9L14.6 12L12 15L9.4 12ZM12 16.5L14.6 19.5L12 22.5L9.4 19.5Z',
  remove: 'M8.5 2H15.5L16.5 5H22V7.5H20L18.5 22H5.5L4 7.5H2V5H7.5ZM8.5 9L9.3 19H11L10.6 9ZM13.4 9L13 19H14.7L15.5 9Z',
  restore: 'M2 3L4.5 7.5A9.5 9.5 0 1 1 3 15.5L5.6 14.6A6.8 6.8 0 1 0 6.6 9.5L10.5 11.5L1.5 13Z',
  timeline: 'M1 11L23 12L1 13.5ZM5 11L8 4L20 5L9 7L7 11ZM10 13L13 20L22 19L14 17L12 13Z',
} satisfies Record<Category, string> & Record<string, string>;

export type IconName = keyof typeof paths;

/** Always beside its words, or in something with a name: a screen reader does not name it. */
export function Icon({ name }: { name: IconName }) {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="currentcolor" aria-hidden="true">
      <path fillRule="evenodd" d={paths[name]} />
    </svg>
  );
}
