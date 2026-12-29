import { numbersIn } from './numbers-in';

/** The limits of the Connected AIs. All can be changed without a new version: see `production/.env.example`. */
export type AiSettings = {
  /** How many times the AIs of one account can use a tool in a minute, all together. */
  callsPerMinute: number;
  /** How many Opportunities the AIs of one account can add in 24 hours, all together. */
  createdPerDay: number;
  /** How many programs that describe themselves nowhere can sign up from one IP in an hour. */
  registrationsPerVisitorHour: number;
};

export const aiSettings: AiSettings = { callsPerMinute: 60, createdPerDay: 200, registrationsPerVisitorHour: 20 };

const names: Record<keyof AiSettings, string> = {
  callsPerMinute: 'AI_CALLS_PER_MINUTE',
  createdPerDay: 'AI_CREATIONS_PER_DAY',
  registrationsPerVisitorHour: 'AI_REGISTRATIONS_PER_VISITOR_HOUR',
};

/** The limits of the environment, with the usual ones where it says nothing. */
export const aiSettingsIn = (environment: Record<string, string | undefined>): AiSettings =>
  numbersIn(environment, names, aiSettings);
