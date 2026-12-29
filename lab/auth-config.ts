// Only for `npx auth@1.7.32 generate --config lab/auth-config.ts --output src/database/schema.ts`.
import { openDatabase } from '../src/database/client.ts';
import { createAuth } from '../src/lab/auth.ts';

export const auth = createAuth(openDatabase(process.env.DATABASE_URL ?? 'postgres://nobody@127.0.0.1:1/none'));
