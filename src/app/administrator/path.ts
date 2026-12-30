/** Where the Administrator reviews the Reports. For anyone else there is nothing here. */
export const reportsPath = '/settings/reports';

/** What its page can say about the last thing that they did, as the address says it. */
export const answers = ['deleted', 'dismissed', 'blocked', 'unblocked', 'changed', 'gone', 'administrator', 'accountGone'] as const;
export type Answer = (typeof answers)[number];
