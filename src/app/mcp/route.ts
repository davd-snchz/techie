import { appAuth } from '@/auth/app';
import { now } from '@/clock';
import { answerAi } from '@/mcp/server';

/** Where a Connected AI works. Each one keeps this address, so it can never change. */
export const POST = (request: Request) => answerAi(appAuth(), request, now());
