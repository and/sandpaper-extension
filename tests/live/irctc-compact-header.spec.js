// Live check for tweaks/irctc/compact-header.
//
// Opens IRCTC's public booking page with the extension loaded and checks that the
// pinned header is tall at the top of the page, shrinks once the page is scrolled,
// and returns when scrolled back. No sign-in is needed.
//
// If IRCTC blocks the automated browser or cannot be reached, the checks are skipped
// with a "could not check" warning. With MOCK=1 it runs against a hand-written
// stand-in page.
const fs = require('fs');
const path = require('path');
const { test, expect } = require('@playwright/test');
const { launchWithExtension } = require('./extension');

const MOCK = !!process.env.MOCK;
const URL = 'https://www.irctc.co.in/nget/train-search';

test.describe('irctc / compact-header', () => {
  test.describe.configure({ mode: 'serial' });
  let context;
  let page;
  let blocked = null;
  let fullHeight = 0;

  const headerHeight = () => page.evaluate(() => Math.round(document.querySelector('.header-fix').getBoundingClientRect().height));
  const scrollTo = async (y) => {
    await page.evaluate((top) => window.scrollTo(0, top), y);
    await page.waitForTimeout(400);
  };

  test.beforeAll(async () => {
    context = await launchWithExtension();
    page = await context.newPage();
    await page.setViewportSize({ width: 1280, height: 720 });
    if (MOCK) {
      const html = fs.readFileSync(path.join(__dirname, 'fixtures', 'mock-irctc-header.html'), 'utf8');
      await context.route('https://www.irctc.co.in/**', (route) => route.fulfill({ contentType: 'text/html', body: html }));
    }
    try {
      await page.goto(URL, { waitUntil: 'domcontentloaded', timeout: 45_000 });
      await page.locator('.header-fix app-header').first().waitFor({ state: 'attached', timeout: 20_000 });
    } catch (e) {
      blocked = `IRCTC could not be reached or did not serve its page (${String(e.message).split('\n')[0]})`;
      console.log(`::warning::irctc/compact-header could not be checked: ${blocked}`);
    }
  });

  test.beforeEach(() => {
    test.skip(!!blocked, `could not check: ${blocked}`);
  });

  test.afterAll(async () => {
    if (page) {
      fs.mkdirSync('test-results', { recursive: true });
      await page.screenshot({ path: 'test-results/irctc-compact-header.png' }).catch(() => {});
    }
    if (context) await context.close();
  });

  test('the header is still tall and pinned at the top of the page', async () => {
    await scrollTo(0);
    fullHeight = await headerHeight();
    expect(fullHeight, 'the header is already slim: IRCTC may have redesigned it, so the tweak may be able to retire').toBeGreaterThan(80);
    expect(await page.evaluate(() => getComputedStyle(document.querySelector('.header-fix')).position)).toBe('fixed');
    await expect(page.locator('app-header .h_head1')).toBeVisible();
  });

  test('scrolling down shrinks it to the menu row', async () => {
    await scrollTo(600);
    await expect(page.locator('html')).toHaveClass(/spch-compact/);
    expect(await headerHeight(), 'the header did not shrink').toBeLessThan(fullHeight * 0.6);
    await expect(page.locator('app-header .h_head1'), 'the top row should be hidden').toBeHidden();
    await expect(page.locator('app-header .h_head2'), 'the menu row should stay').toBeVisible();
  });

  test('scrolling back to the top restores it', async () => {
    await scrollTo(0);
    await expect(page.locator('html')).not.toHaveClass(/spch-compact/);
    expect(await headerHeight()).toBe(fullHeight);
    await expect(page.locator('app-header .h_head1')).toBeVisible();
  });
});
