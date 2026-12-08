const { defineConfig } = require('@playwright/test');

module.exports = defineConfig({
  testDir: 'tests/live',
  timeout: 60_000,
  retries: process.env.CI ? 1 : 0,
  workers: 1,
  reporter: [['list'], ['html', { open: 'never' }]],
  outputDir: 'test-results',
});
