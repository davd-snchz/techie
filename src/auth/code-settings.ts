/** The limits that protect the emailed codes. All can be changed without a new version: see `production/.env.example`. */
export type CodeSettings = {
  /** For one address. The first two are shared only by who asks from the same IP. */
  perMinute: number;
  perHour: number;
  perDay: number;
  /** From one IP, for any address. */
  perVisitorHour: number;
  /** How many emails the server accepts in a day. */
  emailsPerDay: number;
  /** With this percentage of them sent, codes are only for those who already have an account. */
  onlyAccountsAt: number;
  /** With this one, only for those who prove that the address is theirs, and David is told. */
  almostOutAt: number;
  /** How many emails of a day can warn of accounts that nobody uses, so that the others are left for codes. */
  warningsPerDay: number;
  /** How long a browser works to be sent a code: it looks for a number up to this one, about 1 ms for each. */
  work: number;
};

export const codeSettings: CodeSettings = {
  perMinute: 1,
  perHour: 5,
  perDay: 10,
  perVisitorHour: 20,
  emailsPerDay: 100,
  onlyAccountsAt: 60,
  almostOutAt: 80,
  warningsPerDay: 10,
  work: 500,
};

const names: Record<keyof CodeSettings, string> = {
  perMinute: 'CODES_PER_MINUTE',
  perHour: 'CODES_PER_HOUR',
  perDay: 'CODES_PER_DAY',
  perVisitorHour: 'CODES_PER_VISITOR_HOUR',
  emailsPerDay: 'EMAILS_PER_DAY',
  onlyAccountsAt: 'ONLY_ACCOUNTS_AT_PERCENT',
  almostOutAt: 'ALMOST_OUT_AT_PERCENT',
  warningsPerDay: 'WARNINGS_PER_DAY',
  work: 'CODE_WORK',
};

/** The limits of the environment, with the usual ones where it says nothing. */
export function codeSettingsIn(environment: Record<string, string | undefined>): CodeSettings {
  const settings = { ...codeSettings };
  for (const setting of Object.keys(names) as (keyof CodeSettings)[]) {
    const given = environment[names[setting]];
    if (!given) continue;
    if (!/^[1-9]\d{0,8}$/.test(given)) throw new Error(`${names[setting]} must be a whole number from 1`);
    settings[setting] = Number(given);
  }
  return settings;
}
