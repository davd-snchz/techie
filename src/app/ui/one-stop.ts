/**
 * In a list of buttons that is one stop of the Tab key, which one an arrow, Home or End leads to from the one at `at`.
 * Any other key is not for the list. At its ends there is none to go to.
 */
export function keyLeadsTo(event: React.KeyboardEvent, at: number, howMany: number): number | undefined {
  const to = { ArrowRight: at + 1, ArrowDown: at + 1, ArrowLeft: at - 1, ArrowUp: at - 1, Home: 0, End: howMany - 1 }[event.key];
  if (to === undefined || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return undefined;
  event.preventDefault();
  return to;
}
