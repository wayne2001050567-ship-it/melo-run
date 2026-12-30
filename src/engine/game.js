import { BALANCE as B } from "../data/config.js";
import { QUESTION_TYPES, KEYS } from "../theory/note-degree.js";
import { loadQuestion, updateLesson } from "../learning/run.js";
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
  start({ mode = "items", keys = ["C"], course = null } = {}) {
    this.course = course;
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
      fever: 0,
      feverBonus: 0,
      feverCount: 0,
      lane: 1,
      x: 1,
      progress: 0,
      elapsed: 0,
      distance: 0,
      currentBaseSpeed: 1,
      speedMultiplier: 1,
      lastSlowSpawn: -Infinity,
      slow: 0,
      double: 0,
      lastError: null,
      question: null,
      keyScores: {},
    });
    this.state = "running";
    if (course) loadQuestion(this);
    else this.next();
  }
  get baseSpeed() {
    return 1 + Math.floor(this.correct / B.speedEvery) * B.speedStep;
  }
  get speed() {
    return this.currentBaseSpeed * this.speedMultiplier;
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
      const eligible = this.slow === 0 && this.elapsed - this.lastSlowSpawn >= B.slowCooldown;
      const roll = this.rng();
      const kind = eligible && roll < B.slowWeight ? "slow" : "double";
      if (kind === "slow") this.lastSlowSpawn = this.elapsed;
      this.pickup = {
        kind,
        lane: Math.floor(this.rng() * 3),
      };
    } else if (this.rng() < B.coinChance) {
      this.pickup = { kind: "coin", lane: Math.floor(this.rng() * 3) };
    }
    this.onEvent("question");
  }
  move(dir) {
    if (this.state === "running" && !(this.course && (this.committed || this.question.bpm)))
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
    if (this.course) return updateLesson(this, Math.min(dt, .25));
    let left = Math.min(dt, 0.25);
    while (left > 1e-8 && this.state === "running") {
      // Stop exactly at each pickup/answer boundary, then consume the remaining
      // frame against the next question. No discarded overshoot at high speed.
      const boundary = this.pickup && !this.pickup.taken && this.progress < B.pickupProgress
        ? B.pickupProgress : 1;
      const speed = this.speed;
      const step = Math.min(left, 1 / 120, (boundary - this.progress) * B.reaction / speed);
      left -= step;
      this.x +=
        Math.sign(this.lane - this.x) *
        Math.min(Math.abs(this.lane - this.x), step / B.laneDuration);
      this.elapsed += step;
      this.fever = Math.max(0, this.fever - step);
      this.slow = Math.max(0, this.slow - step);
      this.double = Math.max(0, this.double - step);
      const before = this.progress;
      this.progress += (step * speed) / B.reaction;
      this.distance += step * speed * 12;
      this.currentBaseSpeed += (this.baseSpeed - this.currentBaseSpeed) * (1 - Math.exp(-step / B.speedSmoothing));
      const multiplier = this.slow > 0 ? B.slowFactor : 1;
      this.speedMultiplier += (multiplier - this.speedMultiplier) * (1 - Math.exp(-step / B.slowSmoothing));
      if (
        this.pickup &&
        !this.pickup.taken &&
        before < B.pickupProgress &&
        this.progress >= B.pickupProgress - 1e-10
      ) {
        this.pickup.taken = true;
        if (Math.abs(this.x - this.pickup.lane) < 0.35)
          this.collect(this.pickup.kind);
      }
      if (this.progress >= 1 - 1e-10) this.answer();
    }
  }
  awardCoins(amount) {
    this.coins += amount;
    if (this.fever > 0) {
      this.feverBonus += amount;
      this.coins += amount;
    }
  }
  collect(kind) {
    if (kind === "coin") this.awardCoins(1);
    if (kind === "slow") {
      if (this.slow > 0) return;
      this.slow = B.slowDuration;
    }
    if (kind === "double") this.double = B.doubleDuration;
    this.onEvent("pickup", kind);
  }
  answer() {
    if (this.state !== "running") return;
    const chosenLane =
      Math.abs(this.x - Math.round(this.x)) < 0.35 ? Math.round(this.x) : -1;
    const selected = this.question.options[chosenLane] ?? null;
    if (selected === this.question.answer) {
      const points = B.points * (this.double > 0 ? 2 : 1);
      this.score += points;
      this.keyScores[this.question.key] =
        (this.keyScores[this.question.key] || 0) + points;
      this.correct++;
      this.combo++;
      if (this.combo % B.feverEvery === 0) {
        this.fever = B.feverDuration;
        this.feverCount++;
      }
      this.awardCoins(B.answerCoins);
      this.onEvent("correct", points);
      if (this.score >= B.clearScore) {
        this.state = "cleared";
        this.onEvent("cleared");
      } else {
        this.next();
      }
    } else {
      this.lastError = { ...this.question, selected };
      this.state = "over";
      this.onEvent("over");
    }
  }
}
