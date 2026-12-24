import { expect, test, type Page } from '@playwright/test';
const env=process.env;
const trip=env.GOWAY_BROWSER_TRIP!;
const otherTrip=env.GOWAY_BROWSER_OTHER_TRIP!;
const checkpoint=(name:string)=>console.log('GOWAY_BROWSER_CHECKPOINT '+name);
test.describe.configure({mode:'serial'});
async function signIn(page:Page,actor:'DRIVER'|'DISPATCHER'|'FOREIGN'){
  await page.goto('/staging');
  await page.getByLabel('Staging email').fill(env['GOWAY_BROWSER_'+actor+'_EMAIL']!);
  await page.getByLabel('Password').fill(env['GOWAY_BROWSER_'+actor+'_PASSWORD']!);
  await page.getByRole('button',{name:'Sign in'}).click();
  await expect(page).toHaveURL(/\/staging\/workspace$/);
  await page.getByRole('button',{name:'Load my workspaces'}).click();
}
async function open(page:Page,name:string){
  await page.getByLabel('Workspace').selectOption({label:name});
  await page.getByRole('button',{name:'Open workspace'}).click();
  await page.getByRole('button',{name:'Load trips'}).click();
}
function select(page:Page,id:string){return page.getByRole('combobox',{name:'Trip',exact:true}).selectOption(id);}
async function review(page:Page){
  await expect(page.getByRole('heading',{name:'Recorded completion'})).toBeVisible();
  await expect(page.getByText('Duration: 15 min')).toBeVisible();
  await expect(page.getByText('Actual: 2026-12-19 23:55 EAT to 2026-12-20 00:10 EAT')).toBeVisible();
  await expect(page.getByText('Distance: 120 km · Consumed: 12 L · Trip-attributed cost: KSh 2160.00')).toBeVisible();
}
test('assigned driver records real disposable completion and replays after lost response',async({page})=>{
  test.skip(env.GOWAY_BROWSER_PHASE!=='record');
  checkpoint('driver-signin');
  await signIn(page,'DRIVER');
  checkpoint('driver-workspace');
  await expect(page.getByLabel('Workspace').getByRole('option',{name:'Synthetic Beta'})).toHaveCount(0);
  await open(page,'Synthetic Alpha');
  await expect(page.getByRole('combobox',{name:'Trip',exact:true})).toBeVisible();
  await expect(page.getByRole('combobox',{name:'Trip',exact:true}).locator('option[value="'+otherTrip+'"]')).toHaveCount(0);
  await select(page,trip);
  checkpoint('driver-input');
  await page.getByLabel('Actual start (Nairobi time, EAT)').fill('2026-12-19T23:55');
  await page.getByLabel('Actual end (Nairobi time, EAT)').fill('2026-12-20T00:10');
  await page.getByLabel('Distance (km, up to 2 decimals)').fill('120');
  await page.getByLabel('Fuel consumed (L, up to 3 decimals)').fill('12');
  await page.getByLabel('Trip-attributed fuel cost (KSh, up to 2 decimals)').fill('2160.00');
  checkpoint('driver-first-save');
  const result=page.waitForResponse(r=>new URL(r.url()).pathname==='/staging/workspace'&&r.request().method()==='POST');
  await page.getByRole('button',{name:'Record completion'}).click();
  expect((await result).headers()['cache-control']).toContain('no-store');
  await expect(page.getByText('Save not confirmed.',{exact:false})).toBeVisible();
  await expect(page.getByLabel('Actual end (Nairobi time, EAT)')).not.toBeEditable();
  checkpoint('driver-replay');
  await page.getByRole('button',{name:'Retry same completion'}).click();
  await expect(page.getByText('Completion confirmed.',{exact:false})).toBeVisible();
  checkpoint('driver-reload');
  await page.getByRole('button',{name:'Reload trips'}).click();
  await select(page,trip);
  await review(page);
});
test('dispatcher in fresh browser context reads saved trip',async({page})=>{
  test.skip(env.GOWAY_BROWSER_PHASE!=='record');
  checkpoint('dispatcher-read');
  await signIn(page,'DISPATCHER'); await open(page,'Synthetic Alpha'); await select(page,trip); await review(page);
});
test('foreign tenant sees no Alpha trip',async({page})=>{
  test.skip(env.GOWAY_BROWSER_PHASE!=='record');
  checkpoint('foreign-read');
  await signIn(page,'FOREIGN');
  await expect(page.getByLabel('Workspace').getByRole('option',{name:'Synthetic Alpha'})).toHaveCount(0);
  await open(page,'Synthetic Beta');
  await expect(page.getByRole('combobox',{name:'Trip',exact:true})).toBeVisible();
  await expect(page.getByRole('combobox',{name:'Trip',exact:true}).locator('option[value="'+trip+'"]')).toHaveCount(0);
});
test('revoked driver cannot load a workspace in fresh context',async({page})=>{
  test.skip(env.GOWAY_BROWSER_PHASE!=='revoked');
  checkpoint('revoked-read');
  await signIn(page,'DRIVER');
  await expect(page.getByText('No active workspaces are assigned to this account.')).toBeVisible();
  await expect(page.getByRole('button',{name:'Load trips'})).toHaveCount(0);
  await expect(page.getByLabel('Workspace')).toHaveCount(0);
});
