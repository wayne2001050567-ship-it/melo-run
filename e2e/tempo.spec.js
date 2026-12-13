import {test,expect} from '@playwright/test';
import {build} from 'esbuild';
let harness;
test.beforeAll(async()=>{
 // Test-only entry bundles the real session/engine; no debug controls ship in production.
 const result=await build({stdin:{contents:`import {Vector3} from 'three';import {Game} from './src/ui/session.js';window.testVector=Vector3;window.testGame=new Game(document.querySelector('#app'));`,resolveDir:process.cwd()},bundle:true,write:false,format:'esm',define:{'import.meta.env.BASE_URL':'"./"'},loader:{'.css':'empty'}});
 harness=result.outputFiles[0].text;
});
test.use({serviceWorkers:'block'});
for(const width of [320,390,1280]){
 test(`乾淨HUD、高速與沙漏 ${width}`,async({page,browserName})=>{
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.setViewportSize({width,height:width===320?568:844});
  await page.route('**/assets/index-*.js',r=>r.fulfill({contentType:'text/javascript',body:harness}));
  await page.goto('/');await expect(page.locator('#start')).toBeEnabled({timeout:20000});
  await page.locator('#start').click();await expect(page.locator('#note')).toBeVisible({timeout:20000});
  const result=await page.evaluate(()=>{
   const app=window.testGame,g=app.runner,results=[];
   // Stop live simulation while deterministically advancing the real engine.
   g.state='paused';
   for(const speed of [1,2,3,5]){
    g.start({mode:'classic'});g.correct=(speed-1)*50;g.currentBaseSpeed=g.baseSpeed;
    const before=g.score;
    g.onEvent=(type,data)=>{app.event(type,data);if(type==='question'){g.lane=g.x=g.question.options.indexOf(g.question.answer);}};
    g.lane=g.x=g.question.options.indexOf(g.question.answer);g.pickup={kind:'coin',lane:g.lane};
    for(let t=0;t<4/speed+.02;t+=1/120)g.update(1/120);
    app.world.update(g,1/60);results.push({speed,score:g.score-before,coins:g.coins,animation:app.world.character.root.userData.animationTime});
   }
   g.start({mode:'items'});g.correct=200;g.currentBaseSpeed=5;g.pickup=null;
   g.lane=g.x=g.question.options.indexOf(g.question.answer);
   g.collect('slow');g.lastSlowSpawn=g.elapsed;g.collect('double');
   app.event('correct',200);g.state='paused';app.drawHud();
   return results;
  });
  expect(result.map(r=>r.score)).toEqual([100,100,100,100]);
  expect(result.every(r=>r.coins>=6)).toBe(true);
  await expect(page.locator('#score-gain')).toHaveText('+200');
  await expect(page.locator('#coins')).toHaveClass(/coin-bounce/);
  await expect(page.locator('#toast')).not.toHaveClass(/show/);
  for(const id of ['slow','double'])await expect(page.locator(`[data-effect="${id}"]`)).toHaveCount(1);
  const rects=await page.evaluate(()=>{
   const box=s=>{const r=document.querySelector(s).getBoundingClientRect();return {x:r.x,y:r.y,right:r.right,bottom:r.bottom,width:r.width,height:r.height};};
   const world=window.testGame.world,g=window.testGame.runner;
   g.progress=0;world.update(g,0);world.gates.updateMatrixWorld(true);
   const gateTop=Math.min(...world.gates.children.map(gate=>{
    const v=new window.testVector(0,1.175,0).applyMatrix4(gate.matrixWorld).project(world.camera);
    return (1-v.y)*innerHeight/2;
   }));
   return {effects:box('#effects'),question:box('.question'),score:box('.score-box'),gateTop};
  });
  expect(rects.effects.bottom).toBeLessThan(rects.question.y);
  expect(rects.question.bottom).toBeLessThan(rects.gateTop);
  await page.evaluate(()=>{const a=window.testGame;a.runner.score=123456789;a.runner.elapsed=5.1;a.drawHud();});
  expect((await page.locator('.score-box').boundingBox()).width).toBe(rects.score.width);
  await expect(page.locator('.swipe-hint')).toHaveCSS('opacity','0');
  await expect(page.locator('#score-gain')).toHaveCSS('opacity','0');
  await page.screenshot({path:`reports/tempo-hud-${browserName}-${width}.png`});
  const slow=await page.evaluate(()=>{
   const a=window.testGame,g=a.runner;g.score=0;g.resume();
   for(let i=0;i<1440;i++){g.lane=g.x=g.question.options.indexOf(g.question.answer);g.update(1/120);}
   const recovered={base:g.baseSpeed,speed:g.speed,slow:g.slow};g.pause();a.drawHud();return recovered;
  });
  expect(slow.slow).toBe(0);expect(Math.abs(slow.speed-slow.base)).toBeLessThan(.02);
  await expect(page.locator('[data-effect="slow"]')).toHaveCount(0);
  expect(errors).toEqual([]);
 });
}


test('一萬分通關結算與道具模式錯答結束', async ({page}) => {
 await page.route('**/assets/index-*.js', r => r.fulfill({contentType:'text/javascript',body:harness}));
 await page.goto('/');
 await expect(page.locator('#start')).toBeEnabled({timeout:20000});
 await page.locator('#start').click();
 await expect(page.locator('#note')).toBeVisible({timeout:20000});
 await page.evaluate(() => {
  const g=window.testGame.runner;
  g.score=9900;g.keyScores={C:9900};
  g.x=g.lane=g.question.options.indexOf(g.question.answer);
  g.progress=.999;g.update(.1);
 });
 await expect(page.locator('.result-card h2')).toHaveText('挑戰通關！');
 await expect(page.locator('.result-score strong')).toHaveText('10,000');
 await page.locator('#home').click();
 await page.locator('[data-page="theory"]').last().click();
 await expect(page.locator('[data-key="C"]')).toHaveClass(/key-cleared/);
 await page.locator('[data-page="home"]').first().click();
 await page.locator('#start').click();
 await expect(page.locator('#note')).toBeVisible({timeout:20000});
 await page.evaluate(() => {
  const g=window.testGame.runner;
  g.x=g.lane=g.question.options.findIndex(n=>n!==g.question.answer);
  g.pickup=null;g.progress=.999;g.update(.1);
 });
 await expect(page.locator('#again')).toBeVisible();
 await expect(page.locator('.review')).toContainText('你的答案');
 expect(await page.evaluate(()=>window.testGame.runner.state)).toBe('over');
});
