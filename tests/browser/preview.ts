import type { APIRequestContext } from '@playwright/test';

/** What a program that shows shared links, such as WhatsApp, finds in the head of a page. */
export async function previewOf(request: APIRequestContext, address: string, language?: string) {
  const answer = await request.get(address, { headers: { 'user-agent': 'WhatsApp/2.24', ...(language && { 'accept-language': language }) } });
  const [head = ''] = (await answer.text()).split('</head>');
  const says = Object.fromEntries(
    [...head.matchAll(/<meta (?:property|name)="((?:og|twitter):[^"]+)" content="([^"]*)"/g)].map(([, name, content]) => [name!, plain(content!)]),
  );
  return { head, says };
}

/** An image as it is given to anyone, with the size that is written in the file itself. */
export async function imageAt(request: APIRequestContext, address: string) {
  const answer = await request.get(address);
  const file = await answer.body();
  return { status: answer.status(), type: answer.headers()['content-type'], format: file.toString('latin1', 1, 4), width: file.readUInt32BE(16), height: file.readUInt32BE(20), bytes: file.length };
}

const plain = (text: string) =>
  text.replaceAll('&#x27;', "'").replaceAll('&quot;', '"').replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&amp;', '&');
