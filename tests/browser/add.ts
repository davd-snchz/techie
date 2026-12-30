import { expect, type Page } from '@playwright/test';

/** Adds an Opportunity from the bar and goes back to the Timeline. */
export async function add(page: Page, title: string, dates: Partial<Record<'Opens' | 'Closes' | 'Starts' | 'Ends', string>>, facts?: { closesAt: string; link: string; category: string; place: string }) {
  await page.getByRole('navigation').getByRole('link', { name: 'Add' }).click();
  await page.getByLabel('Title').fill(title);
  for (const [field, day] of Object.entries(dates)) await page.getByLabel(field, { exact: true }).fill(day);
  if (facts) {
    await page.getByRole('button', { name: 'Add time (Closes)' }).click();
    await page.getByLabel('Time', { exact: true }).fill(facts.closesAt);
    await page.getByText('More details').click();
    await page.getByLabel('Link').fill(facts.link);
    await page.getByLabel(facts.category).check();
    await page.getByLabel('Place').fill(facts.place);
  }
  await page.getByRole('dialog').getByRole('button', { name: 'Add', exact: true }).click();
  await expect(page.getByRole('dialog', { name: 'Details' })).toBeVisible();
  await page.getByRole('link', { name: 'Close' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
}
