import { Game as Runner } from "../engine/game.js";
import { World } from "../render/scene.js";
import { PlayerStore } from "../storage/player.js";
import { KEYS, pretty } from "../theory/note-degree.js";
import {
  CHARACTERS,
  MAPS,
  DEFAULT_MAP_ID,
} from "../data/config.js";
import { bindInput } from "../engine/input.js";
import { StartCountdown } from "./countdown.js";
import { AudioFeedback } from "./audio.js";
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
    this.runner.onEvent = (type, data) => this.event(type, data);
    bindInput(root.querySelector("#world"), this.runner);
    this.home();
    this.world.character.ready.then(() => {
      if (this.screen === "home") this.home();
      if (this.world.character.status === "fallback")
        this.feedback(`${this.world.characterDefinition.name}載入失敗，暫用幾何角色`);
    });
    const suspendStart=()=>{if(this.screen!=="countdown")return;this.startSuspended=true;this.countdown?.pause();this.drawCountdown();};
    document.addEventListener('visibilitychange',()=>{if(document.hidden)suspendStart();});
    window.addEventListener('blur',suspendStart);
    let last = performance.now();
    const frame = (now) => {
      const dt = Math.min((now - last) / 1000, 0.1);
      last = now;
      if(this.screen==='countdown'&&this.countdown){
        const changed=this.countdown.update(dt);
        if(this.countdown.done){this.countdown=null;this.pendingStart=null;this.beginRun();}
        else if(changed)this.drawCountdown();
      }
      this.runner.update(dt);
      this.world.update(this.runner, dt);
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
  home() {
    this.pendingStart=null;this.countdown=null;this.startSuspended=false;
    const entering = this.screen !== "home";
    this.screen = "home";
    this.root.dataset.screen = "home";
    this.runner.state = "idle";
    this.hud.hidden = true;
    this.panel.className = "home-panel";
    const selectedCharacter = this.world.characterDefinition;
    const availableCharacters = Object.values(CHARACTERS).filter(
      (def) =>
        def.availableByDefault ||
        this.store.data.unlockedCharacters.includes(def.id) ||
        def.id === selectedCharacter.id,
    );
    this.panel.innerHTML = `<header class="wordmark"><span class="eyebrow">MELO MUSIC STUDIO · 迷錄音樂工作室</span><h1>Melo<span>Run<span class="note">♪</span></span></h1><p>迷錄樂理跑酷</p></header><section class="character-showcase" aria-label="目前選用角色"><div id="character-stage" class="character-stage" role="img" aria-label="${selectedCharacter.name}的正面3D角色展示"></div><div class="character-caption"><div><small>目前角色</small><h2 id="character-name">${selectedCharacter.name}</h2></div><p>${selectedCharacter.lobby?.tagline || "準備好，一起出發。"}</p></div><div class="character-choices" ${availableCharacters.length < 2 ? "hidden" : ""} aria-label="選擇角色">${availableCharacters.map((def) => `<button data-character="${def.id}" aria-pressed="${def.id === selectedCharacter.id}">${def.name}</button>`).join("")}</div></section><section class="card home-card"><div class="topline"><span>選擇你的挑戰</span><span class="tag">LET’S RUN</span></div><div class="stats"><div><small>累積金幣</small><strong><i>●</i> ${this.store.data.coins.toLocaleString()}</strong></div><div><small>最高紀錄 · 目前挑戰</small><strong>${this.best().toLocaleString()}</strong></div></div><div class="field-title">調性挑戰</div><div class="segmented" id="key-mode">${[
      ["single", "單一調性"],
      ["mixed", "自訂混合"],
      ["all", "十二大調"],
    ]
      .map(
        ([v, t]) =>
          `<button data-value="${v}" aria-pressed="${this.settings.keyMode === v}" class="${this.settings.keyMode === v ? "active" : ""}">${t}</button>`,
      )
      .join(
        "",
      )}</div><div class="keys" ${this.settings.keyMode === "all" ? "hidden" : ""}>${KEYS.map((k) => `<button data-key="${k}" aria-pressed="${this.settings.keys.includes(k)}" class="${this.settings.keys.includes(k) ? "selected" : ""}">${pretty(k)}</button>`).join("")}</div><div class="field-title">遊戲模式</div><div class="mode-options">${[
      ["items", "◇", "輕盈冒險", "隨機道具"],
      ["classic", "♫", "純粹練習", "無道具"],
    ]
      .map(
        ([v, icon, t, s]) =>
          `<button data-mode="${v}" class="mode ${this.settings.mode === v ? "selected" : ""}" aria-pressed="${this.settings.mode === v}"><span>${icon}</span><b>${t}</b><small>${s}</small></button>`,
      )
      .join(
        "",
      )}</div><button class="primary" id="start">開始奔跑 <span>↗</span></button><div class="footer-row"><span>左右滑動換道 · 跑向正確級數</span><button id="sound" aria-label="切換音效">音效 ${this.settings.sound ? "開啟" : "關閉"}</button></div>${this.store.error ? '<p class="save-warning">無法保存本機紀錄，請檢查瀏覽器儲存空間。</p>' : ""}</section><footer class="home-footer">NOTE TO DEGREE <span>01 — 音名轉級數</span></footer>`;
    if (entering) this.panel.scrollTop = 0;
    this.world.setLobbyViewport(this.panel.querySelector("#character-stage"));
    this.panel.querySelectorAll("[data-character]").forEach(
      (button) =>
        (button.onclick = () => {
          const definition = CHARACTERS[button.dataset.character];
          if (
            !definition ||
            definition.id === this.world.characterDefinition.id
          )
            return;
          this.store.data.character = definition.id;
          this.store.save();
          const ready = this.world.selectCharacter(definition),
            current = this.world.character;
          this.home();
          ready.then(() => {
            if (this.world.character === current && this.screen === "home") {
              this.home();
              if (current.status === "fallback") this.feedback(`${definition.name}載入失敗，暫用幾何角色`);
            }
          });
        }),
    );
    const startButton = this.panel.querySelector("#start");
    startButton.disabled = this.world.character.status === "loading";
    if (startButton.disabled) startButton.textContent = `${selectedCharacter.name}載入中…`;
    startButton.onclick = () => this.start();
    this.panel.querySelector("#sound").onclick = () => {
      this.settings.sound = !this.settings.sound;
      this.persist();
      this.home();
    };
    this.panel.querySelectorAll("[data-key]").forEach(
      (b) =>
        (b.onclick = () => {
          const k = b.dataset.key;
          if (this.settings.keyMode === "single") this.settings.keys = [k];
          else if (this.settings.keys.includes(k)) {
            if (this.settings.keys.length > 1)
              this.settings.keys = this.settings.keys.filter((x) => x !== k);
          } else this.settings.keys.push(k);
          this.persist();
          this.home();
        }),
    );
    this.panel.querySelectorAll("[data-value]").forEach(
      (b) =>
        (b.onclick = () => {
          this.settings.keyMode = b.dataset.value;
          if (b.dataset.value === "single")
            this.settings.keys = [this.settings.keys[0]];
          this.persist();
          this.home();
        }),
    );
    this.panel.querySelectorAll("[data-mode]").forEach(
      (b) =>
        (b.onclick = () => {
          this.settings.mode = b.dataset.mode;
          this.persist();
          this.home();
        }),
    );
  }
  async start() {
    if(this.pendingStart)return;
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
    this.audio.enabled = this.settings.sound;
    this.audio.unlock();
    this.runId =
      globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random()}`;
    this.runKeys = [...this.keys()];
    this.runMode = this.settings.mode;
    this.runner.start({ keys: this.runKeys, mode: this.runMode });
    this.screen = "play";
    this.root.dataset.screen = "play";
    this.panel.innerHTML = "";
    this.panel.className = "";
    this.hud.hidden = false;
    this.hud.innerHTML = `<div class="hud-top"><div class="score-box"><small>分數</small><strong id="score">0</strong><span id="score-gain" aria-hidden="true"></span></div><button id="pause" aria-label="暫停">Ⅱ</button><div class="hud-tools"><div class="hud-coins">● <span id="coins">0</span></div><div id="effects" aria-label="生效中的道具"></div></div></div><div class="hud-sub"><span id="best"></span><span id="combo"></span><span id="speed"></span></div><section class="question"><div id="key"></div><strong id="note"></strong><small>跑向對應級數</small><div class="timer"><i id="timer"></i></div></section><div class="sr-only" id="gate-options" aria-label="左、中、右答案門"></div><div class="swipe-hint">← 左右滑動換道 →</div>`;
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
    set("best", `最高 ${Math.max(this.best(), r.score)}`);
    set("combo", `${r.combo} 連擊`);
    set("speed", `${r.speed.toFixed(1)}× 速度`);
    set("key", `${pretty(q.key)} 大調`);
    set("note", pretty(q.note));
    set("gate-options", q.options.join(","));
    this.hud.querySelector("#timer").style.transform =
      `scaleX(${Math.max(0, 1 - r.progress)})`;
    this.hud.querySelector("#effects").innerHTML = [
      r.shield ? ["shield", "◇", "護盾 · 抵擋一次答錯"] : null,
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
    if (["correct", "pickup", "shield", "over"].includes(type)) this.audio.play(type);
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
      this.panel.querySelector("#resume").onclick = () => this.runner.resume();
      this.panel.querySelector("#restart").onclick = () => {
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
    if (type === "over") {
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
    if (!this.runId) return;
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
    this.screen = "over";
    this.hud.hidden = true;
    const r = this.runner,
      q = r.lastError;
    this.panel.className = "overlay";
    this.panel.innerHTML = `<section class="card result-card"><span class="eyebrow">A LITTLE BETTER, EVERY RUN</span><h2>每一步，都是進步。</h2><div class="result-score"><small>本次分數</small><strong>${r.score.toLocaleString()}</strong></div><div class="result-stats"><div><small>答對題數</small><b>${r.correct}</b></div><div><small>獲得金幣</small><b>● ${r.coins}</b></div><div><small>最高紀錄</small><b>${this.best()}</b></div></div><div class="review"><small>最後一題 · ${pretty(q.key)} 大調</small><strong>${pretty(q.note)} → ${q.answer} 級</strong><p>你的答案：${q.selected ?? "換道中，未進入答案門"}</p></div><button class="primary" id="again">再跑一次 ↗</button><button class="text-button" id="home">返回首頁</button>${this.store.error ? '<p class="save-warning">本機儲存失敗，本局紀錄尚未保存。</p>' : ""}</section>`;
    this.panel.querySelector("#again").onclick = () => this.start();
    this.panel.querySelector("#home").onclick = () => this.home();
  }
}
