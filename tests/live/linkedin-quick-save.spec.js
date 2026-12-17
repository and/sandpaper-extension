const path = require('path');
const { test, expect } = require('@playwright/test');
const { launchWithExtension } = require('./extension');

test('LinkedIn bookmark uses the matching post menu', async () => {
  test.skip(!process.env.MOCK, 'Requires a signed-in LinkedIn feed. Check manually without changing live saved posts.');
  const context = await launchWithExtension();
  try {
    const page = await context.newPage();
    await page.route('https://www.linkedin.com/**', route => route.fulfill({
      path: path.join(__dirname, 'fixtures/mock-linkedin.html'),
    }));
    await page.goto('https://www.linkedin.com/feed/');
    const posts = page.locator('article');
    const first = posts.first();
    const bookmark = first.locator('footer .spqs-bookmark');
    await expect(bookmark).toHaveAccessibleName('Save post');
    await expect(first.locator('footer span:has([aria-label="Send"]) + .spqs-bookmark + small')).toHaveAccessibleName('57 reactions');
    await bookmark.click();
    await expect(first).toHaveAttribute('data-saved', 'yes');
    await expect(bookmark).toHaveAccessibleName('Unsave post');
    await bookmark.press('Enter');
    await expect(first).not.toHaveAttribute('data-saved');
    await first.evaluate(post => {
      const next = post.cloneNode(true);
      next.querySelector('.spqs-bookmark').remove();
      for (const label of ['Send', 'Repost']) {
        const control = document.createElement('div');
        control.role = 'button';
        control.ariaLabel = label;
        control.textContent = label;
        next.querySelector('[aria-label="' + label + '"]').replaceWith(control);
      }
      next.querySelector('header button').ariaLabel = 'More options';
      next.dataset.portal = '';
      next.dataset.saved = 'yes';
      post.after(next);
    });
    await expect(page.locator('.spqs-bookmark')).toHaveCount(2);
    const second = posts.nth(1);
    const other = second.locator('.spqs-bookmark');
    await other.click();
    await expect(other).toHaveAccessibleName('Unsave post');
    await expect(second).toHaveAttribute('data-saved', 'yes');
    await other.click();
    await expect(second).not.toHaveAttribute('data-saved');
    await other.click();
    await expect(second).toHaveAttribute('data-saved', 'yes');
    await expect(first).not.toHaveAttribute('data-saved');
    await expect(page.locator('[role=menu]')).toHaveCount(0);
    // A second interaction must cancel a pending action before the delayed menu opens.
    await other.click();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('menuitem', { name: 'Unsave', exact: true })).toBeVisible();
    await expect(second).toHaveAttribute('data-saved', 'yes');
  } finally {
    await context.close();
  }
});
