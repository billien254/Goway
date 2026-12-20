import { expect, test } from '@playwright/test';

test('sign in, load choices, reject revoked access and sign out using a synthetic provider', async ({ page, context }) => {
  const landing = await page.goto('/staging/workspace');
  await expect(page).toHaveURL(/\/staging$/);
  expect(landing?.headers()['cache-control']).toContain('no-store');
  expect(landing?.headers()['x-frame-options']).toBe('DENY');
  await page.getByLabel('Staging email').fill('pilot@example.test');
  await page.getByLabel('Password').fill('wrong-fixture-password');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('status')).toHaveText('Could not sign in with those details.');

  await page.getByLabel('Staging email').fill('pilot@example.test');
  await page.getByLabel('Password').fill('fixture-only-password');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).toHaveURL(/\/staging\/workspace$/);
  const session = (await context.cookies()).filter(cookie => cookie.name.startsWith('__Host-goway-stage-session'));
  expect(session.length).toBeGreaterThan(0);
  expect(session.every(cookie => cookie.httpOnly && cookie.secure && cookie.sameSite === 'Lax')).toBe(true);
  expect(await page.evaluate(() => document.cookie)).not.toContain('__Host-goway-stage-session');

  await page.getByRole('button', { name: 'Load my workspaces' }).click();
  await page.getByLabel('Workspace').selectOption({ label: 'Fixture Alpha' });
  await page.getByRole('button', { name: 'Open workspace' }).click();
  await expect(page.getByRole('heading', { name: 'Fixture Alpha' })).toBeVisible();
  await expect(page.getByText('Workspace role: dispatcher')).toBeVisible();

  await page.getByLabel('Workspace').selectOption({ label: 'Fixture Beta' });
  await page.getByRole('button', { name: 'Open workspace' }).click();
  await expect(page.getByText('This workspace is not available to your account.')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Fixture Alpha' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page).toHaveURL(/\/staging$/);
  expect((await context.cookies()).some(cookie => cookie.name.startsWith('__Host-goway-stage-session'))).toBe(false);
  await page.goto('/staging/workspace');
  await expect(page).toHaveURL(/\/staging$/);
});
