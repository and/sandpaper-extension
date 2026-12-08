// Checks the extension's own settings page: switching a tweak off stops it from
// running, and switching it back on brings it back. Always uses a stand-in page,
// because this tests Sandpaper itself, not a website.
const fs = require('fs');
const path = require('path');
const { test, expect } = require('@playwright/test');
const { launchWithExtension, extensionId } = require('./extension');

const CONFLICT_URL = 'https://github.com/sandpaper-test/mock/pull/1/conflicts';

test.describe('settings / switching tweaks on and off', () => {
  test.describe.configure({ mode: 'serial' });
  let context;
  let settings;
  let page;

  const toggle = () => settings.locator('input[aria-labelledby="t-github-conflict-hover"]');
  const hoverAccept = async () => {
    await page.goto(CONFLICT_URL, { waitUntil: 'domcontentloaded' });
    await page.getByText(/^Accept current change$/).first().hover();
    await page.waitForTimeout(500);
    return page.locator('.chp-keep').count();
  };

  test.beforeAll(async () => {
    context = await launchWithExtension();
    const html = fs.readFileSync(path.join(__dirname, 'fixtures', 'mock-conflict.html'), 'utf8');
    await context.route('https://github.com/**', (route) => route.fulfill({ contentType: 'text/html', body: html }));
    settings = await context.newPage();
    await settings.goto(`chrome-extension://${extensionId()}/options/options.html`);
    page = await context.newPage();
  });

  test.afterAll(async () => {
    if (context) await context.close();
  });

  test('every tweak is listed and on by default', async () => {
    await expect(settings.locator('.tweak')).not.toHaveCount(0);
    const boxes = settings.locator('.tweak input[role="switch"]');
    const total = await boxes.count();
    for (let i = 0; i < total; i++) await expect(boxes.nth(i)).toBeChecked();
    await expect(settings.locator('#summary')).toHaveText(`${total} of ${total} on`);
    expect(await hoverAccept(), 'the tweak should run while switched on').toBeGreaterThan(0);
  });

  test('a switched-off tweak does not run', async () => {
    await toggle().uncheck({ force: true });
    await expect(settings.locator('#saved')).toContainText('Saved');
    expect(await hoverAccept(), 'the tweak ran although it is switched off').toBe(0);
  });

  test('search narrows the list to matching sites and tweaks', async () => {
    await settings.fill('#search', 'irctc');
    await expect(settings.locator('.site:visible h3')).toHaveText(['IRCTC']);
    await settings.fill('#search', 'no such tweak');
    await expect(settings.locator('#empty')).toBeVisible();
    await settings.fill('#search', '');
  });

  test('switching it back on brings it back', async () => {
    await toggle().check({ force: true });
    await expect(settings.locator('#saved')).toContainText('Saved');
    expect(await hoverAccept()).toBeGreaterThan(0);
  });
});
