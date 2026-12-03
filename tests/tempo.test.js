import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../src/engine/game.js';
import {BALANCE as B} from '../src/data/config.js';
function make(speed=1,mode='classic'){
 const g=new Game();g.start({mode});g.correct=Math.round((speed-1)*50);g.currentBaseSpeed=g.baseSpeed;g.pickup=null;return g;
}
function solve(g){g.lane=g.x=g.question.options.indexOf(g.question.answer);}
function advance(g,seconds,dt=1/60){for(let t=0;t<seconds-1e-8;t+=dt){solve(g);g.update(Math.min(dt,seconds-t));}}
for(const speed of [1,2,3,5]){
 test(`${speed}倍：正確答案、金幣僅收一次、跨兩道與移動中錯答`,()=>{
  const g=make(speed);solve(g);g.pickup={kind:'coin',lane:g.lane};
  // Approach, then cross the pickup boundary in a deliberately long frame.
  advance(g,B.reaction*B.pickupProgress/speed-.02);g.update(.1);
  assert.equal(g.coins,1);assert(g.pickup.taken);
  advance(g,B.reaction*(1-B.pickupProgress)/speed+.01);
  assert.equal(g.score,100);assert.equal(g.coins,6);assert.equal(g.state,'running');
  const lanes=make(speed);lanes.question.options=[1,2,3];lanes.question.answer=3;lanes.lane=lanes.x=0;
  lanes.move(1);lanes.move(1);for(let i=0;i<40;i++)lanes.update(1/120);
  assert.equal(lanes.x,2);assert.equal(lanes.state,'running');
  const mid=make(speed);mid.progress=.999;mid.x=.5;mid.lane=1;mid.update(.02);
  assert.equal(mid.state,'over');assert.equal(mid.lastError.selected,null);
 });
 test(`${speed}倍：沙漏不重設加速，8秒結束後平滑恢復，不能疊加`,()=>{
  const g=make(speed,'items');const initialCorrect=g.correct;g.collect('slow');g.lastSlowSpawn=g.elapsed;
  advance(g,1);assert(g.speed<g.baseSpeed*.7);const time=g.slow;g.collect('slow');assert.equal(g.slow,time);
  advance(g,7.05);assert.equal(g.slow,0);assert(g.correct>=initialCorrect);assert(g.speed<g.baseSpeed);
  const before=g.speed;g.update(.01);assert(g.speed>before);assert(g.speed-before<.1);
  advance(g,3);assert(Math.abs(g.speed-g.baseSpeed)<.02);
 });
}
test('生成權重為5%/47.5%/47.5%，60秒生成冷卻不受暫停與沙漏影響',()=>{
 const g=make(1,'items');
 // Use midpoint quantiles for the item roll; generator uses a separate RNG.
 g.generator={generate:()=>({key:'C',note:'C',answer:1,options:[1,2,3]})};
 const counts={slow:0,shield:0,double:0};
 for(let i=0;i<10000;i++){
  let call=0;g.rng=()=>++call===2?(i+.5)/10000:0;
  g.elapsed=i*60;g.next();counts[g.pickup.kind]++;
 }
 assert.deepEqual(counts,{slow:500,shield:4750,double:4750});
 g.rng=()=>0;g.elapsed=600001;g.next();assert.equal(g.pickup.kind,'slow');
 g.elapsed+=59.99;g.next();assert.notEqual(g.pickup.kind,'slow');
 g.pause();g.update(.25);assert.equal(g.elapsed,600060.99);g.resume();
 g.elapsed=600061;g.next();assert.equal(g.pickup.kind,'slow');
 g.collect('slow');g.elapsed+=60;g.next();assert.notEqual(g.pickup.kind,'slow');
 g.start({mode:'classic'});for(let i=0;i<100;i++){g.next();assert(!g.pickup||g.pickup.kind==='coin');}
});
test('基礎加速與暫時倍率平滑分離、暫停完全凍結',()=>{
 const g=make();g.correct=5;assert.equal(g.baseSpeed,1.1);assert.equal(g.speed,1);
 solve(g);g.update(.01);assert(g.speed>1&&g.speed<1.01);advance(g,2);assert(g.speed>1.098);
 g.collect('slow');advance(g,.5);g.pause();const frozen=[g.elapsed,g.distance,g.speed,g.slow,g.progress];g.update(.2);
 assert.deepEqual([g.elapsed,g.distance,g.speed,g.slow,g.progress],frozen);
 g.start();assert.equal(g.speed,1);assert.equal(g.distance,0);assert.equal(g.lastSlowSpawn,-Infinity);
});
test('超高速長幀跨越多題仍依序收集與判定，不遺失剩餘時間',()=>{
 const g=make(100);let hits=0;
 g.onEvent=(type)=>{if(type==='question'){g.question.options=[2,1,3];g.question.answer=1;g.pickup={kind:'coin',lane:1};}if(type==='pickup')hits++;};
 g.x=g.lane=1;g.question.options=[2,1,3];g.question.answer=1;g.pickup={kind:'coin',lane:1};
 g.update(.25);assert(g.score>=600);assert(hits>=6);assert.equal(g.coins,g.score/100*5+hits);
 assert(Math.abs(g.elapsed-.25)<1e-8);assert(g.progress>0);assert.equal(g.state,'running');
});
