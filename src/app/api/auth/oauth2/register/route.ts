import { appAuth } from '@/auth/app';
import { now } from '@/clock';
import { registerProgram } from '@/operations/connections';

export const POST = (request: Request) => registerProgram(appAuth(), request, now());
