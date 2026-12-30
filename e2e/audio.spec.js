import { test,expect } from "@playwright/test";
test.use({serviceWorkers:"block"});
test.setTimeout(120000);
test("首頁直接開啟背景音樂、量測輸出與試聽答對音效",async({page})=>{
 const errors=[];
 page.on("pageerror",e=>errors.push(e.message));
 await page.addInitScript(()=>{
   const connect=AudioNode.prototype.connect;
   window.signals=[];
   AudioNode.prototype.connect=function(dest,...args){
     if(dest===this.context.destination){
       const meter=this.context.createAnalyser();
       meter.fftSize=4096;
       connect.call(this,meter);
       const signal={peak:0};
       window.signals.push(signal);
       const buf=new Float32Array(meter.fftSize);
       const poll=setInterval(()=>{
         meter.getFloatTimeDomainData(buf);
         for(const x of buf)signal.peak=Math.max(signal.peak,Math.abs(x));
       },15);
       setTimeout(()=>clearInterval(poll),18000);
     }
     return connect.call(this,dest,...args);
   };
 });
 await page.goto('/');
 const b=page.locator('#music-switch');
 await expect(b).toHaveText("播放");
 await b.tap();
 await expect(b).toHaveAttribute('aria-pressed','true');
 await expect.poll(()=>page.evaluate(()=>window.signals.some(s=>s.peak>.02))).toBe(true);
 await page.screenshot({path:'reports/audio-home.png'});
 await b.tap();
 await expect(b).toHaveAttribute('aria-pressed','false');
 await page.locator('[data-page=settings]').tap();
 await expect(page.locator('#music')).toHaveAttribute('aria-pressed','false');
 const count=await page.evaluate(()=>window.signals.length);
 await page.locator('#test-correct').tap();
 await expect.poll(()=>page.evaluate(i=>window.signals.slice(i).filter(s=>s.peak>.01).length,count)).toBeGreaterThanOrEqual(2);
 await page.locator('#alternate-audio').tap();
 await expect(page.locator('.music-status')).toContainText('手機播放器');
 await page.screenshot({path:'reports/audio-settings.png'});
 await page.reload();
 await page.locator('[data-page=settings]').tap();
 await expect(page.locator('.music-status')).toContainText('手機播放器');
 await page.locator('#alternate-audio').tap();
 await expect(page.locator('.music-status')).toContainText('遊戲播放器');
 expect(errors).toEqual([]);
});
test("解碼失敗後能切換到手機播放器",async({page})=>{
 await page.addInitScript(()=>{AudioContext.prototype.decodeAudioData=()=>Promise.reject(new Error('unsupported'));});
 await page.goto('/');
 await page.locator('#music-switch').tap();
 await page.locator('[data-page=settings]').tap();
 await expect(page.locator('.music-status')).toContainText('手機播放器');
 await page.locator('#music').tap();
 await expect(page.locator('.music-status')).toContainText('已關閉');
});
