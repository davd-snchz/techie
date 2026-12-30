import { spawn } from 'node:child_process';
import { GenericContainer, Wait } from 'testcontainers';
import { googleClient } from '../google.ts';
import { startPostgres } from '../postgres.ts';
import { knownProxy } from './known-proxy.ts';
import { testNow } from './now.ts';

/** Serves the built app over a Postgres and a mail server of its own, with its clock stopped at `testNow`. */
const [postgres, mail] = await Promise.all([startPostgres(Number(process.env.POSTGRES_TEST_PORT)), startMail(Number(process.env.MAIL_TEST_PORT))]);
const app = spawn(process.execPath, ['--import', './tests/browser/pretend-google.ts', 'src/server.ts', '--hostname', '127.0.0.1'], {
  stdio: 'inherit',
  env: {
    ...process.env,
    DATABASE_URL: postgres.url,
    TECHIE_NOW: testNow,
    AUTH_SECRET: 'only-for-the-browser-tests-and-long-enough',
    PUBLIC_URL: `http://localhost:${process.env.PORT}`,
    SMTP_URL: mail.url,
    GOOGLE_CLIENT_ID: googleClient.clientId,
    GOOGLE_CLIENT_SECRET: googleClient.clientSecret,
    MAIL_FROM: 'Techie <techie@example.com>',
    ALERT_EMAIL: 'david@example.com',
    CONTROLLER_NAME: 'David',
    CONTACT_EMAIL: 'privacy@example.com',
    VISITOR_IP_HEADER: 'X-Test-Visitor',
    // From 127.0.0.1 come the browsers themselves: `visitorAt` can give them another IP.
    TRUSTED_PROXY: `${knownProxy} 127.0.0.1`,
    // The clock is stopped, so a minute never passes. All the files share an IP, so its limit is out of the way.
    CODES_PER_VISITOR_HOUR: '1000',
    CODES_PER_MINUTE: '10',
    CODES_PER_HOUR: '30',
    CODES_PER_DAY: '30',
    EMAILS_PER_DAY: '1000',
    // Enough for the Feed to have more than one page.
    POSTS_PER_DAY: '24',
  },
});

process.once('SIGTERM', () => app.kill('SIGTERM'));
app.once('exit', async (code) => {
  await Promise.all([postgres.stop(), mail.stop()]);
  process.exit(code ?? 0);
});

/** Keeps every email instead of sending it. The tests read them at this port. */
async function startMail(port: number) {
  const container = await new GenericContainer('axllent/mailpit:v1.35.1')
    .withExposedPorts(1025, { container: 8025, host: port })
    .withWaitStrategy(Wait.forHttp('/readyz', 8025))
    .start();
  return { url: `smtp://${container.getHost()}:${container.getMappedPort(1025)}`, stop: () => container.stop() };
}
