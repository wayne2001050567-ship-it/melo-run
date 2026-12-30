import { BALANCE, CHARACTERS, INSTRUMENTS } from "../data/config.js";
const KEY = "melo-run.player.v1";
export const freshPlayer = () => ({
  version: 1,
  coins: 0,
  records: {},
  keyRecords: {},
  modeRecords: { items: 0, classic: 0 },
  unlockedCharacters: ["melo"],
  unlockedInstruments: [],
  instrument: null,
  unlockedMaps: ["studioStreet"],
  character: "melo",
  map: "studioStreet",
  settings: { sound: true, music: true, mode: "items", keys: ["C"], keyMode: "single" },
  settledRuns: [],
  lessonBests: {},
  mistakes: [],
  mixScores: [],
  playerId: null,
});
export class PlayerStore {
  constructor(storage = globalThis.localStorage) {
    this.storage = storage;
    this.error = false;
    this.data = this.load();
  }
  load() {
    try {
      const raw = JSON.parse(this.storage.getItem(KEY) || "null");
      if (!raw) return freshPlayer();
      if (raw.version !== 1) {
        this.error = true;
        return freshPlayer();
      }
      const base = freshPlayer();
      const unlockedInstruments = Object.keys(INSTRUMENTS).filter(id =>
        Array.isArray(raw.unlockedInstruments) && raw.unlockedInstruments.includes(id));
      return {
        ...base,
        ...raw,
        unlockedInstruments,
        instrument: unlockedInstruments.includes(raw.instrument) ? raw.instrument : null,
        coins: Math.max(0, Number(raw.coins) || 0),
        settings: { ...base.settings, ...raw.settings, music: raw.settings?.music ?? raw.settings?.sound ?? true },
        records: raw.records || {},
        keyRecords: raw.keyRecords || {},
        modeRecords: { ...base.modeRecords, ...raw.modeRecords },
        unlockedCharacters: Array.isArray(raw.unlockedCharacters) ? [...new Set(["melo", ...raw.unlockedCharacters])] : ["melo"],
        lessonBests: raw.lessonBests || {},
        mistakes: Array.isArray(raw.mistakes) ? raw.mistakes.slice(0, 20) : [],
        mixScores: Array.isArray(raw.mixScores) ? raw.mixScores.slice(0, 10) : [],
        settledRuns: Array.isArray(raw.settledRuns) ? raw.settledRuns : [],
      };
    } catch {
      this.error = true;
      return freshPlayer();
    }
  }
  save() {
    try {
      this.storage.setItem(KEY, JSON.stringify(this.data));
      this.error = false;
    } catch {
      this.error = true;
    }
  }
  recordKey(mode, keys) {
    return `${mode}:${[...keys].sort().join(",")}`;
  }
  best(mode, keys) {
    return this.data.records[this.recordKey(mode, keys)] || 0;
  }
  keyBest(key) {
    return Math.max(0, ...["items", "classic"].map(mode => Math.max(
      Number(this.data.keyRecords[`${mode}:${key}`]) || 0,
      this.best(mode, [key]),
    )));
  }
  isKeyCleared(key) {
    return this.keyBest(key) >= BALANCE.clearScore;
  }
  buy(id) {
    return this.purchase(id, CHARACTERS, this.data.unlockedCharacters);
  }
  buyInstrument(id) {
    return this.purchase(id, INSTRUMENTS, this.data.unlockedInstruments, true);
  }
  equip(id) {
    const p = this.data;
    if (id !== null && !p.unlockedInstruments.includes(id)) return false;
    const old = p.instrument;
    p.instrument = id;
    this.save();
    if (this.error) p.instrument = old;
    return !this.error;
  }
  purchase(id, catalog, owned, wear = false) {
    const cost = catalog[id]?.price;
    const p = this.data;
    if (!cost || owned.includes(id) || p.coins < cost) return false;
    p.coins -= cost;
    owned.push(id);
    const old = p.instrument;
    if (wear) p.instrument = id;
    this.save();
    if (!this.error) return true;
    p.coins += cost;
    owned.pop();
    p.instrument = old;
    return false;
  }
  finishLesson(run) {
    const p = this.data, { id, items, answers } = run.course;
    if (items.length !== answers.length || p.settledRuns.includes(run.id)) return false;
    p.settledRuns.push(run.id);
    p.coins += run.coins;
    if (typeof id === "number") {
      p.lessonBests[id] = Math.max(p.lessonBests[id] || 0, run.correct);
    }
    if (id === "mix") {
      p.mixScores = [...p.mixScores, { score: run.score, hero: p.character, date: Date.now() }]
        .sort((a, b) => b.score - a.score || b.date - a.date).slice(0, 10);
    }
    this.save();
    return true;
  }
  settle(run) {
    if (this.data.settledRuns.includes(run.id)) return false;
    this.data.coins += run.coins;
    const key = this.recordKey(run.mode, run.keys);
    this.data.records[key] = Math.max(this.best(run.mode, run.keys), run.score);
    this.data.modeRecords[run.mode] = Math.max(
      this.data.modeRecords[run.mode] || 0,
      run.score,
    );
    for (const key of run.keys) {
      const k = `${run.mode}:${key}`;
      const score =
        run.keyScores?.[key] ?? (run.keys.length === 1 ? run.score : 0);
      this.data.keyRecords[k] = Math.max(this.data.keyRecords[k] || 0, score);
    }
    this.data.settledRuns.push(run.id);
    this.save();
    return true;
  }
}
