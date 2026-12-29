import { migrateDatabase } from '../src/database/migrate.ts';

const url = process.env.DATABASE_URL;
if (!url) throw new Error('DATABASE_URL is not set');

await migrateDatabase(url);
console.log('The database is up to date.');
