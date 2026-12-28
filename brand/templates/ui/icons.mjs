// The icons, on a 24 × 24 grid. Straight cuts and points, always filled, always in the text colour.
import { star } from '../lib/shapes.mjs';

const paths = {
  timeline: 'M1 11L23 12L1 13.5ZM5 11L8 4L20 5L9 7L7 11ZM10 13L13 20L22 19L14 17L12 13Z',
  galaxy: 'M12 8.5A3.5 3.5 0 1 0 15.5 12A3.5 3.5 0 0 0 12 8.5ZM12 5C6 4 2 8 1 15C4 9 7 7 12 7.2ZM12 19C18 20 22 16 23 9C20 15 17 17 12 16.8Z',
  feed: 'M4 3H22L20.5 10H2.5ZM3.5 14H21.5L20 21H2ZM5.6 5L5 8H19L19.6 5ZM5.1 16L4.5 19H18.5L19.1 16Z',
  add: 'M10.7 2H13.7L13.3 10.5H22V13.5H13.2L12.8 22H10.2L10.5 13.5H2V10.5H10.6Z',
  account: 'M12 2L17 7.5L12 13L7 7.5ZM2.5 22L6 14.5L12 17.5L18 14.5L21.5 22Z',
  open: 'M9 3H21V15L18.2 12.2L18 8.2L5 21L3 19L15.8 6L11.8 5.8Z',
  place: 'M12 23L4 9L8 2H16L20 9ZM12 5.5L8.8 9L12 12.5L15.2 9Z',
  online: 'M2 4H22V17H14L15.5 21H8.5L10 17H2ZM4.2 6.2V14.8H19.8V6.2Z',
  vote: 'M12 3L22 20L12 15.5L2 20Z',
  applied: 'M2 13L9 21L22 3L9 14.5Z',
  discard: 'M4 2L12 9.8L20 2L22 4L14.2 12L22 20L20 22L12 14.2L4 22L2 20L9.8 12L2 4Z',
  report: 'M4 2H6.5V3L21 5L16 9.5L21 14L6.5 15V23H4Z',
  copy: 'M8 2H22V16H18V22H2V8H8ZM10.2 4.2V8H18V13.8H19.8V4.2ZM4.2 10.2V19.8H15.8V10.2Z',
  edit: 'M16.5 2L22 7.5L8 21.5L2 22L2.5 16ZM16.5 5.2L14.6 7.1L16.9 9.4L18.8 7.5Z',
  remove: 'M8.5 2H15.5L16.5 5H22V7.5H20L18.5 22H5.5L4 7.5H2V5H7.5ZM8.5 9L9.3 19H11L10.6 9ZM13.4 9L13 19H14.7L15.5 9Z',
  back: 'M10 4L2 12L10 20L12 18L7.4 13.4H22V10.6H7.4L12 6Z',
  menu: 'M12 1.5L14.6 4.5L12 7.5L9.4 4.5ZM12 9L14.6 12L12 15L9.4 12ZM12 16.5L14.6 19.5L12 22.5L9.4 19.5Z',
  less: 'M2 10.5H22V13.5H2Z',
  pause: 'M6 3H10L9 21H5ZM15 3H19L18 21H14Z',
  alert: 'M12 1L23 12L12 23L1 12ZM10.6 6L11.2 14H12.8L13.4 6ZM12 15.4L10.6 17L12 18.6L13.4 17Z',
  date: 'M6 1H8.5V4H15.5V1H18V4H22V22H2V4H6ZM4.2 9V19.8H19.8V9Z',
  filter: 'M2 4H22L14.5 13V22L9.5 18V13Z',
  tag: 'M2 2H12L22 12L12 22L2 12ZM7 5L5 7L7 9L9 7Z',
  offline: 'M3 2L22 21L20.5 22.5L15 17H14L15.5 21H8.5L10 17H2V4L1.5 3.5ZM4.2 6.2V14.8H12.8ZM8 4H22V17H20.8L18.6 14.8H19.8V6.2H10Z',
};
const stars = {
  ai: star(10, 13, 10, '', { waist: 0.2 }) + star(19, 5, 5, '', { waist: 0.2 }),
  recentre: star(12, 12, 11.5, '', { waist: 0.18, minor: 0.55 }),
  loading: star(12, 12, 11, '', { waist: 0.16, minor: 0.5 }),
};
export const iconNames = [...Object.keys(paths), ...Object.keys(stars)];
export const icon = (name, cls = '') =>
  `<svg class="icon ${cls}" viewBox="0 0 24 24" aria-hidden="true">${stars[name] ?? `<path fill-rule="evenodd" d="${paths[name]}"/>`}</svg>`;
