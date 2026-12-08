// Live check for tweaks/github/conflict-diff.
//
// Opens a GitHub conflict editor with the extension loaded and checks that the
// "Show differences" link appears beside the "Accept ..." links, that clicking it
// marks the lines and words that differ between the two sides, and that clicking
// it again clears everything.
//
// Uses the same environment as the conflict-hover check:
//   CONFLICT_URL      a pull request's /conflicts page that stays conflicted
//   GH_STORAGE_STATE  base64 of a Playwright storage state for an account that
//                     can open that page (see tests/live/README.md)
//
// With MOCK=1 it serves a hand-written stand-in page instead, which only proves
// that this harness works; it says nothing about the real GitHub.
const fs = require('fs');
const path = require('path');
const { test, expect } = require('@playwright/test');
const { launchWithExtension } = require('./extension');

const MOCK = !!process.env.MOCK;
const CONFLICT_URL = MOCK
  ? 'https://github.com/sandpaper-test/mock/pull/1/conflicts'
  : process.env.CONFLICT_URL;

function storageState() {
  const raw = process.env.GH_STORAGE_STATE;
  if (!raw) return null;
  return JSON.parse(Buffer.from(raw, 'base64').toString('utf8'));
}

// What the tweak has marked on the page right now.
const marks = (page) =>
  page.evaluate(() => {
    const texts = (name) => (CSS.highlights && CSS.highlights.get(name) ? [...CSS.highlights.get(name)].map((r) => r.toString()) : []);
    const lines = (cls) => [...document.querySelectorAll(`.${cls}`)].map((l) => l.textContent);
    return {
      on: document.documentElement.classList.contains('spcd-on'),
      same: lines('spcd-same'),
      changed: lines('spcd-changed'),
      only: lines('spcd-only'),
      current: texts('spcd-current'),
      incoming: texts('spcd-incoming'),
      summaries: [...document.querySelectorAll('.spcd-summary')].map((s) => s.textContent),
    };
  });

test.describe('github / conflict-diff', () => {
  test.skip(!MOCK && !CONFLICT_URL, 'CONFLICT_URL is not set');
  test.skip(!MOCK && !process.env.GH_STORAGE_STATE, 'GH_STORAGE_STATE is not set');

  let context;
  let page;

  test.beforeAll(async () => {
    context = await launchWithExtension({ storageState: MOCK ? null : storageState() });
    page = await context.newPage();
    if (MOCK) {
      const html = fs.readFileSync(path.join(__dirname, 'fixtures', 'mock-conflict-diff.html'), 'utf8');
      await context.route('https://github.com/**', (route) =>
        route.fulfill({ contentType: 'text/html', body: html })
      );
    }
    await page.goto(CONFLICT_URL, { waitUntil: 'domcontentloaded' });
  });

  test.afterAll(async () => {
    if (context) await context.close();
  });

  test('a "Show differences" link sits beside each "Accept both changes"', async () => {
    expect(page.url(), 'redirected away: login expired, or the PR is no longer conflicted').toContain('/conflicts');
    await expect(
      page.getByText(/^Accept both changes?$/i).first(),
      'no "Accept ..." links found: GitHub may have renamed or removed them'
    ).toBeVisible({ timeout: 20_000 });
    const conflicts = await page.getByText(/^Accept both changes?$/i).count();
    await expect(page.locator('.spcd-toggle')).toHaveCount(conflicts);
    await expect(page.locator('.spcd-toggle').first()).toHaveText('Show differences');
    const before = await marks(page);
    expect(before.on, 'nothing is highlighted until the link is clicked').toBe(false);
    expect([...before.same, ...before.changed, ...before.only]).toEqual([]);
  });

  test('clicking it marks what differs', async () => {
    await page.locator('.spcd-toggle').first().click();
    await expect(page.locator('.spcd-toggle').first()).toHaveText('Hide differences');
    await expect(page.locator('.spcd-summary').first()).toHaveText(/\d+ of \d+ lines? differs?|Both sides are identical|Scroll down/);
    const m = await marks(page);
    expect(m.on).toBe(true);
    expect(m.same.length + m.changed.length + m.only.length, 'no line was marked').toBeGreaterThan(0);
    if (MOCK) {
      expect(m.summaries).toEqual(['2 of 3 lines differ', '1 of 2 lines differ']);
      expect(m.same).toEqual([
        '- Opening hours are nine to five on weekdays.',
        '- Opening hours are nine to five on weekdays.',
        'shared line',
        'shared line',
      ]);
      expect(m.changed.length).toBe(4);
      expect(m.only).toEqual(['a line only the incoming side has']);
      // "two" spans its own element in the stand-in page, as syntax colouring does on GitHub.
      expect(m.current).toEqual(['two']);
      expect(m.incoming).toEqual(['three', ' A receipt is needed.', 'a line only the incoming side has']);
    } else if (m.changed.length || m.only.length) {
      expect(m.current.length + m.incoming.length, 'lines differ but no words were highlighted').toBeGreaterThan(0);
    }
  });

  test('it changes nothing in the file', async () => {
    const text = () => page.evaluate(() => [...document.querySelectorAll('.CodeMirror-line, .cm-line')].map((l) => l.textContent).join('\n'));
    const shown = await text();
    await page.locator('.spcd-toggle').first().click();
    await expect(page.locator('.spcd-toggle').first()).toHaveText('Show differences');
    expect(await text(), 'the editor text changed').toBe(shown);
  });

  test('clicking it again clears everything', async () => {
    const m = await marks(page);
    expect(m.on).toBe(false);
    expect([...m.same, ...m.changed, ...m.only, ...m.current, ...m.incoming]).toEqual([]);
    expect(m.summaries.every((s) => s === '')).toBe(true);
  });
});
