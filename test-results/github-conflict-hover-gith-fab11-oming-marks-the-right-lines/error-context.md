# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: github-conflict-hover.spec.js >> github / conflict-hover >> hovering "Accept incoming" marks the right lines
- Location: tests/live/github-conflict-hover.spec.js:82:5

# Error details

```
Error: no highlighted conflict block after hover (editor lines seen: 9)

expect(received).toBe(expected) // Object.is equality

Expected: true
Received: false
```

# Test source

```ts
  4   | // hovering each "Accept ..." link tints the conflict block the way the tweak
  5   | // promises. If GitHub changes the editor's markup, or builds this in natively,
  6   | // this is the test that goes red.
  7   | //
  8   | // Needs two things from the environment:
  9   | //   CONFLICT_URL      a pull request's /conflicts page that stays conflicted
  10  | //   GH_STORAGE_STATE  base64 of a Playwright storage state for an account that
  11  | //                     can open that page (see tests/live/README.md)
  12  | //
  13  | // With MOCK=1 it serves a hand-written stand-in page instead, which only proves
  14  | // that this harness works; it says nothing about the real GitHub.
  15  | const fs = require('fs');
  16  | const path = require('path');
  17  | const { test, expect } = require('@playwright/test');
  18  | const { launchWithExtension } = require('./extension');
  19  | 
  20  | const MOCK = !!process.env.MOCK;
  21  | const CONFLICT_URL = MOCK
  22  |   ? 'https://github.com/sandpaper-test/mock/pull/1/conflicts'
  23  |   : process.env.CONFLICT_URL;
  24  | const LABEL = /^Accept (current|incoming|both) changes?$/i;
  25  | 
  26  | function storageState() {
  27  |   const raw = process.env.GH_STORAGE_STATE;
  28  |   if (!raw) return null;
  29  |   return JSON.parse(Buffer.from(raw, 'base64').toString('utf8'));
  30  | }
  31  | 
  32  | test.describe('github / conflict-hover', () => {
  33  |   test.skip(!MOCK && !CONFLICT_URL, 'CONFLICT_URL is not set');
  34  |   test.skip(!MOCK && !process.env.GH_STORAGE_STATE, 'GH_STORAGE_STATE is not set');
  35  | 
  36  |   let context;
  37  |   let page;
  38  | 
  39  |   test.beforeAll(async () => {
  40  |     context = await launchWithExtension({ storageState: MOCK ? null : storageState() });
  41  |     page = await context.newPage();
  42  |     if (MOCK) {
  43  |       const html = fs.readFileSync(path.join(__dirname, 'fixtures', 'mock-conflict.html'), 'utf8');
  44  |       await context.route('https://github.com/**', (route) =>
  45  |         route.fulfill({ contentType: 'text/html', body: html })
  46  |       );
  47  |     }
  48  |     await page.goto(CONFLICT_URL, { waitUntil: 'domcontentloaded' });
  49  |   });
  50  | 
  51  |   test.afterAll(async () => {
  52  |     if (page) {
  53  |       // Keep the editor's markup so a failure can be diagnosed. Only the editor is saved,
  54  |       // never the whole page: the full page carries the signed-in account's form tokens.
  55  |       fs.mkdirSync('test-results', { recursive: true });
  56  |       const editor = page.locator('.CodeMirror, .cm-editor').first();
  57  |       if (await editor.count()) {
  58  |         fs.writeFileSync('test-results/conflict-editor.html', await editor.evaluate((el) => el.outerHTML));
  59  |         await editor.screenshot({ path: 'test-results/conflict-editor.png' }).catch(() => {});
  60  |       } else {
  61  |         fs.writeFileSync('test-results/conflict-editor.html', '<!-- no .CodeMirror or .cm-editor element was found on the page -->');
  62  |       }
  63  |     }
  64  |     if (context) await context.close();
  65  |   });
  66  | 
  67  |   test('the page is still a conflict editor', async () => {
  68  |     // Fails with a clear reason if the login expired or the PR stopped being conflicted.
  69  |     expect(page.url(), 'redirected away: login expired, or the PR is no longer conflicted').toContain('/conflicts');
  70  |     await expect(
  71  |       page.getByText(LABEL).first(),
  72  |       'no "Accept ..." links found: GitHub may have renamed or removed them'
  73  |     ).toBeVisible({ timeout: 20_000 });
  74  |     await expect(page.getByText(/^<<<<<<< /).first(), 'no conflict markers rendered').toBeVisible();
  75  |   });
  76  | 
  77  |   for (const [kind, expectCurrent, expectIncoming] of [
  78  |     ['current', 'chp-keep', 'chp-drop'],
  79  |     ['incoming', 'chp-drop', 'chp-keep'],
  80  |     ['both', 'chp-keep', 'chp-keep'],
  81  |   ]) {
  82  |     test(`hovering "Accept ${kind}" marks the right lines`, async () => {
  83  |       const link = page.getByText(new RegExp(`^Accept ${kind} changes?$`, 'i')).first();
  84  |       await link.scrollIntoViewIfNeeded();
  85  |       await link.hover();
  86  | 
  87  |       const result = await page.evaluate(() => {
  88  |         const text = (el) => el.textContent.replace(/[​‌﻿]/g, '');
  89  |         const lines = [...document.querySelectorAll('.CodeMirror-line, .cm-line')];
  90  |         const start = lines.findIndex((l) => l.classList.contains('chp-marker') && text(l).startsWith('<<<<<<<'));
  91  |         if (start === -1) return { found: false, lineCount: lines.length };
  92  |         const out = { found: true, current: [], incoming: [], markers: 1 };
  93  |         let side = 'current';
  94  |         for (let i = start + 1; i < lines.length; i++) {
  95  |           const t = text(lines[i]);
  96  |           const cls = [...lines[i].classList].filter((c) => c.startsWith('chp-')).join(' ');
  97  |           if (t.startsWith('>>>>>>>')) { if (cls === 'chp-marker') out.markers++; break; }
  98  |           if (side === 'current' && /^=======\s*$/.test(t)) { if (cls === 'chp-marker') out.markers++; side = 'incoming'; continue; }
  99  |           out[side].push(cls);
  100 |         }
  101 |         return out;
  102 |       });
  103 | 
> 104 |       expect(result.found, `no highlighted conflict block after hover (editor lines seen: ${result.lineCount})`).toBe(true);
      |                                                                                                                  ^ Error: no highlighted conflict block after hover (editor lines seen: 9)
  105 |       expect(result.markers, 'all three marker lines should be dimmed').toBe(3);
  106 |       expect(result.current.length, 'current side has no lines').toBeGreaterThan(0);
  107 |       expect(result.incoming.length, 'incoming side has no lines').toBeGreaterThan(0);
  108 |       expect([...new Set(result.current)]).toEqual([expectCurrent]);
  109 |       expect([...new Set(result.incoming)]).toEqual([expectIncoming]);
  110 | 
  111 |       // Moving away clears the tint.
  112 |       await page.mouse.move(0, 0);
  113 |       await expect(page.locator('.chp-keep, .chp-drop, .chp-marker')).toHaveCount(0);
  114 |     });
  115 |   }
  116 | 
  117 |   test('GitHub has not built this in', async () => {
  118 |     // With the tweak's own classes out of the picture, hovering should change nothing.
  119 |     // If GitHub starts highlighting on hover itself, this fails and the tweak can retire.
  120 |     const snapshot = () =>
  121 |       page.evaluate(() =>
  122 |         [...document.querySelectorAll('.CodeMirror-line, .cm-line')]
  123 |           .map((l) => `${l.className.replace(/\bchp-\S+/g, '').trim()}|${getComputedStyle(l).backgroundColor}`)
  124 |           .join('\n')
  125 |       );
  126 |     await page.addStyleTag({ content: '.chp-keep,.chp-drop,.chp-marker{background-color:initial!important}' });
  127 |     await page.mouse.move(0, 0);
  128 |     const before = await snapshot();
  129 |     await page.getByText(LABEL).first().hover();
  130 |     const during = await snapshot();
  131 |     expect(during, 'lines changed on hover without the tweak: GitHub may now do this natively').toBe(before);
  132 |   });
  133 | });
  134 | 
```