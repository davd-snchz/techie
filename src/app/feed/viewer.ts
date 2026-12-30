import { useLocale } from 'next-intl';
import type { Copy } from '@/operations/add-post';
import type { Post } from '@/operations/feed';
import { calendarDay, dayOver } from '@/rules/day';
import { datesOfPost, standingOfPost } from '@/rules/post';
import { useBrowserTimeZone } from '../browser-time-zone';

/** Who looks at the Feed: the moment it is, and the zone of their account or, without one, of their browser. */
export type Viewer = { now: Date; timeZone: string };

/** Nothing while the server draws the page of a visitor, whose zone it does not know. */
export function useViewer(now: Date, accountTimeZone: string | null): Viewer | null {
  const browserTimeZone = useBrowserTimeZone();
  const timeZone = accountTimeZone ?? browserTimeZone;
  return timeZone ? { now, timeZone } : null;
}

/** `copy` is what they have of the Post, whose Status says whether it can still be urgent for them. */
export const standingFor = (post: Post, viewer: Viewer, copy?: Copy) => standingOfPost(post, viewer.now, viewer.timeZone, copy?.status);
export const datesFor = (post: Post, viewer: Viewer, copy: Copy | undefined) => datesOfPost(post, viewer.now, viewer.timeZone, copy?.status);

/** The day that something was done to a Post, such as publishing it. */
export function useDayOf() {
  const language = useLocale();
  return (moment: Date, { now, timeZone }: Viewer) => dayOver(calendarDay(moment, timeZone), calendarDay(now, timeZone), language);
}
