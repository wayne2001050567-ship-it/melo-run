import { topics, lessons } from "./catalog.js";
import { makeCourse, saveAnswer, confirmLane, loadQuestion, stars } from "./run.js";
import { quietQuestion } from "../ui/music.js";
import { LessonSound } from "./sound.js";
import { upload, submitButton } from "./ranking.js";

const no = i => String(i + 1).padStart(2, "0");
const marks = count => "★".repeat(count) + "☆".repeat(3 - count);
const label = id => id === "mix" ? "綜合闖關" : id === "review" ? "錯題複習" : lessons[id].title;
const guide = l => `<p>${l.guide}</p>` +
  (l.id === 0 ? '<div class="learn-scale">' + l.example.split("　").map((s,i) =>
    `<span>${s}<b>${"CDEFGAB"[i]}</b></span>`).join("") + "</div>" :
    `<div class="learn-example">${l.example}</div>`);

export class Learning {
  constructor(game) {
    this.g = game;
    this.sound = new LessonSound(game.audio);
    this.topic = 0;
    this.id = 0;
    window.addEventListener("keydown", e => {
      if (game.screen !== "lesson" || e.repeat || e.target.closest?.("button")) return;
      if (e.key === "Enter") this.confirm(game.runner.lane);
      if (e.key === " " && game.runner.question.bpm) { e.preventDefault(); this.beat(); }
    });
    window.addEventListener("blur", () => this.sound.stop());
    document.addEventListener("visibilitychange", () => { if(document.hidden) this.sound.stop(); });
  }
  get player() { return this.g.store.data; }
  get progress() {
    return lessons.reduce((sum, l) => sum + stars(this.player.lessonBests[l.id] || 0), 0);
  }
  map() {
    const {lobby} = this.g;
    const list = lessons.slice(this.topic * 3, this.topic * 3 + 3);
    return lobby.title("學習闖關", "每關五題，答對三題過關。累積 " + this.progress + " / 36 顆星。") +
      `<div class="learn-tabs">${topics.map((name,i) => `<button data-topic="${i}" aria-pressed="${i===this.topic}">${name}</button>`).join("")}</div>
      <div class="learn-list">${list.map(l => {
        const best = this.player.lessonBests[l.id];
        return `<button data-lesson="${l.id}"><span>${no(l.id)}</span><div><b>${l.title}</b>
        <small>${best == null ? "先看教學，再出發" : "最佳 " + best + " / 5 題"}</small></div>
        <strong>${marks(stars(best || 0))}</strong></button>`;
      }).join("")}</div>
      <button class="primary" data-learn="review" ${this.player.mistakes.length ? "" : "disabled"}>錯題複習（${this.player.mistakes.length}）</button>
      <button class="secondary" data-learn="mix">綜合闖關 · 12 題</button>
      <p class="saved-note">綜合闖關包含聽力題，請開啟音量。<br>要挑戰原本的限時跑酷，請回首頁選「開始奔跑」。</p>`;
  }
  intro() {
    const l = lessons[this.id];
    return this.g.lobby.title(l.title, l.topic + "　/　第 " + no(l.id) + " 關") +
      `<section class="learn-guide"><b>練習前，先學這一招</b>${guide(l)}
      ${l.demos ? '<div class="learn-demos">' + l.demos.map(([name], i) =>
        `<button data-demo="${i}">♪ ${name}</button>`).join("") + '</div>' : ""}</section>
      <p class="learn-note">${l.id === 8 ? "先開啟音量，進入跑道後點「開始聽拍」。" :
        "滑動換道後按確認，也可以直接點下方答案。沒有時間限制。"}</p>
      <button class="primary" data-learn="start">開始練習</button>
      <button class="secondary" data-page="academy">回到學習闖關</button>`;
  }
  click(b) {
    const d = b.dataset;
    if (d.topic != null) {
      this.topic = Number(d.topic);
      this.g.lobby.show("academy");
    } else if (d.lesson != null) this.open(Number(d.lesson));
    else if (d.demo != null) this.listen(lessons[this.id].demos[Number(d.demo)][1]);
    else if (d.learn) this.start(d.learn === "start" ? this.id : d.learn);
    else return false;
    return true;
  }
  open(id) {
    this.topic = Math.floor(id / 3);
    this.id = id;
    this.g.lobby.show("guide");
  }
  start(id) {
    if (this.g.lobby.switching || this.g.world.character.status === "loading") {
      this.g.feedback("角色準備中，請稍後再試");
      return;
    }
    this.sound.stop();
    const course = makeCourse(id, this.player.mistakes);
    if (course.items.length) this.g.start(course);
  }
  listen(audio) {
    if (!this.sound.play(audio)) this.g.feedback("無法開啟音訊，請確認瀏覽器設定");
  }
  draw() {
    const g = this.g, r = g.runner, q = r.question, c = r.course;
    g.music.setLevel(quietQuestion(q) ? 0 : .2);
    g.screen = g.root.dataset.screen = "lesson";
    g.panel.className = "";
    g.panel.replaceChildren();
    g.hud.hidden = false;
    g.hud.innerHTML = `<section class="learn-hud">
      <div class="learn-top"><span>${label(c.id)}</span><b>${c.answers.length + 1} / ${c.items.length}</b>
      <button id="pause" aria-label="暫停"><svg width="18" height="18" viewBox="0 0 18 18" fill="currentColor"><path d="M3 2h4v14H3zM11 2h4v14h-4z"/></svg></button></div>
      <div class="learn-bar"><i style="width:${100*c.answers.length/c.items.length}%"></i></div>
      <div class="learn-prompt"><strong id="note"></strong>
      ${q.audio ? '<button id="listen">♪　再聽一次</button>' : ''}
      ${!q.bpm && c.id !== "mix" ? '<button id="hint">提示</button>' : ''}</div>
      <div id="learn-tip" hidden></div>
      <div class="learn-controls">${q.bpm ? '<div id="count">聽四拍，再打四拍</div><button id="drum">開始聽拍</button>' :
      '<div id="learn-options">' + q.options.map((_,i) => '<button data-lane="' + i + '"></button>').join("") +
      '</div><button id="confirm-lane">確認目前跑道</button>'}</div></section>`;
    const find = s => g.hud.querySelector(s);
    find("#note").textContent = q.prompt;
    find("#pause").onclick = () => r.pause();
    if (r.committed) { find(".learn-controls").hidden = true; return; }
    if (q.audio) {
      this.listen(q.audio);
      find("#listen").onclick = () => this.listen(q.audio);
    }
    if (find("#hint")) find("#hint").onclick = () => {
      const tip = find("#learn-tip");
      tip.innerHTML = guide(lessons[q.id]);
      tip.hidden = !tip.hidden;
      find("#hint").textContent = tip.hidden ? "提示" : "收起";
    };
    if (q.bpm) {
      const drum = find("#drum");
      drum.onpointerdown = e => { if (e.isPrimary) this.beat(); };
      drum.onclick = e => { if (!e.detail) this.beat(); };
    } else {
      g.hud.querySelectorAll("[data-lane]").forEach((b, i) => {
        b.textContent = q.options[i];
        b.onclick = () => this.confirm(i);
      });
      find("#confirm-lane").onclick = () => this.confirm(r.lane);
      this.lastLane = -1;
      this.refresh();
    }
  }
  refresh() {
    const {runner:r,hud} = this.g;
    if (r.lane === this.lastLane || r.question.bpm) return;
    this.lastLane = r.lane;
    hud.querySelectorAll("[data-lane]").forEach((b,i) => b.setAttribute("aria-pressed", i === r.lane));
    hud.querySelector("#confirm-lane").textContent = "確認跑道 · " + r.question.options[r.lane];
  }
  confirm(lane, taps) {
    const r = this.g.runner;
    confirmLane(r, lane, taps);
    if (!r.committed) return;
    this.sound.stop();
    this.g.hud.querySelector(".learn-controls").hidden = true;
    this.g.hud.querySelector("#learn-tip").hidden = true;
  }
  beat() {
    const r = this.g.runner;
    if (r.committed || r.state !== "running") return;
    const drum = this.g.hud.querySelector("#drum");
    if (this.sound.clock) {
      const i = this.sound.tap();
      if (i != null) drum.textContent = "收到第 " + (i + 1) + " 拍";
      return;
    }
    const started = this.sound.tick(r.question.bpm, beat => {
      this.g.hud.querySelector("#count").textContent = beat < 0 ? "準備" :
        (beat < 4 ? "聽　" : "打　") + (beat % 4 + 1);
      drum.textContent = beat < 4 ? "預備" : "打拍子";
    }, taps => this.confirm(1, taps));
    if (!started) this.g.feedback("無法開啟音訊");
  }
  overlay(content) {
    const g = this.g;
    g.screen = g.root.dataset.screen = "lesson-result";
    g.hud.hidden = true;
    g.panel.className = "overlay learn-overlay";
    g.panel.innerHTML = '<section class="card">' + content + "</section>";
    return s => g.panel.querySelector(s);
  }
  explain({ok, selected}) {
    const g = this.g, r = g.runner, q = r.question, course = r.course;
    this.sound.stop();
    saveAnswer(this.player, q, ok);
    g.store.save();
    const end = course.answers.length === course.items.length;
    const find = this.overlay(`<span class="eyebrow">${course.answers.length} / ${course.items.length}　·　答對 ${r.correct} 題</span>
    <h2>${ok ? "答對了！" : q.bpm ? "再穩一點就好了" : "再看一次"}</h2>
    <b id="response"></b><p id="reason"></p>
    ${q.audio ? '<button class="secondary" id="replay">重聽這一題</button>' : ""}
    <button class="primary" id="advance">${end ? "看成績" : "下一題"}</button>
    ${end ? "" : '<button class="text-button" id="leave">離開練習（本輪不計分）</button>'}`);
    find("#reason").textContent = q.explanation;
    find("#response").textContent = q.bpm ? r.tapResult.hits + " / 4 拍命中　" +
      r.tapResult.offsets.map(n => n === null ? "漏拍" : (n > 0 ? "+" : "") + n + "ms").join("　") :
      ok ? q.answer : "你選了 " + q.options[selected] + "，正解是 " + q.answer;
    if (q.audio) find("#replay").onclick = () => this.listen(q.audio);
    if (!end) find("#leave").onclick = () => g.lobby.show("academy");
    find("#advance").onclick = () => {
      this.sound.stop();
      if (end) this.finish();
      else loadQuestion(r);
    };
  }
  finish() {
    const g = this.g, r = g.runner, {id, items} = r.course;
    if (!g.store.finishLesson(r)) return;
    g.music.setLevel(.31);
    const normal = typeof id === "number";
    const next = normal && r.correct >= 3 && id < lessons.length-1;
    const find = this.overlay(`<span class="eyebrow">${label(id)}</span>
      <h2>${r.correct} / ${items.length} 題正確</h2>
      <b>${normal ? marks(stars(r.correct)) : r.score + " 分"}　·　金幣 +${r.coins}</b>
      ${normal && r.correct < 3 ? "<p>答對三題就過關，先複習錯題吧。</p>" : ""}
      ${g.store.error ? "<p>這次進度無法存入裝置。</p>" : ""}
      ${id === "mix" ? submitButton() : ""}
      ${next ? '<button class="primary" id="continue">下一關 · ' + lessons[id+1].title + '</button>' : ""}
      ${this.player.mistakes.length ? '<button class="secondary" id="review">複習錯題（' + this.player.mistakes.length + '）</button>' : ""}
      ${id !== "review" ? '<button class="secondary" id="retry">再試一次</button>' : ""}
      <button class="text-button" id="back-map">回到學習闖關</button>`);
    if (next) find("#continue").onclick = () => this.open(id + 1);
    if (find("#retry")) find("#retry").onclick = () => this.start(id);
    if (find("#review")) find("#review").onclick = () => this.start("review");
    if (find("#upload")) find("#upload").onclick = e => upload(e.currentTarget, g);
    find("#back-map").onclick = () => g.lobby.show("academy");
  }
}
