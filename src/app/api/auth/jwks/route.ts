import { appAuth } from '@/auth/app';
import { describeServer } from '@/operations/connections';

export const dynamic = 'force-dynamic';

export const GET = () => describeServer(appAuth(), '/api/auth/jwks');
