import test from "node:test";
import assert from "node:assert/strict";
import { bindInput } from "../src/engine/input.js";
import { Game } from "../src/engine/game.js";
test("滑動判斷：一次一格、連續手勢、忽略垂直與短距離、背景暫停", () => {
  const oldWindow = globalThis.window,
    oldDocument = globalThis.document;
  globalThis.window = new EventTarget();
  globalThis.document = new EventTarget();
  document.hidden = false;
  try {
    const element = new EventTarget(),
      g = new Game();
    g.start();
    bindInput(element, g);
    const send = (type, x, y, id = 1) => {
      const e = new Event(type);
      Object.assign(e, {
        clientX: x,
        clientY: y,
        pointerId: id,
        isPrimary: true,
      });
      element.dispatchEvent(e);
    };
    send("pointerdown", 200, 300);
    send("pointermove", 185, 300);
    assert.equal(g.lane, 1);
    send("pointermove", 160, 300);
    assert.equal(g.lane, 0);
    send("pointermove", 300, 300);
    assert.equal(g.lane, 0);
    send("pointerdown", 100, 300, 2);
    send("pointermove", 150, 300, 2);
    assert.equal(g.lane, 1);
    send("pointerdown", 100, 300, 3);
    send("pointermove", 150, 300, 3);
    assert.equal(g.lane, 2);
    send("pointerdown", 200, 300, 4);
    send("pointermove", 160, 400, 4);
    assert.equal(g.lane, 2);
    send("pointercancel", 160, 400, 4);
    document.hidden = true;
    document.dispatchEvent(new Event("visibilitychange"));
    assert.equal(g.state, "paused");
  } finally {
    globalThis.window = oldWindow;
    globalThis.document = oldDocument;
  }
});
