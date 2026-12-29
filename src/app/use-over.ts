'use client';

import { usePathname } from 'next/navigation';
import { over, viewUnder } from './view';

/** Says where an address such as `/opportunities/new` is over the view that the person is in. */
export function useOver(): (path: string) => string {
  const view = viewUnder(usePathname());
  return (path) => over(view, path);
}
