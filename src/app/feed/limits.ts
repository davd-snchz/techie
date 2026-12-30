import { numbersIn } from '@/auth/numbers-in';
import type { FeedLimits } from '@/operations/feed';
import type { ReportLimits } from '@/operations/reports';

/** The limits of the Feed, which can be changed without a new version: see `production/.env.example`. */
export const feedLimits = (): FeedLimits => numbersIn(process.env, { postsPerDay: 'POSTS_PER_DAY' }, { postsPerDay: 10 });
export const reportLimits = (): ReportLimits => numbersIn(process.env, { reportsPerDay: 'REPORTS_PER_DAY' }, { reportsPerDay: 20 });
