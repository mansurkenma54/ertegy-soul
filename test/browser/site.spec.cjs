const { expect, test } = require('@playwright/test');

test('storybook, library, theme, and keyboard work at the selected width', async ({ page }) => {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('/');
  const samples = page.locator('#sampleGrid button');
  await expect(samples).toHaveCount(4);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize().width);
  await samples.first().click();
  await expect(page.locator('#readerTitle')).toContainText('Lina');
  await page.locator('#bookSpread').focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('#pageIndicator')).toHaveText('Page 2 of 8');
  await page.locator('#prevButton').click();
  await expect(page.locator('#pageIndicator')).toHaveText('Page 1 of 8');
  await page.locator('#favoriteButton').click();
  await expect(page.locator('#libraryCount')).toHaveText('1');
  await page.locator('#themeToggle').click();
  await page.reload();
  await expect(page.locator('body')).toHaveClass('light');
  await expect(page.locator('#libraryCount')).toHaveText('1');
  expect(errors).toEqual([]);
});

test('generation endpoint rejects invalid data and parses JSON responses', async ({ request }) => {
  const response = await request.post('/api/generate', {
    data: { topic: 'Friendship', language: 'Invalid', ageGroup: '6-8', length: 6, characters: [] }
  });
  expect(response.status()).toBe(400);
  expect(await response.json()).toEqual({ error: expect.any(String) });
});
