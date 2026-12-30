const views = ['/galaxy/passed', '/galaxy', '/passed', '/settings/discarded', '/'] as const;

/**
 * What an Opportunity opens over: the views that show them, and the lists of the ones that they do not show. Each has the
 * same addresses under its own, such as `/galaxy/opportunities/new`, so that closing a layer leads back there. A new
 * one is only written over the Timeline and the Galaxy.
 */
export type View = (typeof views)[number];

/** Which view is under the layer of an address. */
export const viewUnder = (address: string): View => {
  const [path = '/'] = address.split('?');
  return views.find((view) => path === view || path.startsWith(`${view}/`)) ?? '/';
};

/** An address such as `/opportunities/new`, over a view. */
export const over = (view: View, path: string): string => (view === '/' ? path : `${view}${path}`);
