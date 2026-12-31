import { expect, test, type Locator } from '@playwright/test';
import { signUp } from './account';
import { visitorAt } from './known-proxy';

test.use({ locale: 'en-GB', timezoneId: 'Europe/Madrid', ...visitorAt('198.51.100.81') });

const screens = {
  phone: { hasMouse: false, screen: { viewport: { width: 360, height: 740 }, hasTouch: true, isMobile: true } },
  'phone held sideways': { hasMouse: false, screen: { viewport: { width: 740, height: 360 }, hasTouch: true, isMobile: true } },
  'wide screen': { hasMouse: true, screen: { viewport: { width: 1280, height: 800 } } },
  'narrow window': { hasMouse: true, screen: { viewport: { width: 360, height: 740 } } },
};

for (const [name, { hasMouse, screen }] of Object.entries(screens)) {
  test.describe(`on a ${name}`, () => {
    test.use(screen);

    test(hasMouse ? 'the form opens with the cursor in the title' : 'the form opens with the focus in its layer and in no field', async ({ page }) => {
      const opened = async (form: Locator) => {
        // Until then the layer has not placed the focus yet.
        await expect(form.and(page.locator('dialog:modal'))).toBeVisible();
        await expect(hasMouse ? form.getByLabel('Title') : form.getByRole('link', { name: 'Close' })).toBeFocused();
      };
      const adding = page.getByRole('dialog', { name: 'Add an Opportunity' });
      const details = page.getByRole('dialog', { name: 'Details' });

      await page.goto('/opportunities/new');
      await signUp(page, `form.${name.replaceAll(' ', '.')}@example.com`, `Form ${name}`);

      await test.step('adding, from its own address and from the Timeline', async () => {
        await expect(page).toHaveURL('/opportunities/new');
        await page.reload();
        await opened(adding);
        await adding.getByRole('link', { name: 'Close' }).click();
        await expect(page.getByRole('dialog')).toHaveCount(0);
        await page.getByRole('navigation').getByRole('link', { name: 'Add' }).click();
        await opened(adding);
      });

      await test.step('trying to save leads to what is missing', async () => {
        const add = adding.getByRole('button', { name: 'Add', exact: true });
        await add.click();
        await expect(adding.getByLabel('Title')).toBeFocused();
        await adding.getByLabel('Title').fill('Aurora scholarship');
        await add.click();
        await expect(adding.getByLabel('Closes')).toBeFocused();
        await adding.getByLabel('Closes').fill('2027-03-20');
        await add.click();
        await expect(details).toBeVisible();
      });
      const address = page.url();

      await test.step('editing', async () => {
        await details.getByRole('link', { name: 'Edit' }).click();
        await opened(page.getByRole('dialog', { name: 'Edit' }));
      });

      for (const [link, title] of [
        ['Duplicate', 'Duplicate'],
        ['Publish in the Feed', 'Publish in the Feed'],
      ] as const) {
        await test.step(link, async () => {
          await page.goto(address);
          await expect(page.locator('dialog:modal')).toBeVisible();
          await details.getByRole('button', { name: 'More' }).click();
          await page.getByRole('link', { name: link }).click();
          await opened(page.getByRole('dialog', { name: title }));
        });
      }
    });
  });
}
