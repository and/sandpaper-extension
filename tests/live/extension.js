// Starts Chromium with the Sandpaper extension loaded from the repo root.
const path = require('path');
const fs = require('fs');
const os = require('os');
const { chromium } = require('@playwright/test');

const EXTENSION_DIR = path.resolve(__dirname, '..', '..');

async function launchWithExtension({ storageState } = {}) {
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'sandpaper-'));
  const context = await chromium.launchPersistentContext(profile, {
    // Extensions need the open-source Chromium build; branded Chrome ignores --load-extension.
    channel: process.env.PW_EXECUTABLE ? undefined : process.env.PW_CHANNEL || 'chromium',
    executablePath: process.env.PW_EXECUTABLE || undefined,
    headless: process.env.HEADED ? false : true,
    args: [
      `--disable-extensions-except=${EXTENSION_DIR}`,
      `--load-extension=${EXTENSION_DIR}`,
    ],
  });
  if (storageState && storageState.cookies) {
    await context.addCookies(storageState.cookies);
  }
  return context;
}

module.exports = { launchWithExtension, EXTENSION_DIR };
