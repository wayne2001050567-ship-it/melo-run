import { INSTRUMENTS, CHARACTERS, BALANCE } from '../data/config.js';
import { KEYS, SCALES, pretty } from '../theory/note-degree.js';

// Only completed challenges enter this registry; future question types can add
// their configuration view here without becoming unfinished playable entries.
export const LOBBY_CHALLENGES = [{id:'note-degree',title:'調性級數',description:'看音名，跑向對應級數。'}];
import { ranking, loadScores } from "../learning/ranking.js";
const PAGES = ['academy','guide','home','ranking','collection','theory','settings'];
const PATHS = {
 home:'M3 11 12 3l9 8M5 10v11h5v-7h4v7h5V10',
 ranking:'M4 21V11h5v10M10 21V5h5v16M16 21v-7h5v7',
 collection:'M5 3h14v18H5zM9 8a3 3 0 1 0 6 0 3 3 0 1 0-6 0M8 17c0-4 8-4 8 0',
 theory:'M6 4h14v17H6zM3 7h3M3 12h3M3 17h3M10 8h6M10 12h6M10 16h4',
 settings:'M9 3h6l1 3 3 1 2 5-2 5-3 1-1 3H9l-1-3-3-1-2-5 2-5 3-1zM8 12a4 4 0 1 0 8 0 4 4 0 1 0-8 0',
 arrow:'m9 5 7 7-7 7', coin:'M3 12a9 9 0 1 0 18 0 9 9 0 1 0-18 0M12 7v10M9 9h5M10 15h5',
 music:'M9 18V5l11-2v13M9 18a3 3 0 1 1-3-3h3M20 16a3 3 0 1 1-3-3h3M9 9l11-2',
 sound:'M4 9h4l5-4v14l-5-4H4zM17 8c3 2 3 6 0 8',
};
export const icon=(name)=>`<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="${PATHS[name]}"/></svg>`;
const modes={items:'輕盈冒險',classic:'純粹練習'};
export class Lobby {
 constructor(game){
  this.game=game;this.selectionToken=0;this.switching=false;
  game.panel.addEventListener('click',e=>this.click(e));
  this.reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
 }
 get isOpen(){return PAGES.includes(this.game.screen);}
 get needsPreview(){return ['home','collection'].includes(this.game.screen);}
 get characters(){const g=this.game;return Object.values(CHARACTERS).filter(d=>d.availableByDefault||g.store.data.unlockedCharacters.includes(d.id)||d.id===g.world.characterDefinition.id);}
 get current(){return this.game.world.characterDefinition;}
 summary(){const g=this.game,s=g.settings;return s.keyMode==='all'?'十二大調 · 級數挑戰':s.keyMode==='mixed'?`自訂混合 · ${s.keys.length} 個調性`:`${pretty(s.keys[0])} 大調 · 級數挑戰`;}
 nav(page){return `<nav class="lobby-nav" aria-label="大廳導覽">${[['home','首頁','Home'],['ranking','排行榜','Ranking'],['collection','角色收藏','Collection'],['theory','樂理挑戰','Theory']].map(([id,name,en])=>`<button data-page="${id}" aria-label="${name} ${en}" ${page===id?'aria-current="page"':''}>${icon(id)}<span>${name}</span></button>`).join('')}</nav>`;}
 brand(){return `<div class="lobby-brand"><span>迷錄音樂工作室</span><h1>Melo <em>Run</em><i>♪</i></h1></div>`;}
 header(){return `<header class="lobby-header">${this.brand()}<div class="lobby-wallet" aria-label="累積金幣">${icon('coin')}<strong id="lobby-coins">${this.game.store.data.coins.toLocaleString()}</strong></div><button id="music-switch" aria-label="播放配樂">${icon("music")}<span>播放</span></button><button class="icon-button" data-page="settings" aria-label="設定">${icon('settings')}</button></header>`;}
 preview(collection=false){return `<section class="lobby-preview ${collection?'collection-preview':''}" aria-label="角色展示"><div class="stage-lights" aria-hidden="true"></div><div class="spotlight ${this.switching?'switching':''}"><div id="character-stage" class="character-stage" role="img" aria-label="${this.current.name}的${this.tryOn?"背面":"正面"}3D角色展示"></div></div><button class="character-arrow previous" data-cycle="-1" aria-label="上一個角色">${icon('arrow')}</button><button class="character-arrow next" data-cycle="1" aria-label="下一個角色">${icon('arrow')}</button><div class="character-info" aria-live="polite"><span class="lobby-kicker">${collection?'CHARACTER COLLECTION':'READY FOR YOUR NEXT RUN'}</span><h2 id="character-name">${this.current.name}</h2><p id="character-description">${this.current.lobby?.tagline||'準備好，一起出發。'}</p></div><div class="character-dots" aria-label="選擇角色">${this.characters.map(d=>`<button data-character="${d.id}" aria-label="${d.name}" aria-pressed="${d.id===this.current.id}"><i></i></button>`).join('')}</div></section>`;}
 home(){const g=this.game;return `${this.header()}${this.preview()}<div class="challenge-pair"><button class="challenge-summary" data-page="theory" aria-label="設定目前樂理挑戰"><span><small>目前挑戰</small><strong>${this.summary()}</strong><span>${modes[g.settings.mode]}<i>｜</i>最高紀錄 ${g.best().toLocaleString()}</span></span>${icon('arrow')}</button><button class="learn-entry" data-page="academy"><b>學習闖關</b><span>★ ${g.learning.progress} / 36</span></button></div><button id="start" class="primary lobby-start">開始奔跑 <span aria-hidden="true">♪</span></button>`;}
 title(title,subtitle){return `<header class="lobby-page-title"><button class="icon-button back-button" data-page="home" aria-label="返回首頁">${icon('arrow')}</button><div><span class="lobby-kicker">MELO MUSIC STUDIO</span><h1>${title}</h1>${subtitle?`<p>${subtitle}</p>`:''}</div></header>`;}
 scalePreview(){
  const s=this.game.settings,keys=s.keyMode==='all'?KEYS:s.keys;
  return `<section class="scale-preview" aria-labelledby="scale-preview-title"><h2 id="scale-preview-title">先認識調性 · 1–7 級</h2><p>上排是級數，下排是對應音名。記住後，再出發挑戰。</p><table aria-label="目前所選調性的級數與音名對照"><thead><tr><th scope="col">大調</th>${Array.from({length:7},(_,i)=>`<th scope="col">${i+1} 級</th>`).join('')}</tr></thead><tbody>${keys.map(k=>`<tr data-scale="${k}"><th scope="row">${pretty(k)}</th>${SCALES[k].map(note=>`<td>${pretty(note)}</td>`).join('')}</tr>`).join('')}</tbody></table></section>`;
 }
 academy(){return this.game.learning.map();}
 guide(){return this.game.learning.intro();}
 theory(){const s=this.game.settings;return `${this.title('樂理挑戰','挑一個調性，練出你的節奏。')}<div class="lobby-page-content"><button class="learn-link" data-page="academy">學習闖關 · 樂理、聽力、節奏、級數</button><section class="challenge-topic"><span class="topic-mark">♪</span><div><small>目前題庫</small><h2>${LOBBY_CHALLENGES[0].title}</h2><p>${LOBBY_CHALLENGES[0].description}</p></div></section><section class="lobby-section"><h2>調性挑戰</h2><p class="clear-guide">單局 10,000 分通關 · ✓ 已通關調性<br>混合模式依各調性得分分別記錄。</p><div class="segmented" id="key-mode">${[['single','單一調性'],['mixed','自訂混合'],['all','十二大調']].map(([v,t])=>`<button data-value="${v}" aria-pressed="${s.keyMode===v}" class="${s.keyMode===v?'active':''}">${t}</button>`).join('')}</div><div class="keys" ${s.keyMode==='all'?'hidden':''}>${KEYS.map(k=>`<button data-key="${k}" aria-pressed="${s.keys.includes(k)}" class="${s.keys.includes(k)?'selected':''} ${this.game.store.isKeyCleared(k)?'key-cleared':'key-uncleared'}" aria-label="${pretty(k)} 大調 · ${this.game.store.isKeyCleared(k)?'已通關':'未通關'} · 最高 ${this.game.store.keyBest(k)} / ${BALANCE.clearScore} 分">${pretty(k)}${this.game.store.isKeyCleared(k)?' ✓':''}</button>`).join('')}</div>${this.scalePreview()}</section><section class="lobby-section"><h2>遊戲模式</h2><div class="mode-options">${[['items','◇','輕盈冒險','沙漏與雙倍積分'],['classic','♫','純粹練習','無道具']].map(([v,i,t,d])=>`<button data-mode="${v}" class="mode ${s.mode===v?'selected':''}" aria-pressed="${s.mode===v}"><span>${i}</span><b>${t}</b><small>${d}</small></button>`).join('')}</div></section><p class="saved-note">設定自動儲存，下次接著挑戰。</p><button class="secondary" data-page="home">完成設定 · 返回大廳</button></div>`;}
 ranking(){const g=this.game,records=[...Object.values(g.store.data.records),...Object.values(g.store.data.modeRecords)].map(Number).filter(Number.isFinite);return `${this.title('個人紀錄','每一次進步，都值得記住。')}<div class="lobby-page-content"><section class="personal-record"><span class="record-note">♬</span><small>個人最高紀錄</small><strong>${Math.max(0,...records).toLocaleString()}</strong><span>PERSONAL BEST</span></section><div class="record-grid"><div><small>輕盈冒險</small><strong>${Number(g.store.data.modeRecords.items||0).toLocaleString()}</strong></div><div><small>純粹練習</small><strong>${Number(g.store.data.modeRecords.classic||0).toLocaleString()}</strong></div></div>${ranking(g.store.data)}</div>`;}
 collection(){
   const p=this.game.store.data;
   const head=`${this.title('角色收藏',`${this.characters.length} 位夥伴　·　${p.coins.toLocaleString()} 枚金幣`)}
     <div class="segmented shop-tabs">${["角色","樂器"].map((title,i)=>{
       const active=!!i===!!this.tryOn;
       return `<button class="${active?'active':''}" aria-pressed="${active}" data-shop="${i?'gear':'heroes'}">${title}商店</button>`;
     }).join("")}</div>${this.preview(true)}`;
   if(this.tryOn)return head+this.instrumentShop();
   return `${head}<div class="collection-list">${this.characters.map(d=>`<button data-character="${d.id}" aria-pressed="${d.id===this.current.id}"><span class="collection-symbol">${d.id==='melo'?'♬':'♪'}</span><span><b>${d.name}</b><small>${d.lobby?.tagline||''}</small></span><span class="selection-label">${d.id===this.current.id?'已選用':'選用'}</span></button>`).join('')}</div>${this.shop()}`;}
 instrumentShop(){
   const p=this.game.store.data, d=INSTRUMENTS[this.tryOn];
   const owned=p.unlockedInstruments.includes(d.id), equipped=d.id===p.instrument;
   const missing=d.price-p.coins;
   return `<section class="gear-shop" aria-label="樂器試背">
     <div class="gear-cards">${Object.values(INSTRUMENTS).map(item=>{
       const acoustic=item.id==="acoustic",bass=item.id==="bass";
       return `<button data-try="${item.id}" aria-pressed="${this.tryOn===item.id}">
         <svg viewBox="0 0 80 68" aria-hidden="true"><g transform="translate(21 48) rotate(48)">
           <path fill="${item.color}" stroke="#ffedbd" stroke-width="1.7" d="${acoustic?
             'M0 17C-15 17 -17 6 -10 0C-6 -4 -19 -16 0 -16C19 -16 6 -4 10 0C17 6 15 17 0 17Z':
             'M0 16C-19 16 -5 6 -12 -10Q-12 -23 -7 -16Q-5 -4 1 -7Q5 -6 8 -12Q12 -14 9 -4C5 4 19 16 0 16Z'}"/>
           <path stroke="#ffedbd" stroke-width="5" d="M0 -6V-45"/>
           <path stroke="#432333" stroke-width="3" d="M0 -6V-45M-5 8H5"/>
           ${acoustic?'<circle r="4" cy="-2" fill="#432333"/>':'<path stroke="#fff5cf" stroke-width="3" d="M-5 -3H5M-5 3H5"/>'}
           <rect x="-4" y="-57" width="8" height="13" rx="2" fill="${item.color}"/>
           <path stroke="#ffedbd" stroke-width="2" d="M-6 -54H6M-6 -50H6${bass?'':'M-6 -46H6'}"/>
         </g></svg>
         <b>${item.name}</b><small>${p.instrument===item.id?'裝備中':p.unlockedInstruments.includes(item.id)?'已擁有':item.price+' 枚'}</small>
       </button>`;
     }).join("")}</div>
     <button class="primary" data-wear="${d.id}" ${!owned && missing>0?'disabled':''}>
       ${equipped?'卸下樂器':owned?'裝備'+d.name:missing>0?'還差 '+missing+' 枚金幣':'購買並裝備 · '+d.price+' 枚金幣'}
     </button><p>點選樂器試背 · 全角色共用 · 不影響分數</p>
   </section>`;
 }
 shop(){
   const p=this.game.store.data;
   const offers=Object.values(CHARACTERS).filter(d=>d.price && !p.unlockedCharacters.includes(d.id));
   if(!offers.length)return "";
   return `<section class="learn-shop"><h2>角色商店 <span>${icon('coin')}${p.coins} 枚金幣</span></h2>
     ${offers.map(d=>{
       const missing=d.price-p.coins;
       return `<article class="shop-offer">
         <img src="./models/${d.id}.webp" alt="" width="80" height="90">
         <div><b>${d.name}</b><p>${d.lobby.tagline}</p>
         <button class="secondary" data-buy="${d.id}" aria-label="解鎖${d.name}，${d.price} 枚金幣" ${missing>0?"disabled":""}>
           ${missing>0?`${d.price} 枚 · 還差 ${missing} 枚`:`解鎖 · ${d.price} 枚金幣`}
         </button></div></article>`;
     }).join("")}</section>`;
 }
 settings(){
   const row=(id,title,detail)=>{
     const active=this.game.settings[id];
     return `<section class="setting-row"><div>${icon(id)}<span><b>${title}</b><small>${detail}</small></span></div>
       <button id="${id}" class="sound-toggle" aria-pressed="${active}" aria-label="切換${title}">${active?'開啟':'關閉'}</button></section>`;
   };
   return `${this.title('設定','用喜歡的節奏，開始遊戲。')}<div class="lobby-page-content">
     ${row("music","背景音樂","夜巷小跑 · 隨跑速變化")}
     ${row("sound","遊戲音效","答題與道具的聲音回饋")}
     <div class="audio-tests">
       <button id="alternate-audio">換個方式播放</button>
       <button id="test-correct">${this.game.settings.sound?"試聽答對音效":"開啟並試聽音效"}</button>
     </div>
     <p class="music-status" role="status"></p>
     <p class="saved-note">聽力與節奏練習時，背景音樂會自動暫停。<br>關閉背景音樂或音效，仍可聆聽題目。<br>角色、挑戰與紀錄保存在這台裝置。</p></div>`;
 }
 show(page='home',{preserve=false}={}){
  const g=this.game,scroll=preserve?g.panel.scrollTop:0;
  if(page!=="collection")this.tryOn=null;
  g.world.gear.set(this.tryOn || g.store.data.instrument, !!this.tryOn);
  g.learning.sound.stop();
  g.audio.stopResult();
  g.music.setSpeed(1);
  g.music.setLevel(page==="guide" && [1,2].includes(g.learning.topic) ? 0 : .31);
  g.pendingCourse=null;
  g.pendingStart=null;g.countdown=null;g.startSuspended=false;
  g.screen=page;g.root.dataset.screen=page;g.root.classList.add('lobby-open');g.runner.state='idle';g.hud.hidden=true;
  g.panel.className=`lobby-shell lobby-${page}`;
  g.panel.innerHTML=this[page]()+this.nav(page)+(g.store.error?'<p class="lobby-save-warning">無法儲存紀錄，請檢查裝置儲存空間。</p>':'');
  this.refreshMusic();
  g.panel.scrollTop=scroll;
  if(page==="ranking")loadScores(g.panel.querySelector("#online-scores"),g.store.data);
  g.world.setLobbyViewport(g.panel.querySelector('#character-stage'));
  this.bindSwipe();this.refreshCharacter();
 }
 refreshMusic(){
  const {panel,music,settings}=this.game;
  const button=panel.querySelector('#music-switch');
  const playing=!!music.playing;
  if(button){
    button.setAttribute("aria-pressed",String(playing));
    button.setAttribute("aria-label",playing?"暫停配樂":"播放配樂");
    button.querySelector('span').textContent=playing?"播放中":music.blocked?"重試":"播放";
  }
  const status=panel.querySelector('.music-status');
  if(status)status.textContent=!settings.music?"背景音樂已關閉":playing?
    (music.mediaMode?"手機播放器":"遊戲播放器")+" · 夜巷小跑播放中":
    music.blocked?"播放受阻，請點「換個方式播放」":"點一下畫面開始播放";
 }
 refreshCharacter(){
  if(!this.isOpen)return;
  this.game.root.classList.toggle('character-switching',this.switching);
  const g=this.game,name=g.panel.querySelector('#character-name');
  if(name)name.textContent=this.current.name;
  const description=g.panel.querySelector('#character-description');if(description){
    const gear=INSTRUMENTS[this.tryOn||g.store.data.instrument];
    description.textContent=gear ? (gear.id===g.store.data.instrument?'已裝備':'試背')+' · '+gear.name : this.current.lobby?.tagline||'';
  }
  g.panel.querySelectorAll('[data-character]').forEach(b=>{b.setAttribute('aria-pressed',String(b.dataset.character===this.current.id));const text=b.querySelector('.selection-label');if(text)text.textContent=b.dataset.character===this.current.id?'已選用':'選用';});
  const start=g.panel.querySelector('#start');if(start){start.disabled=this.switching||g.world.character.status==='loading';start.innerHTML=start.disabled?'角色準備中…':'開始奔跑 <span aria-hidden="true">♪</span>';}
  g.panel.querySelector('#character-stage')?.setAttribute('aria-label',`${this.current.name}的${this.tryOn?"背面":"正面"}3D角色展示`);
  g.panel.querySelector('.lobby-preview')?.setAttribute('aria-busy',String(this.switching||g.world.character.status==='loading'));
 }
 async select(id){
  const definition=this.characters.find(d=>d.id===id);if(!definition||id===this.current.id&&!this.switching)return;
  const token=++this.selectionToken;this.pendingCharacter=id;this.switching=true;
  this.game.panel.querySelector('.spotlight')?.classList.add('switching');this.refreshCharacter();
  await new Promise(resolve=>setTimeout(resolve,this.reducedMotion.matches?0:120));
  if(token!==this.selectionToken)return;
  const g=this.game;g.store.data.character=id;g.store.save();
  const ready=g.world.selectCharacter(definition);this.refreshCharacter();await ready;
  if(token!==this.selectionToken)return;
  this.pendingCharacter=null;this.switching=false;this.refreshCharacter();
  g.panel.querySelector('.spotlight')?.classList.remove('switching');
  if(g.world.character.status==='fallback')g.feedback(`${definition.name}載入失敗，暫用幾何角色`);
 }
 cycle(dir){const all=this.characters,index=all.findIndex(d=>d.id===(this.pendingCharacter||this.current.id));this.select(all[(index+dir+all.length)%all.length].id);}
 bindSwipe(){
  const stage=this.game.panel.querySelector('#character-stage');if(!stage)return;let down;
  stage.addEventListener('pointerdown',e=>{if(!e.isPrimary||e.button>0)return;down={x:e.clientX,y:e.clientY,id:e.pointerId};try{stage.setPointerCapture?.(e.pointerId);}catch{}});
  stage.addEventListener('pointerup',e=>{if(!down||e.pointerId!==down.id)return;const dx=e.clientX-down.x,dy=e.clientY-down.y;down=null;if(Math.abs(dx)>40&&Math.abs(dx)>Math.abs(dy)*1.3)this.cycle(dx<0?1:-1);});
  stage.addEventListener('pointercancel',()=>{down=null;});
  stage.addEventListener('keydown',e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();this.cycle(e.key==='ArrowLeft'?-1:1);}});stage.tabIndex=0;
 }
 click(e){
  if(!this.isOpen)return;const b=e.target.closest('button');if(!b||b.disabled)return;
  const g=this.game,s=g.settings;
  if(b.id==="music-switch"){
    if(g.music.playing)g.music.toggle();else g.music.start();
    g.persist();this.refreshMusic();return;
  }
  if(b.id==="alternate-audio"){
    g.music.alternate();s.musicPlayer=g.music.mediaMode?"media":"web";g.persist();this.show('settings',{preserve:true});return;
  }
  if(b.id==="test-correct"){
    s.sound=true;g.persist();g.audio.play('correct');this.show('settings',{preserve:true});return;
  }
  if(g.learning.click(b))return;
  if(b.dataset.shop || b.dataset.try){
    this.tryOn=b.dataset.try || (b.dataset.shop==="gear" ? g.store.data.instrument || "acoustic" : null);
    this.show("collection");
    return;
  }
  if(b.dataset.wear){
    const id=b.dataset.wear,p=g.store.data;
    const ok=p.unlockedInstruments.includes(id) ? g.store.equip(id===p.instrument?null:id) : g.store.buyInstrument(id);
    if(!ok)return g.feedback("無法儲存，金幣與裝備已保留");
    if(!p.instrument)this.tryOn=null;
    this.show("collection");
    g.feedback(p.instrument?"已裝備 "+INSTRUMENTS[id].name:"已卸下樂器");
    return;
  }
  if(b.dataset.buy){
    if(g.store.buy(b.dataset.buy)){
      this.show("collection");
      this.select(b.dataset.buy);
    }else g.feedback("未能解鎖，金幣已保留");
    return;
  }
  if(b.dataset.page){this.show(b.dataset.page);return;}
  if(b.dataset.character){this.select(b.dataset.character);return;}
  if(b.dataset.cycle){this.cycle(Number(b.dataset.cycle));return;}
  if(b.id==='start'){g.start();return;}
  let focus;
  if(b.dataset.key){const k=b.dataset.key;if(s.keyMode==='single')s.keys=[k];else if(s.keys.includes(k)){if(s.keys.length>1)s.keys=s.keys.filter(x=>x!==k);}else s.keys.push(k);focus=`[data-key="${k}"]`;}
  else if(b.dataset.value){s.keyMode=b.dataset.value;if(s.keyMode==='single')s.keys=[s.keys[0]];focus=`[data-value="${s.keyMode}"]`;}
  else if(b.dataset.mode){s.mode=b.dataset.mode;focus=`[data-mode="${s.mode}"]`;}
  else if(b.id==='music'){g.music.toggle();focus='#music';}
  else if(b.id==='sound'){s.sound=!s.sound;focus='#sound';}
  else return;
  g.persist();this.show(g.screen,{preserve:true});g.panel.querySelector(focus)?.focus({preventScroll:true});
 }
}
