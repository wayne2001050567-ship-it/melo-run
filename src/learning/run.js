import { BALANCE } from "../data/config.js";
import { deck, challenge, signature } from "./catalog.js";

export function makeCourse(id, mistakes = [], seed = Math.floor(Math.random() * 2 ** 32)) {
  const items = id === "mix" ? challenge(seed) : id === "review" ? [...mistakes] : deck(id);
  return { id, seed, items, answers: [] };
}

export function loadQuestion(game) {
  const course = game.course;
  game.question = course.items[course.answers.length];
  game.progress = 0;
  game.pickup = null;
  game.committed = false;
  game.tapResult = null;
  game.state = "running";
  game.onEvent("lesson-question");
}

// Approach the gate, hold it in view until confirmation, then finish the stride.
// This clock is separate from the classic four-second collision window.
export function updateLesson(game, dt) {
  const delta = game.lane - game.x;
  game.x += Math.sign(delta) * Math.min(Math.abs(delta), dt / BALANCE.laneDuration);
  game.elapsed += dt;
  game.distance += dt * 9;
  game.progress = Math.min(game.committed ? 1 : .47, game.progress + dt * (game.committed ? 1.45 : .34));
  if (game.progress < 1) return;
  const q = game.question;
  const selected = q.bpm ? (game.tapResult.pass ? 0 : -1) : game.lane;
  const ok = q.options[selected] === q.answer;
  game.course.answers.push(selected);
  if (ok) {
    game.correct++;
    game.score += BALANCE.points;
    if (game.course.id !== "review") game.coins += BALANCE.answerCoins;
  }
  game.state = "explaining";
  game.onEvent("explain", { ok, selected });
}

export function confirmLane(game, lane, taps = null) {
  if (!game.course || game.state !== "running" || game.committed) return;
  if (![0,1,2].includes(lane) || !!game.question.bpm !== !!taps) return;
  game.lane = lane;
  game.tapResult = taps;
  game.committed = true;
}

export function saveAnswer(player, q, correct) {
  const filtered = player.mistakes.filter(x => signature(x) !== signature(q));
  player.mistakes = correct ? filtered : [q, ...filtered].slice(0, 20);
}

export function stars(correct) {
  return Math.max(0, Math.min(3, correct - 2));
}
