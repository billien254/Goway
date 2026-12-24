import { expect, test } from '@playwright/test';

test('static artifact serves only fictional journeys without provider calls or app storage',async({page,context,baseURL,request})=>{
  const external:string[]=[];
  const operations:string[]=[];
  const pageErrors:string[]=[];
  await context.route('**/*',async route=>{
    const req=route.request(),url=new URL(req.url());
    if (url.origin!==baseURL) {external.push(url.origin);await route.abort();return;}
    operations.push(req.method());
    await route.continue();
  });
  page.on('pageerror', error=>pageErrors.push(error.message));
  const root=await page.goto('/');
  expect(root?.status()).toBe(200);
  expect(root?.headers()['permissions-policy']).toContain('geolocation=()');
  expect(root?.headers()['x-robots-tag']).toContain('noindex');
  expect(root?.headers()['x-content-type-options']).toBe('nosniff');
  expect(root?.headers()['content-security-policy']).toContain("connect-src 'self'");
  expect(root?.headers()['set-cookie']).toBeUndefined();
  await expect(page.getByText('Sample data only. No live GPS, road conditions or navigation.')).toBeVisible();
  await page.getByRole('button',{name:'Show sample route'}).click();
  await expect(page.getByText('7.4 km · 22 min')).toBeVisible();
  await page.getByRole('button',{name:'Business',exact:true}).click();
  await expect(page.getByText('Actual duration: 15 min')).toBeVisible();
  await page.getByRole('button',{name:'Commercial',exact:true}).click();
  await expect(page.getByText('Sample fuel and cost coverage')).toBeVisible();
  await expect(page.getByRole('region',{name:'Consumption'})).toContainText('10.0 L/100 km');
  expect(await page.evaluate(async()=>({workers:(await navigator.serviceWorker.getRegistrations()).length,cache:await caches.keys(),local:localStorage.length,session:sessionStorage.length}))).toEqual({workers:0,cache:[],local:0,session:0});
  expect(await context.cookies()).toEqual([]);
  for (const path of ['/staging','/staging/workspace','/api/workspace?organizationId=fixture','/.env','/package.json','/_headers','/supabase/migrations','/not-a-real-path']) {
    const result=await request.get(path,{maxRedirects:0});
    expect(result.status(),path).toBe(404);
    expect(result.headers()['set-cookie']).toBeUndefined();
    expect(await result.text()).not.toContain('Staging email');
  }
  expect((await request.post('/api/workspace',{data:{fixture:true}})).status()).toBe(404);
  expect(external).toEqual([]);
  expect(operations.length).toBeGreaterThan(0);
  expect([...new Set(operations)]).toEqual(['GET']);
  expect(pageErrors).toEqual([]);
});
