/**
 * What time it is for Techie. Only the edges ask; rules and operations are given the answer.
 * `TECHIE_NOW` stops the clock at a moment, for the browser tests.
 */
export function now(): Date {
  const given = process.env.TECHIE_NOW;
  if (!given) return new Date();

  const moment = new Date(given);
  if (Number.isNaN(moment.getTime())) throw new Error(`TECHIE_NOW is not a moment: ${given}`);
  return moment;
}
