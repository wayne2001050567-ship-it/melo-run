import test from "node:test";
import assert from "node:assert/strict";
import { arrangement } from "../src/ui/pace.js";
import { Music } from "../src/ui/music.js";
import { Game } from "../src/engine/game.js";
import { AudioFeedback } from "../src/ui/audio.js";

test("120 BPM 起跑，第一次加速加入沙鈴，之後加鼓，沙漏時退回原編制",()=>{
  const r=new Game();
  r.start({mode:"classic"});
  assert.deepEqual(arrangement(r.speed),{bpm:120,rate:1,drums:0,shaker:0});
  for(let i=0;i<5;i++){r.lane=r.x=r.question.options.indexOf(r.question.answer);r.answer();}
  r.pickup=null;
  for(let i=0;i<12;i++)r.update(.1);
  assert(arrangement(r.speed).shaker>0);
  assert.equal(arrangement(r.speed).drums,0);
  assert(arrangement(1.3).drums>0);
  r.collect("slow");
  for(let i=0;i<6;i++)r.update(.1);
  assert(arrangement(r.speed).bpm<120);
  assert.equal(arrangement(r.speed).shaker,0);
  for(let i=61;i<=300;i++)assert(arrangement(i/100).rate>=arrangement((i-1)/100).rate);
  assert.equal(arrangement(3).bpm,170);
});
test("加減速後跨過 48 秒循環點，暫停從正確的節拍續播",()=>{
  const m=Object.create(Music.prototype),ctx={currentTime:4};
  Object.assign(m,{band:{stop(){}},offset:46,started:3,pace:arrangement(1),
    source:{loopEnd:48,context:ctx,playbackRate:{setValueAtTime(){}},stop(){},disconnect(){}},update(){}});
  m.setSpeed(1.5);
  const rate=m.pace.rate;
  ctx.currentTime=8;
  m.setSpeed(.6);
  ctx.currentTime=9;
  m.stop();
  assert(Math.abs(m.offset-(4*rate-1+100/120))<1e-6);
});
test("備用播放器同步變速，返回大廳恢復原速",()=>{
  const m=Object.create(Music.prototype);
  Object.assign(m,{mediaMode:true,media:{playbackRate:1},pace:arrangement(1),band:{stop(){}}});
  m.setSpeed(1.8);assert(m.media.playbackRate>1);
  m.setSpeed(.6);assert(m.media.playbackRate<1);
  m.setSpeed(1);assert.equal(m.media.playbackRate,1);
});
test("音效關閉時不啟動結算聲，離開結算停止尾音",()=>{
  const audio=new AudioFeedback();
  let stopped=0;
  audio.enabled=false;
  audio.unlock=()=>assert.fail("靜音不應開啟音訊");
  audio.resultBus={disconnect(){stopped++}};
  audio.result("perfect");
  assert.equal(stopped,1);assert.equal(audio.resultBus,null);
});
