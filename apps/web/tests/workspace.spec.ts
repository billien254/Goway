import { expect, test } from '@playwright/test';

test('workspace endpoint returns a noncacheable 503 without staging configuration', async ({request}) => {
  const response = await request.get('/api/workspace?organizationId=00000000-0000-4000-8000-000000000010');
  expect(response.status()).toBe(503);
  expect(response.headers()['cache-control']).toBe('private, no-store');
  await expect(response.json()).resolves.toEqual({ error: 'workspace_service_unavailable' });
});
