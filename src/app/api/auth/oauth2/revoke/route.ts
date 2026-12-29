import { appAuth } from '@/auth/app';
import { answerProgram } from '@/operations/connections';

export const POST = (request: Request) => answerProgram(appAuth(), 'revoke', request);
