import { expect, test } from '@playwright/test';

const stagingSession = '__Host-goway-stage-session';

test('sign in, load choices, reject revoked access and sign out using a synthetic provider', async ({ page, context }) => {
  const landing = await page.goto('/staging/workspace');
  await expect(page).toHaveURL(/\/staging$/);
  expect(landing?.headers()['cache-control']).toContain('no-store');
  expect(landing?.headers()['x-frame-options']).toBe('DENY');
  await expect(page.locator('link[rel="manifest"]')).toHaveCount(0);
  await page.getByText('Getting started with staging',{exact:true}).click();
  await expect(page.getByText('Use the fictional email and password your administrator assigned.',{exact:false})).toBeVisible();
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
  await expect(page.locator('link[rel="manifest"]')).toHaveCount(0);
  expect(await page.evaluate(async () => ({workers:(await navigator.serviceWorker.getRegistrations()).length, cacheNames:await caches.keys()}))).toEqual({workers:0,cacheNames:[]});
  const session = (await context.cookies()).filter(cookie => cookie.name.startsWith('__Host-goway-stage-session'));
  expect(session.length).toBeGreaterThan(0);
  expect(session.every(cookie => cookie.httpOnly && cookie.secure && cookie.sameSite === 'Lax')).toBe(true);
  expect(await page.evaluate(() => document.cookie)).not.toContain('__Host-goway-stage-session');

  await page.getByText('Workspace walkthrough',{exact:true}).click();
  await expect(page.getByText('Choose Load my workspaces, select your authorized workspace',{exact:false})).toBeVisible();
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
      await page.getByRole('button', { name: 'Load trips' }).click();
      await expect(page.getByRole('combobox', { name: 'Trip', exact: true })).toBeVisible();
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

test.describe('trip completion', () => {
  test.use({ timezoneId: process.env.GOWAY_TEST_BROWSER_TZ ?? 'America/Los_Angeles' });
  test('staging records a Nairobi overnight trip, freezes ambiguous save and retries exactly', async ({ page }) => {
    await page.goto('/staging');
    await page.getByLabel('Staging email').fill('pilot@example.test');
    await page.getByLabel('Password').fill('fixture-only-password');
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page).toHaveURL(/\/staging\/workspace$/);
    await page.getByRole('button', { name: 'Load my workspaces' }).click();
    await page.getByLabel('Workspace').selectOption({ label: 'Fixture Alpha' });
    await page.getByRole('button', { name: 'Open workspace' }).click();
    await page.getByRole('button', { name: 'Load trips' }).click();
    await page.getByRole('combobox', { name: 'Trip', exact: true }).selectOption('1ac32a9f-6ad0-42e1-a429-672954d67c00');
    await page.getByLabel('Actual start (Nairobi time, EAT)').fill('2026-12-19T23:55');
    await page.getByLabel('Actual end (Nairobi time, EAT)').fill('2026-12-20T00:10');
    await page.getByLabel('Distance (km, up to 2 decimals)').fill('120');
    await page.getByLabel('Fuel consumed (L, up to 3 decimals)').fill('12');
    await page.getByLabel('Trip-attributed fuel cost (KSh, up to 2 decimals)').fill('2160.00');
    const response = page.waitForResponse(r => new URL(r.url()).pathname === '/staging/workspace' && r.request().method() === 'POST');
    await page.getByRole('button', { name: 'Record completion' }).click();
    expect((await response).headers()['cache-control']).toContain('no-store');
    await expect(page.getByText('No save was attempted.', { exact: false })).toBeVisible();
    await expect(page.getByLabel('Trip-attributed fuel cost (KSh, up to 2 decimals)')).toHaveValue('2160.00');
    await expect(page.getByLabel('Actual end (Nairobi time, EAT)')).toBeEditable();
    await page.getByRole('button', { name: 'Retry access and save' }).click();
    await expect(page.getByText('Save not confirmed.', { exact: false })).toBeVisible();
    await expect(page.getByLabel('Trip-attributed fuel cost (KSh, up to 2 decimals)')).toHaveValue('2160.00');
    await expect(page.getByLabel('Actual end (Nairobi time, EAT)')).not.toBeEditable();
    await expect(page.getByText('private-fixture-provider-detail')).toHaveCount(0);
    await page.getByRole('button', { name: 'Retry same completion' }).click();
    await expect(page.getByText('Completion confirmed.', { exact: false })).toBeVisible();
    await page.getByRole('button', { name: 'Reload trips' }).click();
    await page.getByRole('combobox', { name: 'Trip', exact: true }).selectOption('1ac32a9f-6ad0-42e1-a429-672954d67c00');
    await expect(page.getByRole('heading', { name: 'Recorded completion' })).toBeVisible();
    await expect(page.getByText('Duration: 15 min')).toBeVisible();
    await expect(page.getByText('Distance: 120 km · Consumed: 12 L · Trip-attributed cost: KSh 2160.00')).toBeVisible();
    await page.getByLabel('Workspace').selectOption({ label: 'Fixture Beta' });
    await expect(page.getByRole('heading', { name: 'Recorded completion' })).toHaveCount(0);
    await page.getByRole('button', { name: 'Open workspace' }).click();
    await expect(page.getByText('This workspace is not available to your account.')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Load trips' })).toHaveCount(0);
  });
});

test('trial flag off does not enable trial UI',async ({page})=>{
  test.skip(process.env.GOWAY_TEST_TRIAL_DISABLED !== '1');
  await page.goto('/staging');
  await page.getByLabel('Staging email').fill('pilot@example.test');
  await page.getByLabel('Password').fill('fixture-only-password');
  await page.getByRole('button',{name:'Sign in'}).click();
  await expect(page).toHaveURL(/\/staging\/workspace$/);
  await expect(page.getByRole('region',{name:'Personal trial'})).toHaveCount(0);
  await page.getByRole('button',{name:'Load my workspaces'}).click();
  await page.getByLabel('Workspace').selectOption({label:'Fixture Alpha'});
  await page.getByRole('button',{name:'Open workspace'}).click();
  await expect(page.getByRole('heading',{name:'Fixture Alpha'})).toBeVisible();
  await expect(page.getByRole('region',{name:'Organization trial'})).toHaveCount(0);
});
test('trial UI checks explicit scope, stale identity, uncertain start and workspace switch',async ({page})=>{
  test.skip(process.env.GOWAY_TEST_TRIAL_DISABLED==='1');
  await page.goto('/staging');
  await page.getByLabel('Staging email').fill('pilot@example.test');
  await page.getByLabel('Password').fill('fixture-only-password');
  await page.getByRole('button',{name:'Sign in'}).click();
  await expect(page).toHaveURL(/\/staging\/workspace$/);
  const personal=page.getByRole('region',{name:'Personal trial'});
  await expect(personal.getByRole('button',{name:'Start free trial'})).toHaveCount(0);
  const read=page.waitForResponse(r=>new URL(r.url()).pathname==='/staging/workspace'&&r.request().method()==='POST');
  await personal.getByRole('button',{name:'Check trial status'}).click();
  expect((await read).headers()['cache-control']).toContain('no-store');
  await expect(personal.getByText('Ready to start your one-calendar-month trial.')).toBeVisible();
  await personal.locator('input[name="expectedActor"]').evaluate((input:HTMLInputElement)=>{input.value='9e0a7118-e94e-4443-adc4-3d9e96a39d36'});
  await personal.getByRole('button',{name:'Start free trial'}).click();
  await expect(personal.getByText('Trial access is unavailable to this account.',{exact:false})).toBeVisible();
  await expect(personal.getByRole('button',{name:'Start free trial'})).toHaveCount(0);
  await personal.getByRole('button',{name:'Check trial status'}).click();
  await expect(personal.getByText('Ready to start your one-calendar-month trial.')).toBeVisible();
  await personal.getByRole('button',{name:'Start free trial'}).click();
  await expect(personal.getByText('Trial start not confirmed.',{exact:false})).toBeVisible();
  await expect(personal.getByText('private-fixture-provider-detail')).toHaveCount(0);
  await personal.getByRole('button',{name:'Retry same trial'}).click();
  await expect(personal.getByText('Trial active.')).toBeVisible();
  await expect(personal.getByText('Expires: 2027-02-28 09:00:00.123456 EAT')).toBeVisible();
  await page.getByRole('button',{name:'Load my workspaces'}).click();
  await page.getByLabel('Workspace').selectOption({label:'Fixture Alpha'});
  await page.getByRole('button',{name:'Open workspace'}).click();
  const org=page.getByRole('region',{name:'Organization trial'});
  await org.getByRole('button',{name:'Check trial status'}).click();
  await expect(org.getByText('Only an authorized organization admin can start the trial.')).toBeVisible();
  await expect(org.getByRole('button',{name:'Start free trial'})).toHaveCount(0);
  await org.getByRole('button',{name:'Refresh trial status'}).click();
  await page.getByLabel('Workspace').selectOption({label:'Fixture Beta'});
  await expect(org).toHaveCount(0);
  await page.getByRole('button',{name:'Open workspace'}).click();
  await expect(page.getByText('This workspace is not available to your account.')).toBeVisible();
  await expect(org).toHaveCount(0);
  await expect(personal.getByText('Trial active.')).toBeVisible();
  await page.getByRole('button',{name:'Sign out'}).click();
  await expect(page).toHaveURL(/\/staging$/);
  await expect(personal).toHaveCount(0);
});
