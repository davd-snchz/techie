import type { Instrumentation } from 'next';

/** Next.js calls it when a page, an address, an action or the proxy fails, after writing the error in the logs. */
export const onRequestError: Instrumentation.onRequestError = async () => {
  // Next.js also builds this file for the Edge, which Techie does not use and has no files.
  if (process.env.NEXT_RUNTIME === 'nodejs') (await import('./server-error')).noteServerError();
};
