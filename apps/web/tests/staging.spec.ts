import { expect, test } from '@playwright/test';

test('staging is disabled without explicit config and leaves the fixture demo public', async ({ page }) => {
  await page.goto('/staging/workspace');
  await expect(page).toHaveURL(/\/staging$/);
  await expect(page.getByText('Staging sign-in is not enabled.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Sign in' })).toHaveCount(0);
  await page.getByRole('link', { name: 'Back to fixture demo' }).click();
  await expect(page).toHaveURL(/\/$/);
});
