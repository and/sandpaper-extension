// Saves a signed-in GitHub session for the live check.
//
//   npm run auth
//
// A browser window opens. Sign in to the TEST account yourself (this script never
// sees or stores the password), then come back here and press Enter. The session
// cookies are written to .auth/github.json, which is git-ignored.
const fs = require('fs');
const readline = require('readline');
const { chromium } = require('@playwright/test');

(async () => {
  const browser = await chromium.launch({ headless: false });
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.goto('https://github.com/login');

  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  await new Promise((resolve) => rl.question('Sign in to the test account in the browser, then press Enter here... ', resolve));
  rl.close();

  const state = await context.storageState();
  state.cookies = state.cookies.filter((c) => /(^|\.)github\.com$/.test(c.domain));
  state.origins = [];
  fs.mkdirSync('.auth', { recursive: true });
  fs.writeFileSync('.auth/github.json', JSON.stringify(state));
  await browser.close();

  console.log('\nSaved .auth/github.json. Store it as a repository secret with:');
  console.log('  base64 < .auth/github.json | tr -d "\\n" | gh secret set GH_STORAGE_STATE');
})();
