import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';

type Prepared = {
  /** Addresses of Techie, by the name of the button that leads to each. */
  links: Record<string, string>;
  /** What a button of Techie would send. */
  form: { to: string; fields: Record<string, string> };
};

/** A site that is not Techie, on another origin, with everything it can prepare so that a visitor of it does something in Techie. */
export async function startOtherSite(techie: string, { links, form }: Prepared) {
  const written = (text: string) => text.replaceAll('&', '&amp;').replaceAll('"', '&quot;');
  const fields = Object.entries(form.fields).map(([name, value]) => `<input type="hidden" name="${written(name)}" value="${written(value)}">`);
  const buttons = Object.entries(links).map(([name, to]) => `<button onclick="location.href = this.value" value="${written(techie + to)}">${name}</button>`);
  buttons.push(`<form method="post" enctype="multipart/form-data" action="${written(techie + form.to)}">${fields.join('')}<button>form</button></form>`);
  // On its page /quiet the browser does not say where the person comes from, and gives "null" as the origin.
  const quiet = '<meta name="referrer" content="no-referrer">';
  const server = createServer(({ url }, answer) => {
    answer.setHeader('content-type', 'text/html').end(`<!doctype html>${url === '/quiet' ? quiet : ''}${buttons.join('')}`);
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  return {
    url: `http://127.0.0.1:${(server.address() as AddressInfo).port}`,
    stop: () => {
      server.closeAllConnections();
      server.close();
    },
  };
}
