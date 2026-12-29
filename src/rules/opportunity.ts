export const statuses = ['pending', 'applied', 'discarded'] as const;
export type Status = (typeof statuses)[number];

/** A calendar day, such as `2027-03-06`. Without a time, it ends at 23:59 in the zone of the person. */
export type ExactDate = { date: string };

export type OpportunityDates = {
  applicationWindow: { opens: ExactDate | null; closes: ExactDate } | null;
  event: { starts: ExactDate; ends: ExactDate | null } | null;
};
