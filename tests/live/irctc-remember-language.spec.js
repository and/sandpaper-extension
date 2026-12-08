// Live check for tweaks/irctc/remember-language.
//
// Opens IRCTC's public booking page with the extension loaded and checks that the
// language choice is remembered across reloads. No sign-in is needed.
//
// IRCTC uses bot protection. If the automated browser is blocked, the checks are
// skipped with a warning ("could not check") instead of failing, because a block
// says nothing about whether the tweak works.
//
// With MOCK=1 it runs against a hand-written stand-in page, which proves the tweak's
// logic and this harness but nothing about the real site.
const fs = require('fs');
const path = require('path');
const { test, expect } = require('@playwright/test');
const { launchWithExtension } = require('./extension');

const MOCK = !!process.env.MOCK;
const URL = 'https://www.irctc.co.in/nget/train-search';
const KEY = 'sandpaper:irctc-language';

test.describe('irctc / remember-language', () => {
  test.describe.configure({ mode: 'serial' });
  let context;
  let page;
  let blocked = null;

  const popupButton = (name) => page.locator('p-dialog .ui-dialog button', { hasText: new RegExp(`^\\s*${name}\\s*$`) });
  const topBarLink = (name) => page.locator('app-header a', { hasText: new RegExp(`^\\s*${name}\\s*$`) });
  const saved = () => page.evaluate((key) => localStorage.getItem(key), KEY);

  async function open() {
    try {
      await page.goto(URL, { waitUntil: 'domcontentloaded', timeout: 45_000 });
    } catch (e) {
      blocked = `IRCTC could not be reached (${String(e.message).split('\n')[0]})`;
      return;
    }
    try {
      await page.locator('app-header').first().waitFor({ state: 'attached', timeout: 20_000 });
    } catch (e) {
      const title = await page.title().catch(() => '');
      blocked = `IRCTC did not serve its page to the automated browser (title: "${title}")`;
    }
  }

  // Reload mid-test; if the site stops answering, stop with "could not check", not a failure.
  async function reopen() {
    await open();
    test.skip(!!blocked, `could not check: ${blocked}`);
  }

  test.beforeAll(async () => {
    context = await launchWithExtension();
    page = await context.newPage();
    if (MOCK) {
      const html = fs.readFileSync(path.join(__dirname, 'fixtures', 'mock-irctc.html'), 'utf8');
      await context.route('https://www.irctc.co.in/**', (route) => route.fulfill({ contentType: 'text/html', body: html }));
    }
    await open();
    if (blocked) console.log(`::warning::irctc/remember-language could not be checked: ${blocked}`);
  });

  test.beforeEach(() => {
    test.skip(!!blocked, `could not check: ${blocked}`);
  });

  test.afterAll(async () => {
    if (page) {
      fs.mkdirSync('test-results', { recursive: true });
      await page.screenshot({ path: 'test-results/irctc-remember-language.png' }).catch(() => {});
    }
    if (context) await context.close();
  });

  test('the language pop-up still appears on a first visit', async () => {
    await expect(
      popupButton('English'),
      'no language pop-up: IRCTC may have removed it or started saving the choice, so the tweak may be able to retire'
    ).toBeVisible({ timeout: 20_000 });
    await expect(popupButton('हिंदी')).toBeVisible();
    expect(await saved(), 'nothing should be remembered before the first choice').toBeNull();
  });

  test('choosing English is remembered and answered after a reload', async () => {
    await popupButton('English').click();
    await expect.poll(saved, { message: 'the choice was not saved' }).toBe('en');
    await reopen();
    await expect(topBarLink('हिंदी'), 'the top bar should offer Hindi, meaning the page is in English').toBeVisible({ timeout: 20_000 });
    await expect(popupButton('English'), 'the pop-up should have been answered automatically').toHaveCount(0, { timeout: 20_000 });
  });

  test('switching with the top-bar link is remembered too', async () => {
    await topBarLink('हिंदी').click();
    await expect.poll(saved, { message: 'the top-bar switch was not saved' }).toBe('hi');
    await reopen();
    await expect(topBarLink('English'), 'the top bar should offer English, meaning the page opened in Hindi').toBeVisible({ timeout: 20_000 });
    await expect(popupButton('English')).toHaveCount(0, { timeout: 20_000 });
  });
});
