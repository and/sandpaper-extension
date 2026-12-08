// Live check for tweaks/github/conflict-hover.
//
// Opens a real GitHub conflict editor with the extension loaded and checks that
// hovering each "Accept ..." link tints the conflict block the way the tweak
// promises. If GitHub changes the editor's markup, or builds this in natively,
// this is the test that goes red.
//
// Needs two things from the environment:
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
const LABEL = /^Accept (current|incoming|both) changes?$/i;

function storageState() {
  const raw = process.env.GH_STORAGE_STATE;
  if (!raw) return null;
  return JSON.parse(Buffer.from(raw, 'base64').toString('utf8'));
}

test.describe('github / conflict-hover', () => {
  test.skip(!MOCK && !CONFLICT_URL, 'CONFLICT_URL is not set');
  test.skip(!MOCK && !process.env.GH_STORAGE_STATE, 'GH_STORAGE_STATE is not set');

  let context;
  let page;

  test.beforeAll(async () => {
    context = await launchWithExtension({ storageState: MOCK ? null : storageState() });
    page = await context.newPage();
    if (MOCK) {
      const html = fs.readFileSync(path.join(__dirname, 'fixtures', 'mock-conflict.html'), 'utf8');
      await context.route('https://github.com/**', (route) =>
        route.fulfill({ contentType: 'text/html', body: html })
      );
    }
    await page.goto(CONFLICT_URL, { waitUntil: 'domcontentloaded' });
  });

  test.afterAll(async () => {
    if (page) {
      // Keep the editor's markup so a failure can be diagnosed. Only the editor is saved,
      // never the whole page: the full page carries the signed-in account's form tokens.
      fs.mkdirSync('test-results', { recursive: true });
      const editor = page.locator('.CodeMirror, .cm-editor').first();
      if (await editor.count()) {
        fs.writeFileSync('test-results/conflict-editor.html', await editor.evaluate((el) => el.outerHTML));
        await editor.screenshot({ path: 'test-results/conflict-editor.png' }).catch(() => {});
      } else {
        fs.writeFileSync('test-results/conflict-editor.html', '<!-- no .CodeMirror or .cm-editor element was found on the page -->');
      }
    }
    if (context) await context.close();
  });

  test('the page is still a conflict editor', async () => {
    // Fails with a clear reason if the login expired or the PR stopped being conflicted.
    expect(page.url(), 'redirected away: login expired, or the PR is no longer conflicted').toContain('/conflicts');
    await expect(
      page.getByText(LABEL).first(),
      'no "Accept ..." links found: GitHub may have renamed or removed them'
    ).toBeVisible({ timeout: 20_000 });
    await expect(page.getByText(/^<<<<<<< /).first(), 'no conflict markers rendered').toBeVisible();
  });

  for (const [kind, expectCurrent, expectIncoming] of [
    ['current', 'chp-keep', 'chp-drop'],
    ['incoming', 'chp-drop', 'chp-keep'],
    ['both', 'chp-keep', 'chp-keep'],
  ]) {
    test(`hovering "Accept ${kind}" marks the right lines`, async () => {
      const link = page.getByText(new RegExp(`^Accept ${kind} changes?$`, 'i')).first();
      await link.scrollIntoViewIfNeeded();
      await link.hover();

      const result = await page.evaluate(() => {
        const text = (el) => el.textContent.replace(/[​‌﻿]/g, '');
        const lines = [...document.querySelectorAll('.CodeMirror-line, .cm-line')];
        const start = lines.findIndex((l) => l.classList.contains('chp-marker') && text(l).startsWith('<<<<<<<'));
        if (start === -1) return { found: false, lineCount: lines.length };
        const out = { found: true, current: [], incoming: [], markers: 1 };
        let side = 'current';
        for (let i = start + 1; i < lines.length; i++) {
          const t = text(lines[i]);
          const cls = [...lines[i].classList].filter((c) => c.startsWith('chp-')).join(' ');
          if (t.startsWith('>>>>>>>')) { if (cls === 'chp-marker') out.markers++; break; }
          if (side === 'current' && /^=======\s*$/.test(t)) { if (cls === 'chp-marker') out.markers++; side = 'incoming'; continue; }
          out[side].push(cls);
        }
        return out;
      });

      expect(result.found, `no highlighted conflict block after hover (editor lines seen: ${result.lineCount})`).toBe(true);
      expect(result.markers, 'all three marker lines should be dimmed').toBe(3);
      expect(result.current.length, 'current side has no lines').toBeGreaterThan(0);
      expect(result.incoming.length, 'incoming side has no lines').toBeGreaterThan(0);
      expect([...new Set(result.current)]).toEqual([expectCurrent]);
      expect([...new Set(result.incoming)]).toEqual([expectIncoming]);

      // Moving away clears the tint.
      await page.mouse.move(0, 0);
      await expect(page.locator('.chp-keep, .chp-drop, .chp-marker')).toHaveCount(0);
    });
  }

  test('GitHub has not built this in', async () => {
    // With the tweak's own classes out of the picture, hovering should change nothing.
    // If GitHub starts highlighting on hover itself, this fails and the tweak can retire.
    const snapshot = () =>
      page.evaluate(() =>
        [...document.querySelectorAll('.CodeMirror-line, .cm-line')]
          .map((l) => `${l.className.replace(/\bchp-\S+/g, '').trim()}|${getComputedStyle(l).backgroundColor}`)
          .join('\n')
      );
    await page.addStyleTag({ content: '.chp-keep,.chp-drop,.chp-marker{background-color:initial!important}' });
    await page.mouse.move(0, 0);
    const before = await snapshot();
    await page.getByText(LABEL).first().hover();
    const during = await snapshot();
    expect(during, 'lines changed on hover without the tweak: GitHub may now do this natively').toBe(before);
  });
});
