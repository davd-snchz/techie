import { appAuth } from '@/lab/app-auth';

export const GET = (request: Request) => appAuth().handler(request);
