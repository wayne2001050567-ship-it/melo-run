import { CHARACTERS } from "../data/config.js";

const endpoint = import.meta.env?.VITE_RANK_URL;
const escapeTag = x => /^[0-9A-F]{6}$/.test(x) ? x : "匿名";
export function ranking(player) {
  const rows = player.mixScores.map((entry, i) => {
    const date = new Date(entry.date).toLocaleDateString("zh-TW", { month: "numeric", day: "numeric" });
    return row(i, entry.hero, date, entry.score);
  });
  return `<section class="learn-board"><h2>綜合闖關 · 本機前十名</h2>
    <p>12 題混合挑戰，每題 100 分。包含聽力，請先開啟音量。</p>
    <button class="primary" data-learn="mix">挑戰綜合闖關</button>
    ${rows.join("") || "<p>完成第一輪後，就能留下紀錄。</p>"}
    ${endpoint ? '<h2>線上榜 · 各玩家最佳成績</h2><div id="online-scores" role="status">讀取中…</div>' :
    '<p class="development-note">此版本只顯示本機成績，不會上傳資料。</p>'}
  </section>`;
}
function row(i, hero, tag, score) {
  const name = Object.hasOwn(CHARACTERS, hero) ? CHARACTERS[hero].name : "旅人";
  return `<div class="learn-row"><strong>${i+1}</strong><span>${name} · ${tag}</span><b>${Number(score)} 分</b></div>`;
}
export async function loadScores(el, player) {
  if (!endpoint || !el) return;
  try {
    const res = await fetch(endpoint, {cache:"no-store"});
    if (!res.ok) throw Error();
    const rows = await res.json();
    const mine = player.playerId?.slice(0,6).toUpperCase();
    el.innerHTML = rows.map(({hero, tag, points}, i) =>
      row(i, hero, escapeTag(tag) + (mine === tag ? "（我）" : ""), points)
    ).join("") || "<p>還沒有人送出成績。</p>";
  } catch {
    el.textContent = "無法連線，仍可查看本機紀錄。";
  }
}
export function submitButton() {
  return endpoint ? '<button class="secondary" id="upload">以匿名代號送上排行榜</button><p>送出後只會顯示代號、角色與最高分。</p>' : "";
}
export async function upload(button, game) {
  const player = game.store.data;
  player.playerId ||= crypto.randomUUID();
  game.store.save();
  button.disabled = true;
  button.textContent = "送出中…";
  try {
    const {seed, answers} = game.runner.course;
    const res = await fetch(endpoint, {
      method: "POST", headers: {"Content-Type":"application/json"},
      body: JSON.stringify({seed, answers, hero:player.character, player:player.playerId}),
      signal: AbortSignal.timeout(12000),
    });
    if (!res.ok) throw Error();
    if (button.isConnected) game.lobby.show("ranking");
  } catch {
    button.disabled = false;
    button.textContent = "連線失敗，點此重試";
  }
}
