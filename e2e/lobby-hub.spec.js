import {test,expect} from '@playwright/test';
test.setTimeout(60000);
test.use({serviceWorkers:"block"});
for(const [width,height] of [[390,844],[393,852],[320,568],[1280,850]]){
 test(`遊戲大廳取景、選角與主要操作 ${width}×${height}`,async({page,browserName})=>{
  const errors=[],requests=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});page.on('request',r=>{if(r.url().endsWith('.glb'))requests.push(r.url());});
  // Keep the model in flight until the fade is observed, including on software WebGL.
  let release;
  const pending = new Promise(resolve => { release = resolve; });
  if(width===390)await page.route('**/models/mystery-student.glb',async route=>{await pending;await route.continue();});
  await page.setViewportSize({width,height});await page.goto('/');await expect(page.locator('#start')).toBeEnabled({timeout:25000});
  expect(requests.some(u=>/mystery-student|melo-studio|mengmeng/.test(u))).toBe(false);
  await expect(page.locator('.lobby-nav button')).toHaveCount(4);
  await expect(page.locator('[data-value]')).toHaveCount(0);
  expect(await page.evaluate(()=>{
   const a=document.querySelector('.character-dots').getBoundingClientRect(),b=document.querySelector('.challenge-summary').getBoundingClientRect();
   return a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top;
  })).toBe(false);
  if(width>=390){await expect(page.locator('#start')).toBeInViewport({ratio:1});expect(await page.locator('#panel').evaluate(p=>p.scrollHeight<=p.clientHeight+1)).toBe(true);}
  await expect.poll(()=>page.locator('canvas').evaluate(c=>c.meloCharacter.lobbyFrame?.every(([x,y])=>Math.abs(x)<=.9&&Math.abs(y)<=.9))).toBe(true);
  if(width===390)await page.screenshot({path:`reports/hub-frog-${browserName}.png`});
  await page.locator('[data-cycle="1"]').click();
  try { if(width===390)await expect(page.locator('#world')).toHaveCSS('opacity','0'); } finally { release(); }
  await expect(page.locator('#start')).toBeEnabled({timeout:20000});
  await expect(page.locator('#character-name')).toHaveText('神秘女國中生');
  await expect.poll(()=>page.locator('canvas').evaluate(c=>c.meloCharacter.activeAnimation)).toBe('LobbyIdle');
  await expect.poll(()=>page.locator('canvas').evaluate(c=>c.meloCharacter.lobbyFrame?.every(([x,y])=>Math.abs(x)<=.9&&Math.abs(y)<=.9))).toBe(true);
  await expect(page.locator('.spotlight')).toHaveCSS('opacity','1');
  await expect(page.locator('#world')).toHaveCSS('opacity','1');
  await page.screenshot({path:`reports/hub-${browserName}-${width}.png`});
  if(width===390){
   await page.evaluate(()=>{document.documentElement.style.setProperty('--lobby-safe-top','47px');document.documentElement.style.setProperty('--lobby-safe-bottom','34px');});
   await expect(page.locator('#start')).toBeInViewport({ratio:1});
   expect(await page.locator('#panel').evaluate(p=>p.scrollHeight<=p.clientHeight+1)).toBe(true);
   await page.screenshot({path:`reports/hub-safe-${browserName}.png`});
   await page.evaluate(()=>{document.documentElement.style.removeProperty('--lobby-safe-top');document.documentElement.style.removeProperty('--lobby-safe-bottom');});
  }
  await page.locator('#character-stage').dispatchEvent('pointerdown',{pointerId:1,isPrimary:true,pointerType:'touch',clientX:250,clientY:230});
  await page.locator('#character-stage').dispatchEvent('pointerup',{pointerId:1,isPrimary:true,pointerType:'touch',clientX:130,clientY:234});
  await expect(page.locator('#character-name')).toHaveText('奶蛙');await expect(page.locator('#start')).toBeEnabled();
  await page.locator('[data-cycle="1"]').click();await expect(page.locator('#character-name')).toHaveText('神秘女國中生');await expect(page.locator('#start')).toBeEnabled();
  expect(requests.filter(u=>u.endsWith('/mystery-student.glb'))).toHaveLength(1);
  expect(requests.filter(u=>u.endsWith('/sunny-wobble.glb'))).toHaveLength(1);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  await page.locator('#start').click();await expect(page.locator('#note')).toBeVisible({timeout:20000});
  await expect(page.locator('.lobby-nav')).toHaveCount(0);expect(errors).toEqual([]);
 });
}
test('導覽、設定保存、個人紀錄、收藏與非預覽頁暫停3D',async({page,browserName})=>{
 const errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});await page.goto('/');await expect(page.locator('#start')).toBeEnabled({timeout:25000});
 await page.evaluate(()=>{const d=JSON.parse(localStorage.getItem('melo-run.player.v1')||'null')||{version:1};d.coins=2468;d.records={'items:C':1700};d.modeRecords={items:1700,classic:900};localStorage.setItem('melo-run.player.v1',JSON.stringify(d));});
 await page.reload();await expect(page.locator('#start')).toBeEnabled({timeout:25000});
 await page.locator('.challenge-summary').click();await expect(page.locator('[aria-current="page"]')).toHaveAttribute('data-page','theory');
 const frames=await page.locator('canvas').evaluate(c=>c.meloCharacter.lobbyFrames);await page.waitForTimeout(250);
 expect(await page.locator('canvas').evaluate(c=>c.meloCharacter.lobbyFrames)).toBe(frames);
 await page.locator('[data-value="mixed"]').click();await page.locator('[data-key="G"]').click();await page.locator('[data-mode="classic"]').click();
 await page.screenshot({path:`reports/hub-theory-${browserName}.png`});
 await page.locator('[data-page="home"]').first().click();await expect(page.locator('.challenge-summary')).toContainText('自訂混合');await expect(page.locator('.challenge-summary')).toContainText('純粹練習');
 await page.reload();await expect(page.locator('.challenge-summary')).toContainText('自訂混合');await expect(page.locator('#lobby-coins')).toHaveText('2,468');
 await page.locator('[data-page="ranking"]').click();await expect(page.locator('.personal-record strong')).toHaveText('1,700');await expect(page.locator('.learn-board')).toContainText('綜合闖關');
 await page.screenshot({path:`reports/hub-ranking-${browserName}.png`});
 await page.locator('[data-page="collection"]').click();await expect(page.locator('.collection-list > button')).toHaveCount(2);
 await page.locator('.collection-list [data-character="mysteryStudent"]').click();await expect(page.locator('#character-name')).toHaveText('神秘女國中生');
 await expect(page.locator('.lobby-preview')).toHaveAttribute('aria-busy','false');
 await page.screenshot({path:`reports/hub-collection-${browserName}.png`});
 await page.locator('[data-page="home"]').first().click();await expect(page.locator('#start')).toBeEnabled({timeout:20000});
 await page.locator('[data-page="settings"]').click();await page.locator('#sound').click();await page.reload();
 await page.locator('[data-page="settings"]').click();await expect(page.locator('#sound')).toContainText('關閉');
 await page.locator('[data-page="home"]').first().click();await expect(page.locator('#character-name')).toHaveText('神秘女國中生');await expect(page.locator('#lobby-coins')).toHaveText('2,468');
 expect(errors).toEqual([]);
});
