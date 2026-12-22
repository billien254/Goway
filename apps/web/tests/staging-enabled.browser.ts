import { expect, test } from '@playwright/test';

const stagingSession = '__Host-goway-stage-session';

test('sign in, load choices, reject revoked access and sign out using a synthetic provider', async ({ page, context }) => {
  const landing = await page.goto('/staging/workspace');
  await expect(page).toHaveURL(/\/staging$/);
  expect(landing?.headers()['cache-control']).toContain('no-store');
  expect(landing?.headers()['x-frame-options']).toBe('DENY');
  await page.getByLabel('Staging email').fill('pilot@example.test');
  await page.getByLabel('Password').fill('wrong-fixture-password');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('status')).toHaveText('Could not sign in with those details.');
  await expect(page).toHaveURL(/\/staging$/);
  expect((await context.cookies()).some(cookie => cookie.name.startsWith(stagingSession))).toBe(false);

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

for (const [label, password, message] of [
  ['throttled', 'fixture-signin-throttled', 'Too many sign-in attempts. Wait a few minutes and try again.'],
  ['unavailable', 'fixture-signin-unavailable', 'Staging is unavailable. Try again later.'],
] as const) {
  test(`sign-in stays signed out when the provider is ${label}`, async ({ page, context }) => {
    await page.goto('/staging');
    await page.getByLabel('Staging email').fill('pilot@example.test');
    await page.getByLabel('Password').fill(password);
    const submitted = page.waitForResponse(response => new URL(response.url()).pathname === '/staging' &&
      response.request().method() === 'POST');
    await page.getByRole('button', { name: 'Sign in' }).click();
    const result = await submitted;
    expect(result.headers()['cache-control']).toContain('no-store');
    expect((await result.headersArray()).some(({ name, value }) =>
      name.toLowerCase() === 'set-cookie' && value.startsWith(stagingSession))).toBe(false);
    expect((await result.text()).includes('private-fixture-provider-detail')).toBe(false);
    await expect(page.getByRole('status')).toHaveText(message);
    await expect(page).toHaveURL(/\/staging$/);
    expect((await context.cookies()).some(cookie => cookie.name.startsWith(stagingSession))).toBe(false);
    await page.goto('/staging/workspace');
    await expect(page).toHaveURL(/\/staging$/);
    await expect(page.getByRole('heading', { name: 'Choose a workspace' })).toHaveCount(0);
  });
}

for (const accepted of [true, false]) {
  test(accepted ? 'refresh rotates the browser session and reads fresh membership' :
    'rejected refresh clears the browser session and returns no workspace', async ({ page, context }) => {
    await page.goto('/staging');
    await page.getByLabel('Staging email').fill('pilot@example.test');
    await page.getByLabel('Password').fill(accepted ? 'fixture-refresh-success' : 'fixture-refresh-rejected');
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page).toHaveURL(/\/staging\/workspace$/);

    const readSession = async () => (await context.cookies()).filter(({ name }) =>
      name === stagingSession || name.startsWith(stagingSession + '.'));
    const before = await readSession();
    expect(before.length).toBeGreaterThan(0);

    const onLoad = page.waitForResponse(response => new URL(response.url()).pathname === '/staging/workspace' &&
      response.request().method() === 'POST');
    await page.getByRole('button', { name: 'Load my workspaces' }).click();
    const load = await onLoad;
    expect(load.ok()).toBe(true);
    const cache = load.headers()['cache-control']?.split(',').map(directive => directive.trim());
    expect(cache).toContain('no-store');
    expect(cache).not.toContain('public');
    const changed = (await load.headersArray()).some(({ name, value }) =>
      name.toLowerCase() === 'set-cookie' &&
      (value.startsWith(stagingSession + '=') || value.startsWith(stagingSession + '.')));
    expect(changed).toBe(true);

    if (accepted) {
      await expect(page.getByLabel('Workspace').getByRole('option', { name: 'Fixture Alpha' })).toHaveCount(1);
      await expect(page.getByLabel('Workspace').getByRole('option', { name: 'Fixture Beta' })).toHaveCount(0);
      const after = await readSession();
      expect(after.length).toBeGreaterThan(0);
      // Boolean assertions avoid putting even the synthetic cookie values into test output.
      expect(after.some(cookie => !before.some(old => old.name === cookie.name && old.value === cookie.value))).toBe(true);
      expect(after.every(cookie => cookie.httpOnly && cookie.secure && cookie.sameSite === 'Lax')).toBe(true);
      await page.getByLabel('Workspace').selectOption({ label: 'Fixture Alpha' });
      await page.getByRole('button', { name: 'Open workspace' }).click();
      await expect(page.getByRole('heading', { name: 'Fixture Alpha' })).toBeVisible();
      await expect(page.getByText('Workspace role: driver')).toBeVisible();
    } else {
      await expect(page.getByRole('status')).toHaveText('Sign in again before opening a workspace.');
      await expect(page.getByLabel('Workspace')).toHaveCount(0);
      expect((await readSession()).length).toBe(0);
      const landing = await page.goto('/staging/workspace');
      await expect(page).toHaveURL(/\/staging$/);
      expect(landing?.headers()['cache-control']).toContain('no-store');
    }
  });
}
