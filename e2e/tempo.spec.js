import {test,expect} from '@playwright/test';
import {build} from 'esbuild';
let harness;
test.beforeAll(async()=>{
 // Test-only entry bundles the real session/engine; no debug controls ship in production.
 const result=await build({stdin:{contents:`import {Vector3} from 'three';import {Game} from './src/ui/session.js';window.testVector=Vector3;window.testGame=new Game(document.querySelector('#app'));`,resolveDir:process.cwd()},bundle:true,write:false,format:'esm',define:{'import.meta.env.BASE_URL':'"./"'},loader:{'.css':'empty','.mp3':'dataurl'}});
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

test("配樂隨跑速分層、暫停續播、沙漏、結算與逐題回顧",async({page})=>{
 test.setTimeout(120000);
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/assets/index-*.js', r=>r.fulfill({contentType:'text/javascript',body:harness}));
 await page.goto('/');
 await expect(page.locator('#start')).toBeEnabled({timeout:30000});
 await page.locator('#music-switch').click();
 await page.waitForFunction(()=>window.testGame.music.band.buffer && window.testGame.music.playing);
 await page.locator('#start').click();
 await expect(page.locator('#note')).toBeVisible({timeout:40000});
 const metrics=await page.evaluate(async()=>{
   const a=window.testGame,r=a.runner,m=a.music;
   r.state='paused';
   const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
   const set=async v=>{
     r.currentBaseSpeed=v;a.drawHud();await wait(85);
     return [m.mediaMode?m.media.playbackRate:m.source.playbackRate.value,
       m.band.source?.playbackRate.value,...(m.band.levels||[])];
   };
   const low=await set(1.1),high=await set(1.6),max=await set(3);
   const at=m.position();m.setLevel(0);
   const quiet=!m.source&&!m.band.source&&(!m.media||m.media.paused);
   const jump=Math.abs(at-m.offset);
   m.setLevel(.38);
   for(let i=0;i<30&&!m.playing;i++)await wait(50);
   const resumed=m.playing;
   await set(1.5);
   const slow=await set(.6);
   return {low,high,max,quiet,jump,slow,resumed,media:m.mediaMode};
 });
 console.log("Playback",metrics);
 expect(metrics.resumed).toBe(true);
 expect(metrics.low[2]).toBeGreaterThan(0);
 expect(metrics.low[3]).toBe(0);
 expect(metrics.high[3]).toBeGreaterThan(.1);
 expect(metrics.high[0]).toBeCloseTo(metrics.high[1],2);
 expect(metrics.max[0]).toBeCloseTo(170/120,2);
 expect(metrics.quiet).toBe(true);
 expect(metrics.jump).toBeLessThan(.075);
 expect(metrics.slow[0]).toBeLessThan(1);
 expect(metrics.slow.slice(2)).toEqual([0,0]);
 await page.evaluate(()=>{
   const a=window.testGame,r=a.runner;
   r.state='running';r.correct=r.combo=12;r.score=1200;r.coins=61;r.pickup=null;
   r.x=r.lane=r.question.options.findIndex(n=>n!==r.question.answer);
   r.answer();
 });
 await expect(page.locator('.review')).toContainText("你的答案");
 expect(await page.evaluate(()=>window.testGame.music.pace.bpm===120 && !!window.testGame.audio.resultBus)).toBe(true);
 await page.waitForTimeout(800);
 await page.screenshot({path:"reports/end-run.png"});
 await page.locator('#home').click();
 await page.evaluate(()=>{
   const a=window.testGame;
   a.root.classList.remove("lobby-open");
   a.pendingCourse={id:0,items:Array.from({length:5},()=>({id:0,prompt:'C 大調的 Re 是？',options:['C','D','E'],answer:'D',explanation:'Re 對應 D。'})),answers:[]};
   a.beginRun();
   const r=a.runner;
   r.course.answers=[1,1,0,1,1];r.correct=4;r.score=400;r.coins=20;r.state='explaining';a.learning.finish();
 });
 await expect(page.locator('[data-answer]')).toHaveCount(5);
 await expect(page.locator('.take-stars .lit')).toHaveCount(2);
 await page.locator('[data-answer="2"]').click();
 await expect(page.locator('.take-detail')).toContainText('正解　D');
 await page.waitForTimeout(700);
 await page.screenshot({path:"reports/end-learn.png"});
 await page.setViewportSize({width:320,height:568});
 await expect(page.locator('#back-map')).toBeEnabled();
 await page.locator('#back-map').click();
 expect(await page.evaluate(()=>window.testGame.audio.resultBus)).toBeNull();
 expect(errors).toEqual([]);
});

test('樂器試背、跨角色裝備、Fever 加倍與暫停', async ({page})=>{
  test.setTimeout(200000);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/assets/index-*.js',r=>r.fulfill({contentType:'text/javascript',body:harness}));
  await page.addInitScript(()=>{
    if(!localStorage.getItem('melo-run.player.v1'))
      localStorage.setItem('melo-run.player.v1',JSON.stringify({version:1,coins:400,unlockedCharacters:['melo','mengmeng','fanfan']}));
  });
  await page.goto('/');
  await expect(page.locator('#start')).toBeEnabled({timeout:30000});
  const open=async()=>{
    await page.locator('[data-page=collection]').click();
    await page.locator('[data-shop=gear]').click();
  };
  await open();
  await page.locator('[data-try=electric]').click();
  await expect.poll(()=>page.evaluate(()=>window.testGame.world.gear.id)).toBe('electric');
  await page.screenshot({path:'reports/gear-melo.png'});
  await page.locator('[data-page=home]').first().click();
  expect(await page.evaluate(()=>window.testGame.world.gear.id)).toBeNull();
  await open();
  await page.locator('[data-try=bass]').click();
  await page.locator('[data-wear=bass]').click();
  for(const hero of ['mengmeng','fanfan']){
    const pick=page.locator('[data-character='+hero+']');
    if(!await pick.count())continue;
    await pick.first().click();
    await expect(page.locator('.lobby-preview')).toHaveAttribute('aria-busy','false',{timeout:30000});
    await page.screenshot({path:'reports/gear-'+hero+'.png'});
  }
  await page.reload();
  await expect(page.locator('#start')).toBeEnabled({timeout:30000});
  await expect(page.locator('#lobby-coins')).toHaveText('150');
  await expect(page.locator('#character-description')).toContainText('已裝備');
  await page.locator('#start').click();
  await expect(page.locator('#note')).toBeVisible({timeout:50000});
  await page.evaluate(()=>{
    const a=window.testGame,r=a.runner;
    r.correct=r.combo=9;r.pickup=null;
    r.x=r.lane=r.question.options.indexOf(r.question.answer);
    r.answer();r.x=r.lane=1;r.pickup=null;
    r.onEvent=(type,data)=>{a.event(type,data);if(type==='question'){r.lane=r.x=r.question.options.indexOf(r.question.answer);}};
  });
  await expect(page.locator('.fever-meter')).toContainText('FEVER TIME');
  await expect.poll(()=>page.evaluate(()=>!!window.testGame.music.lead.source)).toBe(true);
  await page.screenshot({path:'reports/gear-fever.png'});
  await page.locator('#pause').click();
  expect(await page.evaluate(()=>!!window.testGame.music.lead.source)).toBe(false);
  await page.locator('#resume').click();
  await expect.poll(()=>page.evaluate(()=>!!window.testGame.music.lead.source)).toBe(true);
  await page.evaluate(()=>{window.testGame.runner.fever=.01;});
  await expect.poll(()=>page.evaluate(()=>!!window.testGame.music.lead.source)).toBe(false);
  expect(errors).toEqual([]);
});
