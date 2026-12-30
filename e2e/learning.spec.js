import {test,expect} from "@playwright/test";
test.use({serviceWorkers:"block"});
test.setTimeout(150000);
test("3D 夜巷五題、解說、舊存檔和商店", async ({page}) => {
 const errors=[];
 page.on("pageerror",e=>errors.push(e.message));
 await page.addInitScript(()=>{
  window.pops=0;
  const start=OscillatorNode.prototype.start;
  OscillatorNode.prototype.start=function(...args){window.pops++;return start.apply(this,args);};
  if(!localStorage.getItem("melo-run.player.v1")) localStorage.setItem("melo-run.player.v1",JSON.stringify({version:1,coins:300,records:{"classic:C":7100}}));
 });
 await page.goto("/");
 await expect(page.locator("#start")).toBeEnabled({timeout:30000});
 await page.screenshot({path:"reports/course-home.png"});
 await page.locator(".learn-entry").click();
 await page.screenshot({path:"reports/course-map.png"});
 await page.locator('[data-lesson="0"]').click();
 await page.locator('[data-learn="start"]').click();
 await expect(page.locator("#note")).toBeVisible({timeout:40000});
 expect(await page.locator("canvas").evaluate(c=>c.meloScene.night)).toBe(true);
 for(let i=0;i<5;i++){
   const prompt=await page.locator("#note").textContent();
   const answer="CDEFGAB"["Do Re Mi Fa Sol La Si".split(" ").indexOf(prompt.split(" ")[2])];
   if(!i){
     await page.locator('#hint').click();
     await expect(page.locator("#learn-tip")).toBeVisible();
     await page.locator('#hint').click();
     await page.screenshot({path:"reports/course-play.png"});
     await page.locator("#pause").click();
     await page.locator("#resume").click();
   }
   const lane=page.locator('[data-lane]').filter({hasText:new RegExp("^"+answer+"$")});
   const before=await page.evaluate(()=>window.pops);
   await lane.click();
   await expect(page.locator("#response")).toHaveText(answer,{timeout:18000});
   expect(await page.evaluate(()=>window.pops)).toBe(before+3);
   await page.locator("#advance").click();
 }
 await expect(page.locator(".learn-overlay")).toContainText("5 / 5");
 await page.locator("#back-map").click();
 await page.locator('[data-page="collection"]').click();
 await page.locator('[data-buy="mengmeng"]').click();
 await expect(page.locator("#character-name")).toHaveText("萌萌",{timeout:25000});
 await expect(page.locator(".lobby-preview")).toHaveAttribute("aria-busy","false",{timeout:30000});
 expect(await page.locator("canvas").evaluate(c=>c.meloCharacter.status)).toBe("ready");
 await page.screenshot({path:"reports/course-meng.png"});
 const save=await page.evaluate(()=>JSON.parse(localStorage.getItem("melo-run.player.v1")));
 expect(save.coins).toBe(25);
 expect(save.records["classic:C"]).toBe(7100);
 expect(save.lessonBests[0]).toBe(5);
 expect(errors).toEqual([]);
});
