import { expect, test } from '@playwright/test';

test('navigates across pages, explores Unit 2 gallery/detail/inspector/noise, and links to Theory', async ({
  page,
}) => {
  await page.goto('/#/');
  await expect(page.getByRole('heading', { name: 'Image Processing Lab' })).toBeVisible();

  // Theme toggle persists across reload
  const themeBtn = page.getByRole('button', { name: /Switch to (dark|light) mode/i });
  await themeBtn.click();
  expect(await page.evaluate(() => document.documentElement.dataset.theme)).toBe('dark');
  await page.reload();
  expect(await page.evaluate(() => document.documentElement.dataset.theme)).toBe('dark');

  // Select a sample image -> opens Lab gallery for Unit 2
  await page.getByRole('button', { name: /Low contrast landscape/i }).click();
  await expect(page).toHaveURL(/#\/lab/);
  await expect(page.getByTestId('working-resolution')).toContainText('256 × 256 px');
  await expect(page.getByRole('tab', { name: /Gallery/i })).toHaveAttribute('aria-selected', 'true');

  // Open a method in Detail view and verify histograms + pixel inspector
  await page.getByRole('button', { name: /Median filter/i }).first().click();
  await expect(page.getByRole('tab', { name: /Detail view/i })).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByText('Input histogram')).toBeVisible();
  await expect(page.getByText('Output histogram')).toBeVisible();

  // Click on the before/after canvas to activate Pixel Inspector
  const overlayCanvas = page.getByLabel('Median filter output image');
  await overlayCanvas.click({ position: { x: 40, y: 40 }, force: true });
  await expect(page.getByLabel('Pixel inspector')).toContainText('Sorted values:');

  // Switch to Noise playground and verify MSE/PSNR/SSIM table including Unit 4 filters
  await page.getByRole('tab', { name: /Noise playground/i }).click();
  await expect(page.getByRole('heading', { name: /Restoration comparison/i })).toBeVisible();
  await expect(page.getByRole('cell', { name: 'Median 3×3' })).toBeVisible();
  await expect(page.getByRole('cell', { name: 'Alpha-trimmed 3×3 (d=2)' })).toBeVisible();

  // Switch to Unit 3 Frequency domain and inspect 2-D DCT metrics
  await page.getByRole('button', { name: /^Unit 3:/i }).click();
  await page.getByRole('button', { name: /2-D DCT & coefficient compression/i }).first().click();
  await expect(page.getByLabel('Quantitative metrics')).toContainText('Retained energy');

  // Switch to Unit 4 Restoration & compression and inspect Huffman metrics
  await page.getByRole('button', { name: /^Unit 4:/i }).click();
  await page.getByRole('button', { name: /Huffman coding/i }).first().click();
  await expect(page.getByLabel('Quantitative metrics')).toContainText('Compression ratio CR');

  // Switch to Unit 5 Morphology and verify explicit binarization metadata
  await page.getByRole('button', { name: /^Unit 5:/i }).click();
  await page.getByRole('button', { name: /Connected components/i }).first().click();
  await expect(page.getByLabel('Quantitative metrics')).toContainText('Components found');

  // Switch to Unit 6 Segmentation and verify Otsu threshold metadata
  await page.getByRole('button', { name: /^Unit 6:/i }).click();
  await page.getByRole('button', { name: /Otsu thresholding/i }).first().click();
  await expect(page.getByLabel('Quantitative metrics')).toContainText('Optimal T*');

  // Verify Pipeline builder and Matrix mode tabs
  await page.getByRole('tab', { name: /Pipeline/i }).click();
  await expect(page.getByText('Example pipelines:')).toBeVisible();
  await page.getByRole('tab', { name: /Matrix mode/i }).click();
  await expect(page.getByText('Matrix mode (up to 16 × 16)')).toBeVisible();

  // Verify Practice page quiz and worked solution toggle
  await page.getByRole('link', { name: 'Practice', exact: true }).click();
  await expect(page.getByRole('heading', { name: /Practice & exam numericals/i })).toBeVisible();
  await page.getByRole('button', { name: 'Show worked solution' }).first().click();
  await expect(page.getByText('Final answer:').first()).toBeVisible();

  // Theory page renders Unit 2 & Unit 3 MDX + KaTeX + Try in Lab button
  await page.getByRole('link', { name: 'Theory', exact: true }).click();
  await page.getByRole('link', { name: /Comparison: Ideal vs Butterworth vs Gaussian/i }).click();
  await expect(page.getByRole('heading', { name: /Comparison: Ideal vs Butterworth vs Gaussian/i })).toBeVisible();
  await expect(page.locator('.katex').first()).toBeVisible();
  await page.getByRole('link', { name: 'Theory', exact: true }).click();
  await page.getByRole('link', { name: 'Spatial smoothing filters' }).click();
  await expect(page.getByRole('heading', { name: /Spatial smoothing filters/i })).toBeVisible();
  await expect(page.locator('.katex').first()).toBeVisible();
  await page.getByRole('link', { name: /Try Gaussian smoothing in the lab/i }).click();
  await expect(page).toHaveURL(/method=gaussian-filter/);

  // About page lists sample licences
  await page.getByRole('link', { name: 'About', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Sample image sources and licences' })).toBeVisible();
});
