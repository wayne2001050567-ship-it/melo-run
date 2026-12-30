// Optional same-origin D1 endpoint. No player names or audio are sent.
import { challenge } from "../src/learning/catalog.js";

export function validateRun(data) {
  if (!data || typeof data !== "object") return null;
  const {player, seed, hero, answers} = data;
  if (!Number.isInteger(seed) || seed < 0 || seed > 0xffffffff ||
      typeof player !== "string" || !/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(player) ||
      !["melo","mysteryStudent","mengmeng","fanfan"].includes(hero) ||
      !Array.isArray(answers) || answers.length !== 12 ||
      answers.some(i => ![0,1,2].includes(i))) return null;
  const points = challenge(seed).reduce((sum, q, i) => sum + (q.options[answers[i]] === q.answer ? 100 : 0), 0);
  return { player, hero, points };
}

export async function rank(request, db) {
  const json = (body, status = 200) => Response.json(body, { status, headers: {"Cache-Control":"no-store"} });
  if (request.method === "GET") {
    const {results} = await db.prepare(
      "SELECT upper(substr(player,1,6)) tag, hero, points FROM scores ORDER BY points DESC, time ASC LIMIT 30"
    ).all();
    return json(results);
  }
  if (request.method !== "POST") return json({}, 405);
  if (!request.headers.get("content-type")?.startsWith("application/json") ||
      Number(request.headers.get("content-length")) > 2048) return json({},400);
  const entry = validateRun(await request.json().catch(()=>null));
  if (!entry) return json({},400);
  await db.prepare(`INSERT INTO scores (player,hero,points,time) VALUES (?,?,?,?)
    ON CONFLICT(player) DO UPDATE SET hero=excluded.hero, points=excluded.points, time=excluded.time
    WHERE excluded.points > scores.points`).bind(entry.player,entry.hero,entry.points,Date.now()).run();
  return json({points: entry.points});
}
