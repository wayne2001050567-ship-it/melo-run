import { BALANCE as B } from "../data/config.js";
import { QUESTION_TYPES, KEYS } from "../theory/note-degree.js";
export class Game {
  constructor({
    rng = Math.random,
    onEvent = () => {},
    questionType = "note-degree",
  } = {}) {
    this.rng = rng;
    this.onEvent = onEvent;
    this.generator = QUESTION_TYPES[questionType];
    this.state = "home";
  }
  start({ mode = "items", keys = ["C"] } = {}) {
    this.mode = mode;
    this.keys = keys.filter((k) => KEYS.includes(k));
    if (!this.keys.length) this.keys = ["C"];
    this.id =
      globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random()}`;
    Object.assign(this, {
      score: 0,
      coins: 0,
      correct: 0,
      combo: 0,
      lane: 1,
      x: 1,
      progress: 0,
      elapsed: 0,
      shield: false,
      slow: 0,
      double: 0,
      lastError: null,
      question: null,
      keyScores: {},
    });
    this.state = "running";
    this.next();
  }
  get baseSpeed() {
    return Math.min(
      B.maxSpeed,
      1 + Math.floor(this.correct / B.speedEvery) * B.speedStep,
    );
  }
  get speed() {
    return this.baseSpeed * (this.slow > 0 ? B.slowFactor : 1);
  }
  next() {
    this.question = this.generator.generate({
      keys: this.keys,
      previous: this.question,
      rng: this.rng,
    });
    this.progress = 0;
    this.pickup = null;
    if (this.mode === "items" && this.rng() < B.itemChance) {
      this.pickup = {
        kind: ["shield", "slow", "double"][Math.floor(this.rng() * 3)],
        lane: Math.floor(this.rng() * 3),
      };
    } else if (this.rng() < B.coinChance) {
      this.pickup = { kind: "coin", lane: Math.floor(this.rng() * 3) };
    }
    this.onEvent("question");
  }
  move(dir) {
    if (this.state === "running")
      this.lane = Math.max(0, Math.min(2, this.lane + dir));
  }
  pause() {
    if (this.state === "running") {
      this.state = "paused";
      this.onEvent("pause");
    }
  }
  resume() {
    if (this.state === "paused") {
      this.state = "running";
      this.onEvent("resume");
    }
  }
  update(dt) {
    if (this.state !== "running" || !Number.isFinite(dt) || dt <= 0) return;
    let left = Math.min(dt, 0.25);
    while (left > 1e-8 && this.state === "running") {
      const step = Math.min(left, 1 / 120);
      left -= step;
      this.x +=
        Math.sign(this.lane - this.x) *
        Math.min(Math.abs(this.lane - this.x), step / B.laneDuration);
      this.elapsed += step;
      this.slow = Math.max(0, this.slow - step);
      this.double = Math.max(0, this.double - step);
      const before = this.progress;
      this.progress += (step * this.speed) / B.reaction;
      if (
        this.pickup &&
        !this.pickup.taken &&
        before < B.pickupProgress &&
        this.progress >= B.pickupProgress
      ) {
        this.pickup.taken = true;
        if (Math.abs(this.x - this.pickup.lane) < 0.35)
          this.collect(this.pickup.kind);
      }
      if (this.progress >= 1) this.answer();
    }
  }
  collect(kind) {
    if (kind === "coin") this.coins++;
    if (kind === "shield") this.shield = true;
    if (kind === "slow") this.slow = B.slowDuration;
    if (kind === "double") this.double = B.doubleDuration;
    this.onEvent("pickup", kind);
  }
  answer() {
    const chosenLane =
      Math.abs(this.x - Math.round(this.x)) < 0.35 ? Math.round(this.x) : -1;
    const selected = this.question.options[chosenLane] ?? null;
    if (selected === this.question.answer) {
      const points = B.points * (this.double > 0 ? 2 : 1);
      this.score += points;
      this.keyScores[this.question.key] =
        (this.keyScores[this.question.key] || 0) + points;
      this.coins += B.answerCoins;
      this.correct++;
      this.combo++;
      this.onEvent("correct");
      this.next();
    } else if (this.shield) {
      this.shield = false;
      this.combo = 0;
      this.onEvent("shield");
      this.next();
    } else {
      this.lastError = { ...this.question, selected };
      this.state = "over";
      this.onEvent("over");
    }
  }
}
