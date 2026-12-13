import { BALANCE } from "../data/config.js";
const KEY = "melo-run.player.v1";
export const freshPlayer = () => ({
  version: 1,
  coins: 0,
  records: {},
  keyRecords: {},
  modeRecords: { items: 0, classic: 0 },
  unlockedCharacters: ["melo"],
  unlockedMaps: ["studioStreet"],
  character: "melo",
  map: "studioStreet",
  settings: { sound: true, mode: "items", keys: ["C"], keyMode: "single" },
  settledRuns: [],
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
      return {
        ...base,
        ...raw,
        coins: Math.max(0, Number(raw.coins) || 0),
        settings: { ...base.settings, ...raw.settings },
        records: raw.records || {},
        keyRecords: raw.keyRecords || {},
        modeRecords: { ...base.modeRecords, ...raw.modeRecords },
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
