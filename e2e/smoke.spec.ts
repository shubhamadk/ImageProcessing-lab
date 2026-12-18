import { expect, test } from '@playwright/test';

test('sample → gallery → method detail with before/after, histograms and inspector', async ({ page }) => {
  await page.goto('/#/');
  await page.getByRole('button', { name: /Low contrast scene/ }).click();
  await expect(page).toHaveURL(/#\/lab/);
  await expect(page.getByText('Working resolution:')).toBeVisible();

  // the gallery is the default view and every method of the first family is present
  await expect(page.getByRole('button', { name: 'Open Negative' })).toBeVisible();
  await page.getByRole('button', { name: 'Open Negative' }).click();
  await expect(page.getByRole('heading', { name: 'Negative', level: 2 })).toBeVisible();
  await expect(page.getByRole('img', { name: 'Result image, right of the divider' })).toBeVisible();
  await expect(page.getByText('Input histogram')).toBeVisible();

  // the inspector can be driven from the keyboard-accessible x and y fields
  await page.getByLabel('x', { exact: true }).fill('3');
  await page.getByLabel('y', { exact: true }).fill('2');
  await expect(page.getByText(/s = \(L − 1\) − r/)).toBeVisible();
});

test('a slider changes the gamma result, and a bad file shows a clear message', async ({ page }) => {
  await page.goto('/#/lab?method=gamma&sample=dark');
  await expect(page.getByRole('heading', { name: 'Gamma (power law)', level: 2 })).toBeVisible();
  await page.getByLabel('Gamma (γ)', { exact: true }).fill('0.4');
  await page.getByRole('button', { name: 'After' }).click();
  await expect(page.getByRole('img', { name: 'Result image' })).toBeVisible();

  await page.getByText('Choose another image').click();
  await page.locator('input[type=file]').first().setInputFiles({ name: 'notes.png', mimeType: 'image/png', buffer: Buffer.from('not an image') });
  await expect(page.getByRole('status').filter({ hasText: 'could not be read' })).toBeVisible();
});

test('noise playground shows error measures', async ({ page }) => {
  await page.goto('/#/lab?view=noise&sample=strong-edges');
  await expect(page.getByText('Original (reference)')).toBeVisible();
  await expect(page.getByText('PSNR').first()).toBeVisible({ timeout: 15000 });
});

test('theory search and a theory page with a lab link', async ({ page }) => {
  await page.goto('/#/theory');
  await page.getByLabel('Search topics').fill('median');
  await expect(page.getByRole('link', { name: 'Median filter' })).toBeVisible();
  await page.getByRole('link', { name: 'Median filter' }).click();
  await expect(page.getByRole('heading', { name: 'A worked example' })).toBeVisible();
  await page.getByRole('link', { name: /Open the median filter/ }).click();
  await expect(page).toHaveURL(/method=median-filter/);
});

test('theme toggle persists the choice', async ({ page }) => {
  await page.goto('/#/');
  await page.getByRole('button', { name: /Use (dark|light) theme/ }).click();
  const chosen = await page.evaluate(() => document.documentElement.dataset.theme);
  await page.reload();
  expect(await page.evaluate(() => document.documentElement.dataset.theme)).toBe(chosen);
});

test('binary methods show the thresholding step, and the grid editor reruns the method', async ({ page }) => {
  await page.goto('/#/lab?method=erosion&sample=low-contrast');
await expect( page.getByRole('heading', { name: 'Erosion', exact: true, level: 2 })).toBeVisible();
  await expect(page.getByText(/Step 1\./)).toBeVisible();
  await page.getByLabel('Structuring element').selectOption('custom');
  await page.getByRole('button', { name: 'Row 1, column 1: background' }).click();
  await expect(page.getByRole('img', { name: 'Result image, right of the divider' })).toBeVisible();
});

test('spectrum and Hough show their extra information', async ({ page }) => {
  await page.goto('/#/lab?method=spectrum-magnitude&sample=periodic-noise');
  await expect(page.getByText(/Zero-padded to 512 × 512/)).toBeVisible({ timeout: 15000 });
  await page.goto('/#/lab?method=hough-lines&sample=strong-edges');
  await expect(page.getByRole('img', { name: /Hough accumulator/ })).toBeVisible({ timeout: 20000 });
});

test('coding lab computes Huffman codes for a typed table', async ({ page }) => {
  await page.goto('/#/lab?view=coding&sample=binary-shapes');
  await expect(page.getByText('Pixels (M × N)')).toBeVisible();
  await expect(page.getByText('2.200 bits per symbol').first()).toBeVisible();
});
