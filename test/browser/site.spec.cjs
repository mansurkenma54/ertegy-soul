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
  if (page.viewportSize().width === 390) {
    await page.locator('#soundButton').tap();
    await expect(page.locator('#soundButton')).toHaveAttribute('aria-pressed', 'true');
  }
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

test('language switch, profiles, parent settings, and EPUB work together', async ({ page }) => {
  await page.goto('/');
  await page.locator('#interfaceLanguage').selectOption('kk');
  await expect(page.locator('html')).toHaveAttribute('lang', 'kk');
  await expect(page.locator('#libraryNav .nav-label')).toHaveText('Менің кітапханам');
  await page.locator('#interfaceLanguage').selectOption('ru');
  await expect(page.locator('#libraryNav .nav-label')).toHaveText('Моя библиотека');
  await page.locator('#interfaceLanguage').selectOption('en');
  await expect(page.locator('#libraryNav .nav-label')).toHaveText('My Library');
  await page.locator('#hero-1-name').fill('Aru');
  await page.locator('#hero-1-relation').fill('sister');
  await page.locator('#hero-1-age').fill('7');
  await page.locator('#hero-1-personality').fill('curious and gentle');
  await page.locator('.store-character').click();
  await page.locator('#hero-1-name').fill('');
  await page.locator('#profilePicker').selectOption('0');
  await page.locator('#loadProfile').click();
  await expect(page.locator('#hero-1-name')).toHaveValue('Aru');
  await page.locator('#parentButton').click();
  await page.locator('#parentPin').fill('1234');
  await page.locator('#parentPin').press('Enter');
  await page.locator('#parentLimit').fill('2');
  await page.locator('#parentTopics').fill('Kindness');
  await page.locator('#saveParent').click();
  await expect(page.locator('#parentStatus')).toHaveText('Parent settings saved.');
  await page.locator('#parentDialog').getByText('Close', { exact: true }).click();
  await page.locator('#sampleGrid button').first().click();
  const download = page.waitForEvent('download');
  await page.locator('#epubButton').click();
  expect((await download).suggestedFilename()).toBe('ertegy-soul.epub');
});

test('story options include reflection and support a sequel', async ({ page }) => {
  const pageText = 'Aru looked at the stars. The owl waved. The garden grew quiet.';
  const pages = Array.from({ length: 6 }, () => ({ text: pageText, illustration_prompt: 'Forest at night', emoji: '🦉' }));
  const questions = ['Who waved?', 'How did the garden feel?', 'What would you say to the owl?'];
  const requests = [];
  await page.route('**/api/generate', async route => {
    const brief = route.request().postDataJSON();
    requests.push(brief);
    await route.fulfill({ json: { title: brief.action === 'continue' ? 'The Next Night' : 'Aru’s Garden', pages, questions, moral: 'We can be kind together.' } });
  });
  await page.goto('/');
  await page.locator('#hero-1-name').fill('Aru');
  await page.locator('#hero-1-relation').fill('sister');
  await page.locator('#hero-1-age').fill('7');
  await page.locator('#hero-1-personality').fill('gentle');
  await page.locator('#wizardNext').click();
  await page.getByRole('button', { name: 'Kindness', exact: true }).click();
  await page.locator('#wizardNext').click();
  await page.locator('#storyLength').selectOption('6');
  await page.locator('#tone').selectOption('funny');
  await page.locator('#setting').selectOption('forest');
  await page.locator('#bedtime').check();
  await page.locator('#askQuestions').check();
  await page.locator('#generateButton').click();
  await expect(page.locator('#pageIndicator')).toHaveText('Page 1 of 7');
  expect(requests[0]).toMatchObject({ tone: 'funny', setting: 'forest', bedtime: true, askQuestions: true });
  for (let index = 2; index <= 7; index += 1) {
    await page.locator('#nextButton').click();
    await expect(page.locator('#pageIndicator')).toHaveText('Page ' + index + ' of 7');
  }
  await expect(page.locator('#bookSpread .questions-page li')).toHaveText(questions);
  await expect(page.locator('#regeneratePage')).toBeDisabled();
  await expect(page.locator('#nextButton')).toBeDisabled();
  await page.locator('#continueStory').click();
  await expect(page.locator('#readerTitle')).toHaveText('The Next Night');
  expect(requests[1]).toMatchObject({ action: 'continue', previousStory: { title: 'Aru’s Garden', ending: pageText } });
});

test('a missing provider opens a personalized offline book with working page tools', async ({ page }) => {
  await page.route('**/api/generate', route => route.fulfill({ status: 503, json: { error: 'No provider' } }));
  await page.goto('/');
  await expect(page.locator('.hero-visual img')).toHaveJSProperty('complete', true);
  await expect(page.locator('#libraryNav svg')).toHaveCount(1);
  await page.locator('#wizardNext').click();
  await expect(page.locator('#hero-1-name')).toHaveAttribute('aria-invalid', 'true');
  await page.locator('#hero-1-name').fill('Ару');
  await page.locator('#hero-1-relation').fill('сіңлім');
  await page.locator('#hero-1-age').fill('7');
  await page.locator('#hero-1-personality').fill('ізденімпаз');
  await page.locator('#wizardNext').click();
  await page.getByRole('button', { name: 'Kindness', exact: true }).click();
  await page.locator('#wizardNext').click();
  await page.locator('#language').selectOption('Kazakh');
  await page.locator('#storyLength').selectOption('6');
  await page.locator('#setting').selectOption('steppe');
  await page.locator('#generateButton').click();
  await expect(page.locator('#readerMode')).toHaveText('Offline story');
  await expect(page.locator('#readerTitle')).toHaveText('Ару және кішкентай шам');
  await expect(page.locator('#readingProgress')).toHaveJSProperty('value', 1);
  await expect(page.locator('#readingProgress')).toHaveJSProperty('max', 6);
  const original = await page.locator('#bookSpread .story-text').textContent();
  await page.locator('#funnierPage').click();
  await expect(page.locator('#actionDialog')).toBeVisible();
  await page.locator('#cancelAction').click();
  await expect(page.locator('#bookSpread .story-text')).toHaveText(original);
  await page.locator('#funnierPage').click();
  await page.locator('#confirmAction').click();
  await expect(page.locator('#bookSpread .story-text')).toContainText('тұмсығын қытықтады');
  await page.locator('#favoriteButton').click();
  await page.locator('#libraryNav').click();
  await page.locator('.rename-story').click();
  await page.locator('#actionInput').fill('Арудың кеші');
  await page.locator('#actionInput').press('Enter');
  await expect(page.locator('#libraryGrid strong')).toHaveText('Арудың кеші');
  await page.locator('.delete-story').click();
  await page.locator('#confirmAction').click();
  await expect(page.locator('#libraryCount')).toHaveText('0');
  await page.locator('#continueStory').click();
  await expect(page.locator('#readerTitle')).toHaveText('Ару және шамдар шеруі');
});
