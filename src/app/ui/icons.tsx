/**
 * The icons of the brand, on a grid of 24. Their paths are those of `brand/templates/ui/icons.mjs`. The file is
 * not `icon.tsx`, which Next.js would take for the icon of the site.
 */
const paths = {
  account: 'M12 2L17 7.5L12 13L7 7.5ZM2.5 22L6 14.5L12 17.5L18 14.5L21.5 22Z',
  add: 'M10.7 2H13.7L13.3 10.5H22V13.5H13.2L12.8 22H10.2L10.5 13.5H2V10.5H10.6Z',
  applied: 'M2 13L9 21L22 3L9 14.5Z',
  date: 'M6 1H8.5V4H15.5V1H18V4H22V22H2V4H6ZM4.2 9V19.8H19.8V9Z',
  duplicate:
    'M2 2H15V6H22V22H8V17H2ZM4.2 4.2V14.8H8V6H12.8V4.2ZM13.9 9.5V12.9H10.5V15.1H13.9V18.5H16.1V15.1H19.5V12.9H16.1V9.5Z',
  edit: 'M16.5 2L22 7.5L8 21.5L2 22L2.5 16ZM16.5 5.2L14.6 7.1L16.9 9.4L18.8 7.5Z',
  more: 'M12 1.5L14.6 4.5L12 7.5L9.4 4.5ZM12 9L14.6 12L12 15L9.4 12ZM12 16.5L14.6 19.5L12 22.5L9.4 19.5Z',
  remove: 'M8.5 2H15.5L16.5 5H22V7.5H20L18.5 22H5.5L4 7.5H2V5H7.5ZM8.5 9L9.3 19H11L10.6 9ZM13.4 9L13 19H14.7L15.5 9Z',
  restore: 'M2 3L4.5 7.5A9.5 9.5 0 1 1 3 15.5L5.6 14.6A6.8 6.8 0 1 0 6.6 9.5L10.5 11.5L1.5 13Z',
  timeline: 'M1 11L23 12L1 13.5ZM5 11L8 4L20 5L9 7L7 11ZM10 13L13 20L22 19L14 17L12 13Z',
};

/** Always beside its words: a screen reader does not name it. */
export function Icon({ name }: { name: keyof typeof paths }) {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="currentcolor" aria-hidden="true">
      <path fillRule="evenodd" d={paths[name]} />
    </svg>
  );
}
