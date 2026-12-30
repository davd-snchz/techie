/** How many Opportunities a view shows: all of them, or only the next ones. */
export const amounts = ['all', '30', '8'] as const;

/** What can be chosen for each option, in the order in which a browser keeps them. */
type Choices<Options> = { [Name in keyof Options]: readonly Options[Name][] };

/** How a browser keeps some options, such as `applied.8`, and how they are read again. `first` are the ones of the first time. */
export function asKept<Options extends Record<string, string>>(choices: Choices<Options>, first: Options) {
  const names = Object.keys(choices) as (keyof Options)[];
  return {
    written: (options: Options): string => names.map((name) => options[name]).join('.'),

    /** What `written` wrote. Anyone can change what a browser keeps, so what is not understood counts as nothing. */
    optionsFrom(kept: string | undefined): Options {
      const parts = (kept ?? '').split('.');
      const read = names.map((name, index) => [name, choices[name].find((one) => one === parts[index])] as const);
      const isRight = parts.length === names.length && read.every(([, choice]) => choice);
      return isRight ? (Object.fromEntries(read) as unknown as Options) : first;
    },
  };
}
