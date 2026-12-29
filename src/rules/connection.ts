const day = 24 * 60 * 60 * 1000;

/** How many days the connection of an AI lasts since the last time it was used. */
export const connectionDays = 90;

/** Whether a connection has ended. Without a last use, it was never finished. */
export const isOver = ({ lastUsedAt }: { lastUsedAt: Date | null }, now: Date): boolean =>
  !lastUsedAt || now.getTime() - lastUsedAt.getTime() >= connectionDays * day;
