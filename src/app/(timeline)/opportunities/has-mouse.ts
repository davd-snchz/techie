/**
 * Whether what they point with is a mouse or a trackpad, so that a real keyboard is to be expected, however narrow the
 * window is. On a phone or a tablet, held in any way, a field with the focus opens the keyboard over the page.
 */
export const hasMouse = (): boolean => matchMedia('(hover: hover) and (pointer: fine)').matches;
