import test from "node:test";
import assert from "node:assert/strict";
import { Game } from "../src/engine/game.js";
import { PlayerStore } from "../src/storage/player.js";
import { lessons, deck, challenge, gradeTaps } from "../src/learning/catalog.js";
import { makeCourse, confirmLane, loadQuestion, saveAnswer, stars } from "../src/learning/run.js";

const store = () => new PlayerStore({
  raw: JSON.stringify({version:1,coins:60,records:{"items:C":1000},character:"mysteryStudent"}),
  getItem(){return this.raw}, setItem(_,str){this.raw=str},
});
for (const {id,title} of lessons) test("關卡題目 · "+title, () => {
  for(let i=0;i<100;i++){
    const questions = deck(id);
    assert.equal(questions.length,5);
    for(const q of questions){
      assert.equal(q.options.length, q.bpm ? 1 : 3);
      assert.equal(new Set(q.options).size,q.options.length);
      assert(q.options.includes(q.answer));
      assert(q.prompt && q.explanation);
      if (id === 3) assert.equal(q.answer, ["下行","同音","上行"][Math.sign(q.audio[1]-q.audio[0])+1]);
      if (id === 4) assert.equal(q.answer,({2:"大二度",4:"大三度",7:"完全五度"})[q.audio[1]-q.audio[0]]);
      if (id === 5) assert.equal(q.answer,({3:"小三",4:"大三",5:"掛四"})[q.audio[0][1]-q.audio[0][0]]);
      if (id === 7) assert.equal(q.answer, String(q.audio.split+1));
    }
  }
});
test("等待確認、途中暫停、答錯繼續、五題只結算一次，原版紀錄不受影響",()=>{
  const g=new Game(),s=store();
  g.start({course:makeCourse(0)});
  for(let i=0;i<5;i++){
    if(i) loadQuestion(g);
    for(let n=0;n<150;n++)g.update(.2);
    assert.equal(g.state,"running");
    assert.equal(g.progress,.47);
    const q=g.question;
    const lane=q.options.indexOf(q.answer);
    confirmLane(g,i ? lane : (lane+1)%3);
    g.pause();
    g.update(1);
    assert.equal(g.progress,.47);
    g.resume();
    for(let n=0;n<10;n++)g.update(.1);
    assert.equal(g.state,"explaining");
    assert.equal(g.course.answers.length,i+1);
    saveAnswer(s.data,q,i>0);
  }
  assert.equal(s.data.mistakes.length,1);
  assert.equal(g.correct,4);
  assert.equal(stars(g.correct),2);
  assert(s.finishLesson(g));assert(!s.finishLesson(g));
  assert.equal(s.data.coins,80);
  assert.equal(s.data.lessonBests[0],4);
  assert.equal(s.data.records["items:C"],1000);
  g.start({course:makeCourse("review",s.data.mistakes)});
  confirmLane(g,g.question.options.indexOf(g.question.answer));
  for(let n=0;n<10;n++)g.update(.1);
  saveAnswer(s.data,g.question,true);
  assert(s.finishLesson(g));
  assert.equal(s.data.mistakes.length,0);
  assert.equal(s.data.coins,80);
  g.start();assert.equal(g.course,null);assert.equal(g.question.type,"note-degree");
});
test("萌萌只扣款一次，存檔失敗時退回金幣",()=>{
  const s=store();s.data.coins=300;assert(s.buy("mengmeng"));assert.equal(s.data.coins,0);
  assert(!s.buy("mengmeng"));assert.equal(s.load().character,"mysteryStudent");
  assert(s.load().unlockedCharacters.includes("mengmeng"));
  const broken=store();broken.data.coins=300;broken.storage.setItem=()=>{throw Error()};
  assert(!broken.buy("mengmeng"));assert.equal(broken.data.coins,300);
  assert(!broken.data.unlockedCharacters.includes("mengmeng"));
});
test("節拍邊界、漏拍與切換至下一題",()=>{
  assert(gradeTaps([-150,0,150,null]).pass);
  assert(!gradeTaps([151,-151,null,0]).pass);
  const g = new Game();g.start({course:makeCourse(8)});
  confirmLane(g,1);assert(!g.committed);
  confirmLane(g,1,gradeTaps([0,0,0,0]));
  for(let n=0;n<10;n++)g.update(.1);
  assert.equal(g.correct,1);
});
test("綜合闖關重播與本機排行榜",()=>{
  const s=store();
  for(let seed=0;seed<20;seed++){
    const items=challenge(seed);
    assert.deepEqual(items,challenge(seed));assert.equal(items.length,12);
    const g=new Game();
    g.start({course:makeCourse("mix",[],seed)});
    items.forEach((q,j)=>{
      if(j)loadQuestion(g);
      confirmLane(g, q.options.indexOf(q.answer));
      for(let n=0;n<10;n++)g.update(.1);
    });
    assert.equal(g.score,1200);assert(s.finishLesson(g));
  }
  assert.equal(s.load().mixScores.length,10);
  assert.equal(s.data.modeRecords.items,0);
});

import { validateRun, rank } from "../server/rank.js";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
test("線上排行榜重算答案、拒收無效資料、保留最高分、隱藏完整代號",async()=>{
  const seed=42, player=crypto.randomUUID(), questions=challenge(seed);
  const answers=questions.map(q=>q.options.indexOf(q.answer));
  const data={player, seed, answers, hero:"melo",points:99999};
  assert.equal(validateRun(data).points,1200);
  assert.equal(validateRun({...data,hero:"<b>test"}),null);
  assert.equal(validateRun({...data,answers:[-1]}),null);
  const db=new DatabaseSync(":memory:");
  db.exec(readFileSync("server/schema.sql","utf8"));
  const adapter={prepare(sql){const statement=db.prepare(sql);return {
    bind:(...args)=>({run:()=>statement.run(...args)}),
    all:()=>({results:statement.all()})
  }}};
  const url="https://test.invalid/api/rank";
  const post=async()=>rank(new Request(url,{method:"POST",body:JSON.stringify(data),headers:{"Content-Type":"application/json"}}),adapter);
  assert.equal((await post()).status,200);
  data.answers=answers.map(i=>(i+1)%3);
  assert.equal((await (await post()).json()).points,0);
  const list=await (await rank(new Request(url),adapter)).json();
  assert.deepEqual(list,[{tag:player.slice(0,6).toUpperCase(),hero:"melo",points:1200}]);
  db.close();
});

import {quietQuestion} from "../src/ui/music.js";
test("凡凡與萌萌各售三百枚，保留存檔且不可重複購買",()=>{
  const s=store();
  s.data.coins=299;
  assert.equal(s.buy("fanfan"),false);
  s.data.coins=600;
  assert(s.buy("fanfan"));
  assert.equal(s.data.coins,300);
  assert.equal(s.buy("fanfan"),false);
  assert(s.buy("mengmeng"));
  assert.deepEqual(s.load().unlockedCharacters,["melo","fanfan","mengmeng"]);
  assert.equal(s.load().coins,0);
  assert.equal(s.load().records["items:C"],1000);
  const seed=9;
  const data={player:crypto.randomUUID(),seed,hero:"fanfan",answers:challenge(seed).map(q=>q.options.indexOf(q.answer))};
  assert.equal(validateRun(data).points,1200);
});
test("舊存檔靜音偏好與背景音樂獨立保存",()=>{
  const s=store();assert(s.data.settings.music);
  s.storage.raw=JSON.stringify({version:1,settings:{sound:false}});
  s.data=s.load();
  assert.equal(s.data.settings.music,false);
  s.data.settings.music=true;
  s.save();
  assert.equal(s.load().settings.music,true);
  assert.equal(s.load().settings.sound,false);
});
test("聽力、節奏與混合題中的聲音題不播放背景音樂",()=>{
  for(const {id,topic} of lessons){
    for(const q of deck(id))assert.equal(quietQuestion(q),["聽力","節奏"].includes(topic));
  }
  for(const q of challenge(25))if(q.audio||q.bpm)assert(quietQuestion(q));
});

test("舊角色免補差額，樂器可試用後購買、切換與卸下，存檔錯誤時回復",()=>{
  const s=store();
  s.storage.raw=JSON.stringify({version:1,coins:400,unlockedCharacters:["mengmeng","fanfan"],character:"fanfan"});
  s.data=s.load();
  assert.equal(s.data.character,"fanfan");
  assert(!s.buy("mengmeng"));
  assert(!s.equip("bass"));
  assert(s.buyInstrument("bass"));
  assert.equal(s.load().instrument,"bass");
  assert(!s.buyInstrument("bass"));
  assert(!s.buyInstrument("electric"));
  assert.equal(s.load().coins,150);
  const save=s.storage.setItem;
  s.storage.setItem=()=>{throw Error()};
  assert(!s.buyInstrument("acoustic"));
  assert.equal(s.data.coins,150);
  assert.equal(s.data.instrument,"bass");
  assert(!s.equip(null));
  assert.deepEqual(s.data.unlockedInstruments,["bass"]);
  s.storage.setItem=save;
  assert(s.buyInstrument("acoustic"));
  assert.equal(s.load().coins,0);
  assert(s.equip("bass"));
  assert(s.equip(null));
  assert.equal(s.load().instrument,null);
  assert.deepEqual(s.load().unlockedInstruments,["acoustic","bass"]);
});
test("每十連擊觸發 Fever，含第十題與拾取，暫停凍結，時間到復原",()=>{
  const g=new Game();
  g.start();
  function answer(){g.x=g.lane=g.question.options.indexOf(g.question.answer);g.answer();}
  for(let i=0;i<9;i++)answer();
  assert.equal(g.fever,0);
  assert.equal(g.coins,45);
  answer();assert.equal(g.fever,10);assert.equal(g.coins,55);
  g.collect("coin");assert.equal(g.feverBonus,6);assert.equal(g.coins,57);
  g.pause();g.update(.2);assert.equal(g.fever,10);g.resume();
  g.fever=.1;g.pickup=null;g.update(.2);assert.equal(g.fever,0);
  g.collect("coin");assert.equal(g.coins,58);
  for(let i=0;i<10;i++)answer();
  assert.equal(g.feverCount,2);assert.equal(g.score,2000);
  g.start();assert.equal(g.fever,0);assert.equal(g.feverBonus,0);
});
