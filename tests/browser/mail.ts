import { expect } from '@playwright/test';

type Email = { From: { Address: string }; Subject: string; Text: string };

/** The last email that arrived at an address. It waits until there are as many as `count`. */
export async function lastEmail(address: string, count = 1): Promise<Email> {
  const mail = `http://localhost:${process.env.MAIL_TEST_PORT}/api/v1`;
  let ids: string[] = [];
  await expect(async () => {
    const found = await fetch(`${mail}/search?query=${encodeURIComponent(`to:"${address}"`)}`);
    ids = ((await found.json()) as { messages: { ID: string }[] }).messages.map(({ ID }) => ID);
    expect(ids).toHaveLength(count);
  }).toPass();
  return (await (await fetch(`${mail}/message/${ids[0]}`)).json()) as Email;
}

export const codeIn = ({ Text }: Email) => /^\d{6}/.exec(Text)![0];
