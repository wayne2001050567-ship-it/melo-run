import { runResults } from "./results.js";
import { Game as Runner } from "../engine/game.js";
import { World } from "../render/scene.js";
import { PlayerStore } from "../storage/player.js";
import { KEYS, pretty } from "../theory/note-degree.js";
import {
  BALANCE, CHARACTERS,
  MAPS,
  DEFAULT_MAP_ID,
} from "../data/config.js";
import { bindInput } from "../engine/input.js";
import { StartCountdown } from "./countdown.js";
import { Music, quietQuestion } from "./music.js";
import solo from "../audio/fever.mp3?inline";
import percussion from "../audio/overdrive.mp3?inline";
import track from "../audio/night-groove.mp3?inline";
import { AudioFeedback } from "./audio.js";
import { Lobby } from "./lobby.js";
import { Learning } from "../learning/learning.js";
export class Game {
  constructor(root) {
    this.root = root;
    this.store = new PlayerStore();
    this.audio = new AudioFeedback();
    this.settings = this.store.data.settings;
    this.settings.keys = this.settings.keys.filter((k) => KEYS.includes(k));
    if (!this.settings.keys.length) this.settings.keys = ["C"];
    this.runner = new Runner();
    this.screen = "home";
    root.innerHTML = `<div id="world"></div><div class="vignette"></div><div id="hud" hidden></div><main id="panel"></main><div id="toast" role="status"></div><div class="brand-corner">MELO MUSIC STUDIO</div>`;
    this.panel = root.querySelector("#panel");
    this.hud = root.querySelector("#hud");
    this.toast = root.querySelector("#toast");
    try {
      this.world = new World(
        root.querySelector("#world"),
        CHARACTERS[this.store.data.character] || CHARACTERS.melo,
        MAPS[DEFAULT_MAP_ID],
      );
    } catch {
      this.panel.innerHTML =
        '<section class="card"><h1>需要 WebGL</h1><p>請開啟瀏覽器的硬體加速後重新載入。</p></section>';
      return;
    }
    this.audio.enabled = this.settings.sound;
    this.music = new Music(this.audio, this.settings, track, () => this.lobby?.refreshMusic(), percussion, solo);
    this.runner.onEvent = (type, data) => this.event(type, data);
    bindInput(root.querySelector("#world"), this.runner);
    this.lobby = new Lobby(this);
    this.learning = new Learning(this);
    this.home();
    this.world.character.ready.then(() => {
      this.lobby.refreshCharacter();
      if (this.world.character.status === "fallback")
        this.feedback(`${this.world.characterDefinition.name}載入失敗，暫用幾何角色`);
    });
    const suspendStart=()=>{if(this.screen!=="countdown")return;this.startSuspended=true;this.countdown?.pause();this.drawCountdown();};
    document.addEventListener('visibilitychange',()=>{if(document.hidden)suspendStart();});
    window.addEventListener('blur',suspendStart);
    let last = performance.now();
    const frame = (now) => {
      const wallTime = (now - last) / 1000;
      const dt = Math.min(wallTime, 0.1);
      last = now;
      if(this.screen==='countdown'&&this.countdown){
        const changed=this.countdown.update(wallTime);
        if(this.countdown.done){this.countdown=null;this.pendingStart=null;this.beginRun();}
        else if(changed)this.drawCountdown();
      }
      this.runner.update(dt);
      if (this.screen === "lesson") this.learning.refresh();
      // The stationary night scene only needs one frame behind a modal.
      const frozen = this.screen === "cleared" || this.screen === "over" || this.screen === "pause" || this.screen === "lesson-result" ||
        (this.screen === "countdown" && this.countdown);
      const key = frozen ? [this.screen, innerWidth, innerHeight, this.world.map?.status,
        this.world.map?.metrics?.guest?.status].join(":") : null;
      if (!document.hidden && (!this.lobby.isOpen || this.lobby.needsPreview) &&
          (!key || key !== this.frozenFrame)) this.world.update(this.runner, dt);
      this.frozenFrame = key;
      this.hudTime = (this.hudTime || 0) + dt;
      if (this.screen === "play" && this.hudTime > 0.05) {
        this.drawHud();
        this.hudTime = 0;
      }
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  }
  keys() {
    return this.settings.keyMode === "all" ? KEYS : this.settings.keys;
  }
  best() {
    return (
      this.store.data.records[
        this.store.recordKey(this.settings.mode, this.keys())
      ] || 0
    );
  }
  persist() {
    this.store.save();
    this.audio.enabled = this.settings.sound;
  }
  home() { this.lobby.show('home'); }
  async start(course = null) {
    if(this.pendingStart||this.world.character.status==='loading'||this.lobby.switching)return;
    this.audio.stopResult();
    this.music.setSpeed(1);
    this.pendingCourse = course;
    this.music.setLevel(course && quietQuestion(course.items[0]) ? 0 : .38);
    this.root.classList.remove("lobby-open");
    const token={};this.pendingStart=token;this.startSuspended=false;
    this.audio.enabled=this.settings.sound;this.audio.unlock();
    this.screen='countdown';this.root.dataset.screen='countdown';this.runner.state='countdown';this.hud.hidden=true;
    this.panel.className='countdown-overlay preparing';this.drawCountdown();
    await this.world.prepareRun();
    if(this.pendingStart!==token||this.screen!=='countdown')return;
    this.countdown=new StartCountdown(3);if(this.startSuspended||document.hidden)this.countdown.pause();
    this.panel.className='countdown-overlay';this.drawCountdown();
  }
  drawCountdown(){
    if(this.screen!=='countdown')return;
    const paused=this.startSuspended||this.countdown?.paused;
    this.panel.innerHTML=`<section class="countdown-card" role="status" aria-live="polite"><span class="eyebrow">MELO MUSIC STUDIO</span><div id="countdown-value" class="countdown-value">${this.countdown?this.countdown.value:'♪'}</div><p>${paused?'準備好，再一起出發。':this.countdown?'準備出發':'準備工作室場景…'}</p>${paused?'<button id="continue-countdown" class="primary">繼續倒數</button>':''}<button id="cancel-start" class="text-button">返回大廳</button></section>`;
    this.panel.querySelector('#cancel-start').onclick=()=>this.home();
    const resume=this.panel.querySelector('#continue-countdown');if(resume)resume.onclick=()=>{this.audio.unlock();this.startSuspended=false;this.countdown?.resume();this.drawCountdown();};
  }
  beginRun() {
    this.hud.classList.remove("fever-active");
    this.audio.enabled = this.settings.sound;
    this.audio.unlock();
    this.runId =
      globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random()}`;
    this.runKeys = [...this.keys()];
    this.runMode = this.settings.mode;
    this.peakBpm = 120;
    this.previousBest = this.best();
    const course = this.pendingCourse;
    this.pendingCourse = null;
    this.runner.start({ keys: this.runKeys, mode: this.runMode, course });
    if (course) return;
    this.screen = "play";
    this.root.dataset.screen = "play";
    this.panel.innerHTML = "";
    this.panel.className = "";
    this.hud.hidden = false;
    this.hud.innerHTML = `<div class="hud-top"><div class="score-box"><small>分數</small><strong id="score">0</strong><span id="score-gain" aria-hidden="true"></span></div><button id="pause" aria-label="暫停"><svg width="18" height="18" viewBox="0 0 18 18" fill="currentColor"><path d="M3 2h4v14H3zM11 2h4v14h-4z"/></svg></button><div class="hud-tools"><div class="hud-coins">● <span id="coins">0</span></div><div id="effects" aria-label="生效中的道具"></div></div></div><div class="hud-sub"><span id="best"></span><span id="combo"></span><span id="speed"></span></div><section class="question"><div id="key"></div><strong id="note"></strong><small>跑向對應級數</small><div class="timer"><i id="timer"></i></div></section><div class="sr-only" id="gate-options" aria-label="左、中、右答案門"></div><div class="swipe-hint">← 左右滑動換道 →</div><div class="fever-meter" hidden><b></b><i></i></div>`;
    this.hud.querySelector("#pause").onclick = () => this.runner.pause();
    this.drawHud();
  }
  drawHud() {
    const r = this.runner,
      q = r.question;
    const set = (id, value) =>
      (this.hud.querySelector("#" + id).textContent = value);
    set("score", r.score.toLocaleString());
    set("coins", r.coins);
    this.hud.querySelector("#score").style.fontSize = `${Math.min(innerWidth < 760 && innerHeight <= 740 ? 26 : 32, 130 / r.score.toLocaleString().length)}px`;
    this.hud.querySelector(".swipe-hint").classList.toggle("hint-hidden", r.elapsed >= 5);
    set("best", `目標 10,000 · 最高 ${Math.max(this.best(), r.score)}`);
    set("combo", `${r.combo} 連擊`);
    const fever = r.fever > 0;
    const meter = this.hud.querySelector(".fever-meter");
    meter.hidden = !fever && r.elapsed < 5;
    this.hud.classList.toggle("fever-active",fever);
    meter.firstChild.textContent = fever
      ? `♫ FEVER TIME　金幣 ×2　${Math.ceil(r.fever)}s`
      : `FEVER　${r.combo % BALANCE.feverEvery} / ${BALANCE.feverEvery}`;
    meter.lastChild.style.transform = `scaleX(${fever ? r.fever / BALANCE.feverDuration : (r.combo % BALANCE.feverEvery) / BALANCE.feverEvery})`;
    const bpm = this.music.setSpeed(r.speed, fever);
    this.peakBpm = Math.max(this.peakBpm,bpm);
    set("speed", r.speed.toFixed(1) + "×" + (this.settings.music ? " · " + bpm + " BPM" : " 速度"));
    set("key", `${pretty(q.key)} 大調`);
    set("note", pretty(q.note));
    set("gate-options", q.options.join(","));
    this.hud.querySelector("#timer").style.transform =
      `scaleX(${Math.max(0, 1 - r.progress)})`;
    this.hud.querySelector("#effects").innerHTML = [
      r.slow > 0 ? ["slow", `⌛ ${Math.ceil(r.slow)}s`, "沙漏"] : null,
      r.double > 0 ? ["double", `ϟ ${Math.ceil(r.double)}s`, "雙倍積分"] : null,
    ].filter(Boolean).map(([id, text, label]) => `<span data-effect="${id}" aria-label="${label}" title="${label}">${text}</span>`).join("");
  }
  pulse(selector, className) {
    const element = this.hud.querySelector(selector);
    if (!element) return;
    element.classList.remove(className);
    void element.offsetWidth;
    element.classList.add(className);
  }
  event(type, data) {
    if (type === "lesson-question") return this.learning.draw();
    if (type === "explain") {
      this.learning.explain(data);
      if (data.ok) this.audio.play("correct");
      return;
    }
    if (type === "pause") {
      this.learning.sound.stop();
      this.music.setLevel(0);
    }
    if (type === "resume" && !this.runner.course) this.music.setLevel(.38);
    if (type === "over" || type === "cleared") {
      this.music.setSpeed(1);
      this.music.setLevel(.16);
    }
    if (type === "resume" && this.runner.course) return this.learning.draw();
    if (["correct", "pickup"].includes(type)) this.audio.play(type);
    if (type === "correct") {
      const gain = this.hud.querySelector("#score-gain");
      if (gain) gain.textContent = `+${data}`;
      this.pulse("#score-gain", "score-rise");
      this.pulse("#coins", "coin-bounce");
    }
    if (type === "pickup" && data === "coin") this.pulse("#coins", "coin-bounce");
    if (type === "pause") {
      this.screen = "pause";
      this.panel.className = "overlay";
      this.panel.innerHTML =
        '<section class="card pause-card"><span class="eyebrow">TAKE A BREATH</span><h2>休息一個小節</h2><p>準備好了，就繼續向前。</p><button id="resume" class="primary">繼續奔跑</button><button id="restart" class="secondary">重新開始</button><button id="home" class="text-button">返回首頁</button></section>';
      if (this.runner.course) {
        this.panel.querySelector("p").textContent = "重新開始或離開，本輪不計分。";
        this.panel.querySelector("#resume").textContent = "繼續練習";
      }
      this.panel.querySelector("#resume").onclick = () => {
        this.audio.unlock();
        this.runner.resume();
      };
      this.panel.querySelector("#restart").onclick = () => {
        if (this.runner.course) return this.learning.start(this.runner.course.id);
        this.settle();
        this.start();
      };
      this.panel.querySelector("#home").onclick = () => {
        this.settle();
        this.home();
      };
    }
    if (type === "resume") {
      this.screen = "play";
      this.panel.className = "";
      this.panel.innerHTML = "";
    }
    if (type === "over" || type === "cleared") {
      this.settle();
      this.results();
    }
  }
  feedback(text, alternate, error = false) {
    this.toast.classList.toggle("error", error);
    this.toast.textContent = alternate || text;
    this.toast.classList.remove("show");
    void this.toast.offsetWidth;
    this.toast.classList.add("show");
  }
  settle() {
    if (!this.runId || this.runner.course) return;
    this.store.settle({
      id: this.runId,
      score: this.runner.score,
      coins: this.runner.coins,
      keys: this.runKeys,
      mode: this.runMode,
      keyScores: this.runner.keyScores,
    });
  }
  results() {
    this.screen = this.runner.state === "cleared" ? "cleared" : "over";
    this.hud.hidden = true;
    this.root.dataset.screen = this.screen;
    runResults(this);
  }
}
