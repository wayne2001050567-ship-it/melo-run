import { KEYS, SCALES, noteDegree, pretty, shuffle } from "../theory/note-degree.js";

export const topics = ["樂理", "聽力", "節奏", "調性級數"];
const sol = ["Do", "Re", "Mi", "Fa", "Sol", "La", "Si"];
const letters = SCALES.C;
const chords = ["小三", "大三", "掛四"];
const intervals = ["大二度", "大三度", "完全五度"];
const steps = [2, 4, 7];
const dirs = ["下行", "同音", "上行"];
const pairs = (values, fn) => values.map((v, i) => [v, fn(i)]);
const pitch = (i, root = 60) => [root, root + steps[i]];
const chord = (i, root = 60) => [[root, root + 3 + i, root + 7]];
const directions = (i, root = 60, size = 5) => [root, root + (i - 1) * size];
export const lessons = [
  ["音名與唱名", "C 大調的 Do 是 C。從 Do 往上唱，每次往右移一格，唱到 Si 之後又回到高一個八度的 Do。", "Do　Re　Mi　Fa　Sol　La　Si"],
  ["全音與半音", "在鋼琴上，相鄰兩鍵（含黑鍵）相隔半音。相鄰白鍵中，只有 E 到 F、B 到上方的 C 相隔半音，其餘相隔全音。", "C  全  D  全  E  半  F  全  G  全  A  全  B  半  C"],
  ["三和弦拼圖", "在 C 大調音階裡選一個起點，每隔一個音取一次，共取三個音。從 D 開始，跳過 E 取 F，再跳過 G 取 A。", "D　·　F　·　A"],
  ["音高方向", "先哼出第一個音。第二個音比它高是上行，比它低是下行，兩個一樣高是同音。點下方的按鈕比較。", "聽第二個音往哪裡走", pairs(dirs, i => directions(i))],
  ["音程距離", "這一關都往上跳。大二度有 2 個半音，大三度有 4 個，完全五度有 7 個。先聽聽三種距離。", "Do–Re　／　Do–Mi　／　Do–Sol", pairs(intervals, i => pitch(i))],
  ["和弦色彩", "比較同一個根音上的三種和弦。小三和弦的中間音比大三和弦低半音，掛四則將三度換成四度。", "1 ♭3 5　／　1 3 5　／　1 4 5", pairs(chords, i => chord(i))],
  ["音符時值", "4/4 拍的一拍是一個四分音符。八分音符是半拍，二分音符是兩拍，全音符是四拍。", "兩個八分音符 ＝ 一拍"],
  ["聽出細分", "跟著第一下重音數四拍。其中一拍會平均敲兩下，聽聽它在第幾拍。", "咚　答答　答　答", [["第 2 拍敲兩下", { split: 1 }]]],
  ["穩拍接力", "先聽四下預備拍，從第五聲開始跟著點四下。至少三下落在節拍前後 150 毫秒內就算答對。建議使用手機喇叭。", "聽 2 3 4　｜　打 2 3 4"],
  ["C 大調出發", "調名就是第 1 級。從 C 開始往上數，G 在第五個位置，所以 G 是 C 大調的第 5 級。", "C　D　E　F　G　A　B"],
  ["升降記號", "G 大調從 G 起算，最後一音是 F♯。F 大調從 F 起算，第 4 級是 B♭。先看清楚題目的調名。", "G A B C D E F♯　／　F G A B♭ C D E"],
  ["十二大調", "先把調名當成第 1 級，再依音名字母順序往上數。升降記號不會改變字母所在的位置。", "例　D　E　F♯　G　A　B　C♯"],
].map(([title, guide, example, demos], id) => ({
  id, title, guide, example, demos, topic: topics[Math.floor(id / 3)],
}));

export function question(id, random = Math.random) {
  const pick = n => Math.floor(random() * n);
  const n = pick(7), k = pick(3), root = 55 + pick(10);
  function make(prompt, answer, choices, explanation, audio = null, bpm = 0) {
    const others = shuffle(choices.filter(v => v !== answer), random).slice(0, 2);
    return { id, prompt, answer, options: shuffle([answer, ...others], random), explanation, audio, bpm };
  }
  if (id === 0) return make("C 大調的 " + sol[n] + " 是？", letters[n], letters,
    sol[n] + " 排第 " + (n + 1) + "，對應的音名是 " + letters[n] + "。");
  if (id === 1) {
    const end = (n + 1 + pick(2)) % 7;
    const indexes = [0, 2, 4, 5, 7, 9, 11];
    const delta = (indexes[end] - indexes[n] + 12) % 12;
    const name = letters[n] + " 往上到 " + letters[end];
    return make(name + " 有幾個半音？", String(delta), ["1","2","3","4"],
      name + " 相隔 " + delta + " 個半音。" + (delta === 2 ? "這就是一個全音。" : "經過 E–F 或 B–C 時只數一個半音。"));
  }
  if (id === 2) {
    const a = letters[n], b = letters[(n+2)%7], c = letters[(n+4)%7];
    return make("C 大調　" + a + "・？・" + c, b, letters.filter(x => x !== a && x !== c),
      "在 C 大調音階裡，從 " + a + " 隔一音取一次，得到 " + [a,b,c].join("、") + "。");
  }
  if (id === 3) {
    const size = 2 + pick(6);
    return make("第二音往哪走？", dirs[k], dirs, k === 1 ? "兩個音的音高一樣。" :
      "第二個音比第一個音" + (k === 0 ? "低" : "高") + size + " 個半音。", directions(k, root, size));
  }
  if (id === 4) return make("聽到了哪個音程？", intervals[k], intervals,
    "向上跳 " + steps[k] + " 個半音，距離相當於 Do 到 " + ["Re","Mi","Sol"][k] + "。", pitch(k, root));
  if (id === 5) return make("聽到了哪種和弦？", chords[k], chords,
    "中間音比根音高 " + (3+k) + " 個半音，音級是 " + ["1 ♭3 5","1 3 5","1 4 5"][k] + "。", chord(k, root));
  if (id === 6) {
    const i = pick(4), note = ["八分","四分","二分","全"][i] + "音符";
    const beats = [0.5,1,2,4][i], count = i === 3 ? 1 : 1 + pick(2);
    return make("4/4 拍，" + count + " 個" + note + "幾拍？", String(beats*count), ["0.5","1","2","4"],
      "一個" + note + "是 " + beats + " 拍，乘以 " + count + " 就是 " + beats*count + " 拍。");
  }
  if (id === 7) {
    const split = pick(4);
    return make("哪一拍敲了兩下？", String(split+1), ["1","2","3","4"],
      [0,1,2,3].map(i => i === split ? "答答" : "答").join("　") + "。第 " + (split+1) + " 拍分成兩個八分音符。", {split});
  }
  if (id === 8) {
    const bpm = [72,84,96,108,120][pick(5)];
    return make(bpm + " BPM", "合拍", [], "每拍間隔約 " + Math.round(60000/bpm) + " 毫秒。", null, bpm);
  }
  const q = noteDegree.generate({keys: id === 9 ? ["C"] : id === 10 ? ["G","F"] : KEYS, rng: random});
  return make(pretty(q.key) + " 大調的 " + pretty(q.note) + " 是第幾級？", String(q.answer), q.options.map(String),
    SCALES[q.key].map(pretty).join("　") + "。從 " + pretty(q.key) + " 數起，" + pretty(q.note) + " 是第 " + q.answer + " 級。");
}

export const signature = q => JSON.stringify([q.id, q.prompt, q.audio]);
export function deck(id, random = Math.random) {
  const items = [], seen = new Set();
  while (items.length < 5) {
    let q;
    for (let i = 0; i < 60; i++) {
      q = question(id, random);
      if (!seen.has(signature(q)) && (i >= 10 || q.answer !== items.at(-1)?.answer)) break;
    }
    items.push(q);
    seen.add(signature(q));
  }
  return items;
}

export function challenge(seed) {
  let x = seed >>> 0;
  const random = () => ((x = (Math.imul(1664525, x) + 1013904223) >>> 0) / 4294967296);
  return [0,3,6,9,1,4,7,10,2,5,11,11].map(id => question(id, random));
}

export function gradeTaps(offsets) {
  const hits = offsets.filter(x => Number.isFinite(x) && Math.abs(x) <= 150).length;
  return { hits, pass: hits >= 3 };
}
