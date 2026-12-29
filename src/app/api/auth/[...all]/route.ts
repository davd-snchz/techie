import { appAuth } from '@/lab/app-auth';

const handle = (request: Request) => appAuth().handler(request);
export { handle as GET, handle as POST };
