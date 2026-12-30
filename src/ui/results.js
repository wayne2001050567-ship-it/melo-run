import { SCALES, pretty } from "../theory/note-degree.js";
import { BALANCE } from "../data/config.js";
import { stars } from "../learning/run.js";

const stat=(name,value)=>`<div><small>${name}</small><strong>${value}</strong></div>`;
function label(title,subtitle,kind,record){
  const mark = kind==="retry" ? "♪" : kind==="perfect" ? "★" : "♫";
  return `<header class="take-head">
    <div class="disc-art" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i>
      <div class="record-disc"><span>${mark}</span></div>
      <i></i><i></i><i></i><i></i><i></i></div>
    <div class="take-label">${subtitle}</div>
    <h2>${title}</h2>
    ${record?'<span class="new-best">新紀錄</span>':''}
    </header>`;
}
function present(game,kind,html,learning=false){
  const p=game.panel;
  game.hud.hidden=true;
  if(learning)game.screen=game.root.dataset.screen="lesson-result";
  p.className="overlay take-overlay"+(learning?" learn-overlay":"");
  p.innerHTML=`<section class="card result-card take" data-finish="${kind}" role="region" aria-label="成績結算">
    ${html}${game.store.error?'<p class="save-warning">無法儲存紀錄，請檢查裝置儲存空間。</p>':''}</section>`;
  p.scrollTop=0;
  game.audio.result(kind);
  return selector=>p.querySelector(selector);
}

export function runResults(game) {
  const r=game.runner, q=r.lastError;
  const clear=r.state==="cleared", improved=r.score>game.previousBest && game.previousBest>0;
  const kind=clear?"perfect":improved?"best":"retry";
  const title=clear?"挑戰通關！":improved?"突破個人紀錄！":"本次跑酷成績";
  const review=clear?`<div class="review"><strong>達成 ${BALANCE.clearScore.toLocaleString()} 分</strong>
    <p>本輪全答對！下次試試混合調性。</p></div>`:
    `<div class="review"><small>最後一題 · ${pretty(q.key)} 大調</small>
      <strong>${pretty(q.note)} 是第 ${q.answer} 級</strong>
      <div class="take-scale">${SCALES[q.key].map((note,i)=>
        `<span class="${i+1===q.answer?'hit':i+1===q.selected?'miss':''}">${pretty(note)}<small>${i+1}</small></span>`).join("")}</div>
      <p>你的答案　${q.selected==null?"換道中，未進入答案門":"第 "+q.selected+" 級"}</p></div>`;
  const find=present(game,kind,`
    ${label(title, r.mode==="items"?"輕盈冒險":"純粹練習",kind,clear&&improved)}
    <div class="result-score"><strong>${r.score.toLocaleString()}</strong>
      <small>最高紀錄　${game.best().toLocaleString()}</small></div>
    <div class="take-stats">
      ${stat("答對題數",r.correct)}${stat("獲得金幣","+"+r.coins)}
      ${game.settings.music?stat("最高 BPM",game.peakBpm):stat("跑步時間",Math.floor(r.elapsed)+" 秒")}
    </div>${r.feverCount ? `<p class="fever-total">♫ Fever × ${r.feverCount}　金幣含額外獎勵 +${r.feverBonus}</p>` : ""}${review}
    <div class="take-actions"><button class="primary" id="again">再跑一次</button>
      <button class="text-button" id="home">返回首頁</button></div>`);
  find("#again").onclick=()=>game.start();
  find("#home").onclick=()=>game.home();
}

export function lessonResults(game,name,previous,actions){
  const r=game.runner, {id,items,answers}=r.course;
  const normal=typeof id==="number",perfect=r.correct===items.length;
  const count=stars(r.correct),passed=normal?count>0:r.correct/items.length>=.6;
  const kind=perfect?"perfect":passed?"pass":"retry";
  const title=perfect?"全對！":normal?(passed?"順利過關！":"再練一次"):"本輪成績";
  const earned=normal?`<div class="take-stars" aria-label="${count} 顆星">${[0,1,2].map(i=>
    `<span class="${i<count?'lit':''}" style="--i:${i}">★</span>`).join("")}</div>`:"";
  const correct=items.map((q,i)=>q.options[answers[i]]===q.answer);
  const find=present(game,kind,`
    ${label(title,name,kind,normal&&previous>0&&r.correct>previous)}
    ${earned}<div class="take-total">${r.correct} / ${items.length} 題正確</div>
    <div class="take-stats">${stat("答對率",Math.round(100*r.correct/items.length)+"%")}
    ${stat("獲得金幣","+"+r.coins)}${normal?stat("最佳成績",Math.max(previous,r.correct)+" / 5"):stat("本輪得分",r.score)}</div>
    <div class="take-recap"><div>逐題回顧 <small>點題號看解析</small></div>
    <div class="take-answers">${correct.map((ok,i)=>`<button data-answer="${i}" class="${ok?"hit":"miss"}"
      aria-label="第 ${i+1} 題${ok?"答對":"答錯"}">${i+1}<small>${ok?"✓":"×"}</small></button>`).join("")}</div>
    <div class="take-detail" hidden aria-live="polite"><strong></strong><p></p><p></p></div>
    ${normal&&!passed?`<p>再答對 ${3-r.correct} 題就能過關。</p>`:""}</div>
    <div class="take-actions">${actions}</div>`,true);
  const detail=find('.take-detail');
  const buttons=game.panel.querySelectorAll('[data-answer]');
  buttons.forEach((button,i)=>{
    button.setAttribute('aria-expanded','false');
    button.onclick=()=>{
      const expand=button.getAttribute("aria-expanded")!=="true";
      buttons.forEach(b=>b.setAttribute("aria-expanded",String(b===button&&expand)));
      detail.hidden=!expand;
      if(!expand)return;
      const q=items[i], choice=q.options[answers[i]];
      detail.children[0].textContent=q.prompt;
      detail.children[1].textContent=q.bpm?(correct[i]?"跟拍成功":"未達標，四拍中至少需命中三拍。"):
        (correct[i]?"答對了　"+q.answer:"你的答案　"+choice+"　｜　正解　"+q.answer);
      detail.children[2].textContent=q.explanation;
      detail.scrollIntoView({block:"nearest"});
    };
  });
  return find;
}
