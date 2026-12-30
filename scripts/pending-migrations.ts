import { openDatabase } from '../src/database/client.ts';
import { pendingMigrations } from '../src/database/pending-migrations.ts';

// What `production/deploy` asks before migrating: `none`, `some` or `all`.
const url = process.env.DATABASE_URL;
if (!url) throw new Error('DATABASE_URL is not set');

const database = openDatabase(url);
try {
  console.log(await pendingMigrations(database));
} finally {
  await database.$client.end();
}
