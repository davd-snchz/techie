/** The views that an Opportunity opens over. Each has the same addresses under its own: `/galaxy/opportunities/new`. */
export type View = '/' | '/galaxy';

/** Which view is under the layer of an address. */
export const viewUnder = (address: string): View => (/^\/galaxy(?=[/?]|$)/.test(address) ? '/galaxy' : '/');

/** An address such as `/opportunities/new`, over a view. */
export const over = (view: View, path: string): string => (view === '/' ? path : `${view}${path}`);
