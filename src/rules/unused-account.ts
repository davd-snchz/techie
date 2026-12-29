const day = 24 * 60 * 60 * 1000;

/** How long nobody uses an account before it is deleted. */
const months = 24;

/** How many days before that its person is told. */
export const daysOfWarning = 30;

/** An account last used at this moment, or before, has gone unused for long enough to be deleted `now`. */
export function unusedAt(now: Date): Date {
  const then = new Date(now);
  then.setUTCMonth(then.getUTCMonth() - months);
  // 29 February does not exist two years before, and JavaScript takes 1 March, which is a day too few.
  if (then.getUTCDate() !== now.getUTCDate()) then.setUTCDate(0);
  return then;
}

/** An account last used at this moment, or before, is due to be warned `now`. */
export function warningDueAt(now: Date): Date {
  return unusedAt(deletedFrom(now));
}

/** The first moment when an account warned `now` can be deleted. */
export function deletedFrom(now: Date): Date {
  return new Date(now.getTime() + daysOfWarning * day);
}
