import {test,expect} from '@playwright/test';
for(const viewport of [{width:390,height:844},{width:1280,height:850}]){
 test(`暖色工作室、延後載入、321與萌萌 ${viewport.width}`,async({page})=>{
  await page.setViewportSize(viewport);
  const errors=[],models=[];page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(r.url().endsWith('.glb'))models.push(r.url());});
  await page.goto('/');await expect(page.locator('#start')).toBeEnabled({timeout:20000});
  expect(models.some(u=>/melo-studio|mengmeng/.test(u))).toBe(false);
  expect(await page.evaluate(()=>getComputedStyle(document.body).backgroundColor)).toBe('rgb(48, 36, 30)');
  await page.screenshot({path:`reports/warm-home-${viewport.width}.png`});
  await page.locator('#start').click();
  for(const n of ['3','2','1'])await expect(page.locator('#countdown-value')).toHaveText(n,{timeout:20000});
  await expect(page.locator('#note')).toBeVisible();
  await expect.poll(()=>page.locator('canvas').evaluate(c=>c.meloScene.metrics?.guest?.status),{timeout:20000}).toBe('ready');
  await page.locator('#pause').click();await page.screenshot({path:`reports/warm-pause-${viewport.width}.png`});
  await page.locator('#resume').click();await page.screenshot({path:`reports/warm-play-${viewport.width}.png`});
  expect(errors).toEqual([]);
 });
}
