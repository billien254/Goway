import { expect, test } from '@playwright/test';
test('personal route and missing mode guidance at phone width', async ({page}) => {
  await page.setViewportSize({width: 375,height: 750});
  await page.goto('/');
  await expect(page.getByText('Sample data only. No live GPS, road conditions or navigation.')).toBeVisible();
  await page.getByRole('button',{name:'Show sample route'}).click();
  await expect(page.getByText('7.4 km · 22 min')).toBeVisible();
  await page.getByLabel('Travel mode').selectOption('Walking');
  await expect(page.getByText('7.4 km · 22 min')).toHaveCount(0);
  await page.getByRole('button',{name:'Show sample route'}).click();
  await expect(page.getByText('No sample route for that combination.',{exact:false})).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
});
test('business and commercial show actual vs planned and missing fuel', async ({page}) => {
  await page.goto('/');
  await page.getByRole('button',{name:'Business',exact:true}).click();
  await expect(page.getByRole('heading',{name:'Business trip ledger'})).toBeVisible();
  await expect(page.getByText('Actual duration: 75 min')).toBeVisible();
  await page.getByRole('button',{name:'Commercial',exact:true}).click();
  await expect(page.getByText('Offline',{exact:true})).toBeVisible();
  await expect(page.getByText('10.0 L/100 km')).toBeVisible();
  await expect(page.getByText('18.00 KSh/km')).toBeVisible();
  await page.getByRole('button',{name:/GW-204/}).click();
  await expect(page.getByText('75 min',{exact:true}).last()).toBeVisible();
  await expect(page.getByText('Unavailable',{exact:true})).toHaveCount(4);
});
test('overnight trip shows both Nairobi dates and an offline last-seen date', async ({page}) => {
  await page.setViewportSize({width: 375,height: 750});
  await page.goto('/');
  await page.getByRole('button',{name:'Business',exact:true}).click();
  await expect(page.getByText('Actual window: 2026-12-19 23:55 EAT to 2026-12-20 00:10 EAT')).toBeVisible();
  await expect(page.getByText('Actual duration: 15 min')).toBeVisible();
  await page.getByRole('button',{name:'Commercial',exact:true}).click();
  const courier = page.getByRole('button',{name:/GW-309/});
  await expect(courier).toContainText('Last seen 2026-12-19 23:55 EAT');
  await expect(courier).toContainText('Offline');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
});
