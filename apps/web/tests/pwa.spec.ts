import { expect, test } from '@playwright/test';

test('fixture homepage exposes standalone pilot manifest and correctly sized local icons', async ({page, request}) => {
  await page.goto('/');
  const manifestLink = page.locator('link[rel="manifest"]');
  await expect(manifestLink).toHaveAttribute('href', '/goway-pilot.webmanifest');
  const response = await request.get('/goway-pilot.webmanifest');
  expect(response.ok()).toBeTruthy();
  expect(response.headers()['content-type']).toMatch(/application\/(manifest\+json|json)/);
  const manifest = await response.json();
  expect(manifest).toMatchObject({id:'/', name:'GoWay Pilot', short_name:'GoWay Pilot',
    start_url:'/', scope:'/', display:'standalone', theme_color:'#091518', background_color:'#091518'});
  expect(manifest.icons.map((icon: {sizes: string; purpose: string}) => [icon.sizes,icon.purpose])).toEqual([
    ['192x192','any'], ['512x512','any'], ['512x512','maskable'],
  ]);
  await expect(page.locator('link[rel="apple-touch-icon"]')).toHaveAttribute('href','/pilot-icons/apple-touch-180.png');
  for (const icon of [...manifest.icons, {src:'/pilot-icons/apple-touch-180.png',sizes:'180x180'}]) {
    expect(icon.src).toMatch(/^\/pilot-icons\/[a-z0-9-]+\.png$/);
    const image = await request.get(icon.src);
    expect(image.ok()).toBeTruthy();
    expect(image.headers()['content-type']).toContain('image/png');
    const bytes = await image.body();
    expect(bytes.subarray(0,8).toString('hex')).toBe('89504e470d0a1a0a');
    expect(`${bytes.readUInt32BE(16)}x${bytes.readUInt32BE(20)}`).toBe(icon.sizes);
    expect(await page.evaluate(async (src) => {
      const image = new Image();
      image.src = src;
      await image.decode();
      return `${image.naturalWidth}x${image.naturalHeight}`;
    }, icon.src)).toBe(icon.sizes);
  }
  expect(await page.evaluate(() => window.isSecureContext)).toBeTruthy();
  const cdp = await page.context().newCDPSession(page);
  const parsed = await cdp.send('Page.getAppManifest');
  expect(parsed.url).toMatch(/\/goway-pilot\.webmanifest$/);
  expect(parsed.errors).toEqual([]);
  expect((await cdp.send('Page.getInstallabilityErrors')).installabilityErrors).toEqual([]);
  await cdp.detach();
  await page.goto('/staging');
  await expect(page.locator('link[rel="manifest"]')).toHaveCount(0);
});

test('connection loss is truthful and no worker or cache stores staging or demo data', async ({page, context}) => {
  await page.setViewportSize({width:360,height:760});
  await page.goto('/');
  await expect(page.getByRole('status')).toContainText('Internet required to open or refresh');
  await page.getByText('Install this web pilot',{exact:true}).click();
  await expect(page.getByText('Android or desktop Chrome/Edge:',{exact:false})).toBeVisible();
  await expect(page.getByText('On iPhone:',{exact:false})).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  await context.setOffline(true);
  await expect(page.getByRole('status')).toContainText('Browser reports no connection');
  await page.getByRole('button',{name:'Commercial',exact:true}).click();
  await expect(page.getByText('Sample fuel and cost coverage',{exact:true})).toBeVisible();
  expect(await page.evaluate(async () => ({
    workers: (await navigator.serviceWorker.getRegistrations()).length,
    cacheNames: await caches.keys(),
  }))).toEqual({workers:0,cacheNames:[]});
  await expect(page.reload({timeout:5000})).rejects.toThrow(/ERR_INTERNET_DISCONNECTED/);
  await context.setOffline(false);
  await page.goto('/');
  await expect(page.getByRole('status')).toContainText('Internet required to open or refresh');
});
