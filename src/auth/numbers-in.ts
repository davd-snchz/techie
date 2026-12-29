/** The whole numbers that the environment gives to some settings, with the usual ones where it says nothing. */
export function numbersIn<Settings extends Record<string, number>>(
  environment: Record<string, string | undefined>,
  names: { [Setting in keyof Settings]: string },
  usual: Settings,
): Settings {
  const settings = { ...usual };
  for (const setting of Object.keys(names) as (keyof Settings)[]) {
    const given = environment[names[setting]];
    if (!given) continue;
    if (!/^[1-9]\d{0,8}$/.test(given)) throw new Error(`${names[setting]} must be a whole number from 1`);
    settings[setting] = Number(given) as Settings[keyof Settings];
  }
  return settings;
}
