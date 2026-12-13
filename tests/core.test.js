import test from "node:test";
import assert from "node:assert/strict";
import { KEYS, SCALES, noteDegree } from "../src/theory/note-degree.js";
import { Game } from "../src/engine/game.js";
import { PlayerStore } from "../src/storage/player.js";
import { BALANCE as B } from "../src/data/config.js";
const rng = () => {
  let s = 23;
  return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
};
function game(mode = "classic") {
  const g = new Game({ rng: rng() });
  g.start({ keys: ["C"], mode });
  return g;
}
function answer(g, correct = true) {
  g.x = g.lane = correct
    ? g.question.options.indexOf(g.question.answer)
    : g.question.options.findIndex((n) => n !== g.question.answer);
  g.answer();
}
function advance(g, seconds) {
  for (let t = 0; t < seconds; t += 1 / 120)
    g.update(Math.min(1 / 120, seconds - t));
}
test("十二大調：七個依序字母與全全半全全全半、84 個拼寫", () => {
  const natural = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  const pc = (n) =>
    (natural[n[0]] + (n.endsWith("#") ? 1 : n.endsWith("b") ? -1 : 0) + 12) %
    12;
  assert.equal(KEYS.length, 12);
  for (const [key, notes] of Object.entries(SCALES)) {
    assert.equal(notes[0], key);
    assert.equal(new Set(notes.map((n) => n[0])).size, 7);
    assert.deepEqual(
      notes.map((n, i) => (pc(notes[(i + 1) % 7]) - pc(n) + 12) % 12),
      [2, 2, 1, 2, 2, 2, 1],
    );
  }
  assert.equal(SCALES["F#"][6], "E#");
});
test("題庫：所有音名級數、答案唯一、不重題、位置均有分布", () => {
  const random = rng();
  const positions = new Set();
  for (const key of KEYS) {
    let previous;
    const seen = new Set();
    for (let i = 0; i < 200; i++) {
      const q = noteDegree.generate({ keys: [key], previous, rng: random });
      assert.notEqual(q.id, previous?.id);
      assert.equal(SCALES[key][q.answer - 1], q.note);
      assert.equal(new Set(q.options).size, 3);
      assert(q.options.includes(q.answer));
      q.options.forEach((n) => assert(n >= 1 && n <= 7));
      positions.add(q.options.indexOf(q.answer));
      seen.add(q.note);
      previous = q;
    }
    assert.equal(seen.size, 7);
  }
  assert.equal(positions.size, 3);
});
test("4 秒碰撞時間、100 分與5金幣、錯誤結束", () => {
  const g = game();
  g.pickup = null;
  g.x = g.lane = g.question.options.indexOf(g.question.answer);
  advance(g, 3.9);
  assert.equal(g.score, 0);
  advance(g, 0.11);
  assert.equal(g.score, 100);
  assert.equal(g.coins, 5);
  answer(g, false);
  assert.equal(g.state, "over");
  assert(g.lastError.selected !== g.lastError.answer);
});
test("每五題基礎速度加0.1倍，沒有最高速度限制", () => {
  const g = game();
  for (let i = 0; i < 5; i++) answer(g);
  assert.equal(g.baseSpeed, 1.1);
  g.correct += 200;
  assert(Math.abs(g.baseSpeed - 5.1) < 1e-10);
});
test("換道流暢、有邊界，移動途中碰撞不會任意吸附", () => {
  const g = game();
  g.move(-1);
  assert.equal(g.x, 1);
  g.update(0.08);
  assert(g.x > 0 && g.x < 1);
  g.update(0.1);
  assert.equal(g.x, 0);
  g.move(-1);
  assert.equal(g.lane, 0);
  g.move(1);
  g.move(1);
  g.move(1);
  assert.equal(g.lane, 2);
  g.x = 0.5;
  g.answer();
  assert.equal(g.lastError.selected, null);
});
test("沙漏8秒，閃電10秒", () => {
  const g = game("items");
  g.collect("slow");
  assert.equal(g.speed, 1); // Smooth ramp, no instantaneous jump.
  g.pause();
  g.update(0.2);
  assert.equal(g.slow, 8);
  g.resume();
  g.slow = 0.1;
  g.pickup = null;
  advance(g, 0.2);
  assert.equal(g.slow, 0);
  g.collect("double");
  answer(g);
  assert.equal(g.score, 200);
  assert.equal(g.double, 10);
  g.double = 0.1;
  advance(g, 0.2);
  assert.equal(g.double, 0);
  answer(g);
  assert.equal(g.score, 300);
});
test("道具先於答案門抵達，5倍速度仍可跨兩道", () => {
  assert(
    ((1 - B.pickupProgress) * B.reaction) / 5 >
      B.laneDuration * 2 + 0.15,
  );
  const g = game("items");
  g.pickup = { kind: "coin", lane: 1 };
  advance(g, 1.6);
  assert.equal(g.coins, 1);
  assert(g.progress < 1);
  advance(g, 0.1);
  assert.equal(g.coins, 1);
  const c = game();
  for (let i = 0; i < 100; i++) {
    assert(!c.pickup || c.pickup.kind === "coin");
    answer(c);
  }
});
test("暫停凍結所有時間、恢復及重新開始", () => {
  const g = game();
  g.collect("double");
  g.pause();
  g.update(0.2);
  assert.equal(g.elapsed, 0);
  assert.equal(g.progress, 0);
  assert.equal(g.double, 10);
  g.resume();
  g.update(0.1);
  assert(g.progress > 0);
  g.start();
  assert.equal(g.score, 0);
  assert.equal(g.double, 0);
  assert.equal(g.x, 1);
});
test("存檔重載、各模式分開、單局不可重複結算", () => {
  const mem = new Map(),
    storage = { getItem: (k) => mem.get(k), setItem: (k, v) => mem.set(k, v) };
  let s = new PlayerStore(storage);
  const run = { id: "one", score: 500, coins: 26, mode: "items", keys: ["C"] };
  assert(s.settle(run));
  assert(!s.settle(run));
  s = new PlayerStore(storage);
  assert.equal(s.data.coins, 26);
  assert.equal(s.best("items", ["C"]), 500);
  assert.equal(s.best("classic", ["C"]), 0);
  assert.equal(s.data.keyRecords["items:C"], 500);
  assert(s.data.unlockedCharacters.includes("melo"));
});
test("損壞存檔與容量不足不造成遊戲崩潰", () => {
  const s = new PlayerStore({
    getItem: () => "{bad",
    setItem: () => {
      throw Error("quota");
    },
  });
  assert.equal(s.data.coins, 0);
  s.settle({ id: "bad", score: 0, coins: 1, mode: "classic", keys: ["C"] });
  assert(s.error);
});

test("一萬分立即通關，停止更新且不重複結算答案", () => {
  const g = game();
  for (let i = 0; i < 99; i++) answer(g);
  assert.equal(g.state, "running");
  g.progress = .999;
  g.x = g.lane = g.question.options.indexOf(g.question.answer);
  g.update(.25);
  assert.equal(g.state, "cleared");
  assert.equal(g.score, 10000);
  const elapsed = g.elapsed;
  g.update(.25); g.answer();
  assert.equal(g.elapsed, elapsed);
  assert.equal(g.score, 10000);
});
test("兩種模式各速度錯答均立即結束，包括舊護盾狀態", () => {
  for (const mode of ["classic", "items"]) for (const speed of [1, 3, 10]) {
    const g = game(mode);
    g.shield = true;
    g.currentBaseSpeed = speed;
    g.pickup = null;
    g.progress = .999;
    g.x = g.lane = g.question.options.findIndex(n => n !== g.question.answer);
    g.update(.25);
    assert.equal(g.state, "over");
    assert.equal(g.score, 0);
    const elapsed = g.elapsed;
    g.update(.25); g.answer();
    assert.equal(g.elapsed, elapsed);
    assert.equal(g.state, "over");
  }
});
test("通關讀取舊紀錄、分開記錄混合調性並可重載", () => {
  let saved;
  const storage = {getItem: () => saved, setItem: (_, value) => {saved = value;}};
  let s = new PlayerStore(storage);
  s.data.records["items:C"] = 10000;
  assert(s.isKeyCleared("C"));
  s.settle({id: "mixed", mode: "classic", keys: ["D", "G"], score: 10000, coins: 0, keyScores: {D: 6000, G: 4000}});
  s = new PlayerStore(storage);
  assert(s.isKeyCleared("C"));
  assert(!s.isKeyCleared("D"));
  assert(!s.isKeyCleared("G"));
  s.settle({id: "single", mode: "classic", keys: ["D"], score: 10000, coins: 0});
  assert(new PlayerStore(storage).isKeyCleared("D"));
});
