// Starts Chromium with the Sandpaper extension loaded from the repo root.
const path = require('path');
const fs = require('fs');
const os = require('os');
const crypto = require('crypto');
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

// Chrome derives an unpacked extension's id from its folder path.
function extensionId() {
  const hex = crypto.createHash('sha256').update(EXTENSION_DIR).digest('hex').slice(0, 32);
  return [...hex].map((c) => String.fromCharCode(97 + parseInt(c, 16))).join('');
}

module.exports = { launchWithExtension, extensionId, EXTENSION_DIR };
