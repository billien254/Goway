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
  await expect(page.getByRole('article',{name:'GW-101'}).getByText('10.0 L/100 km')).toBeVisible();
  await expect(page.getByRole('article',{name:'GW-101'}).getByText('18.00 KSh/km')).toBeVisible();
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

test('commercial snapshot reports independent matched denominators at phone width', async ({page}) => {
  await page.setViewportSize({width: 360,height: 760});
  await page.goto('/');
  await page.getByRole('button',{name:'Commercial',exact:true}).click();
  const summary = page.getByRole('article',{name:'Sample fuel and cost coverage'});
  await expect(summary).toContainText('including an open trip. Not a completed-trip or fleet-wide report.');
  await expect(summary).toContainText('Known distance: 150.00 km (3/3 rows).');
  for (const name of ['Consumption','Attributed cost']) {
    const metric = summary.getByRole('region',{name});
    await expect(metric).toContainText('1/3 rows · 120.00 km matched · 80.0% of known distance');
  }
  await expect(summary.getByRole('region',{name:'Consumption'})).toContainText('10.0 L/100 km');
  await expect(summary.getByRole('region',{name:'Attributed cost'})).toContainText('18.00 KSh/km');
  await page.getByRole('button',{name:/GW-309/}).click();
  await expect(summary).toContainText('10.0 L/100 km');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  await page.getByRole('button',{name:'Personal',exact:true}).click();
  await expect(summary).toHaveCount(0);
});

test('first-run guide is accessible and launches each fictional experience', async ({page})=>{
  for(const width of [360,1280]){
    await page.setViewportSize({width,height:800});
    await page.goto('/');
    const guide=page.getByRole('button',{name:'Getting started',exact:true});
    await expect(guide).toHaveAttribute('aria-expanded','false');
    await guide.click();
    await expect(page.getByRole('heading',{name:'Getting started with GoWay'})).toBeVisible();
    await expect(page.getByText('Nothing here starts navigation, tracks you, sends a trip or changes a real fleet.',{exact:false})).toBeVisible();
    await page.getByRole('button',{name:'Explore Business',exact:true}).click();
    await expect(page.getByRole('heading',{name:'Business trip ledger'})).toBeVisible();
    await expect(guide).toHaveAttribute('aria-expanded','false');
    await guide.click();
    await page.getByRole('button',{name:'Explore Commercial',exact:true}).click();
    await expect(page.getByRole('heading',{name:'Vehicle movement'})).toBeVisible();
    await guide.click();
    await page.getByRole('button',{name:'Explore Personal',exact:true}).click();
    await expect(page.getByRole('heading',{name:'Plan a sample route'})).toBeVisible();
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  }
});

test('pointer glow and page transitions respect reduced-motion settings',async({page})=>{
  await page.setViewportSize({width:1280,height:800});
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.goto('/');
  const visual=page.locator('.hero-visual');
  await visual.hover({position:{x:30,y:30}});
  await expect.poll(()=>visual.evaluate(el=>(el as HTMLElement).style.getPropertyValue('--glow-x'))).toMatch(/%$/);
  await page.mouse.move(3,3);
  await page.emulateMedia({reducedMotion:'reduce'});
  await visual.hover({position:{x:150,y:80}});
  await expect.poll(()=>visual.evaluate(el=>(el as HTMLElement).style.getPropertyValue('--glow-x'))).toBe('');
  await page.getByRole('button',{name:'Business',exact:true}).click();
  await expect(page.getByRole('heading',{name:'Business trip ledger'})).toBeVisible();
  expect(await page.locator('.view-flow').evaluate(el=>getComputedStyle(el).animationName)).toBe('none');
  expect(await page.evaluate(()=>getComputedStyle(document.documentElement).scrollBehavior)).toBe('auto');
});

test('GoWay uses a distinct navy and blue theme with high contrast actions',async({page})=>{
  await page.goto('/');
  const primary=page.getByRole('button',{name:'Show sample route'});
  expect(await primary.evaluate(el=>getComputedStyle(el).backgroundColor)).toBe('rgb(131, 189, 255)');
  expect(await primary.evaluate(el=>getComputedStyle(el).color)).toBe('rgb(7, 28, 54)');
  expect(await page.evaluate(()=>getComputedStyle(document.documentElement).backgroundColor)).toBe('rgb(8, 19, 37)');
});

test('keyboard guide handoff preserves focus and the next action at phone width', async ({page}) => {
  await page.setViewportSize({width:360,height:760});
  await page.emulateMedia({reducedMotion:'reduce'});
  const guide = page.getByRole('button',{name:'Getting started',exact:true});
  for (const [experience, heading, next] of [
    ['Personal','Plan a sample route','Starting point'],
    ['Business','Business trip ledger','Choose another experience'],
    ['Commercial','Vehicle movement','GW-101'],
  ] as const) {
    await page.goto('/');
    await page.keyboard.press('Tab');
    await expect(page.getByRole('link',{name:'GoWay'})).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(guide).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('heading',{name:'Getting started with GoWay'})).toBeFocused();
    for (const choice of ['Personal','Business','Commercial']) {
      await page.keyboard.press('Tab');
      await expect(page.getByRole('button',{name:'Explore '+choice,exact:true})).toBeFocused();
      if (choice === experience) break;
    }
    await page.keyboard.press('Enter');
    const destination = page.getByRole('heading',{name:heading,exact:true});
    await expect(destination).toBeFocused();
    await expect(destination).toBeInViewport();
    await expect(guide).toHaveAttribute('aria-expanded','false');
    await page.keyboard.press('Tab');
    if (experience === 'Personal') {
      await expect(page.getByRole('combobox',{name:new RegExp('^'+next)})).toBeFocused();
    } else {
      await expect(page.getByRole('button',{name:new RegExp(next)})).toBeFocused();
    }
    if (experience === 'Business') {
      await page.keyboard.press('Enter');
      await expect(page.getByRole('button',{name:'Business',exact:true})).toBeFocused();
      await page.keyboard.press('Tab');
      await expect(page.getByRole('button',{name:'Commercial',exact:true})).toBeFocused();
    }
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  }
});

test('keyboard guide can close to its toggle without changing experience', async ({page}) => {
  await page.setViewportSize({width:360,height:760});
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.goto('/');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  for(const name of ['Explore Personal','Explore Business','Explore Commercial']){
    await page.keyboard.press('Tab');
    await expect(page.getByRole('button',{name,exact:true})).toBeFocused();
  }
  await page.keyboard.press('Tab'); // Connection and privacy disclosure.
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button',{name:'Close guide and return'})).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('button',{name:'Getting started'})).toBeFocused();
  await expect(page.getByRole('heading',{name:'Plan a sample route'})).toBeVisible();
  await page.keyboard.press('Tab');
  await expect(page.getByText('Install this web pilot',{exact:true})).toBeFocused();
});
