/**
 * The first visit after starting is from a browser with cookies, as in production, so `src/proxy.ts` is the one
 * that prepares the sign-in. Next.js gives it a copy of the code of its own, and the pages must work with it.
 */
export default async function firstVisit() {
  await fetch(`http://localhost:${process.env.BROWSER_TEST_PORT}/`, { headers: { cookie: 'some=cookie' } });
}
