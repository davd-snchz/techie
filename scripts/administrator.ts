// Says who is the Administrator, who reviews the Reports, or changes it: see production/README.md.
import '../src/jobs/imports.ts';

const usage = `Usage:
  node scripts/administrator.ts                  who has the mark
  node scripts/administrator.ts give <email>     gives it to an account
  node scripts/administrator.ts take <email>     takes it away`;

const [order, email, ...others] = process.argv.slice(2);
const asks = order === undefined || ((order === 'give' || order === 'take') && email && others.length === 0);
if (!asks) {
  console.error(usage);
  process.exit(2);
}

// Only now can Node find the files that they import.
const { appDatabase } = await import('../src/database/app.ts');
const { administrators, setAdministrator } = await import('../src/operations/administrator.ts');

const database = appDatabase();
try {
  const done = order && email ? await setAdministrator(database, email, order === 'give') : 'done';
  if (done === 'blocked') {
    console.error(`The account of ${email} is blocked. The Administrator has to unblock it first.`);
    process.exitCode = 1;
  } else if (done === 'no-account') {
    console.error(`No account has the email ${email}. Whoever is going to have the mark signs up first.`);
    process.exitCode = 1;
  } else {
    const all = await administrators(database);
    console.log(all.length > 0 ? `Administrator: ${all.join(', ')}` : 'Nobody is the Administrator.');
  }
} finally {
  await database.$client.end();
}
