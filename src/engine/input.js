export function bindInput(element, game) {
  let touch = null;
  const down = (e) => {
    if (!e.isPrimary) return;
    touch = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
    };
    // Synthetic events and canceled iOS pointers may no longer be active.
    try {
      element.setPointerCapture?.(e.pointerId);
    } catch {}
  };
  const move = (e) => {
    if (!touch || e.pointerId !== touch.id) return;
    const dx = e.clientX - touch.x,
      dy = e.clientY - touch.y;
    if (Math.abs(dx) >= 28 && Math.abs(dx) > Math.abs(dy) * 1.25) {
      game.move(Math.sign(dx));
      touch = null;
    }
  };
  element.addEventListener("pointerdown", down);
  element.addEventListener("pointermove", move);
  element.addEventListener("pointerup", () => (touch = null));
  element.addEventListener("pointercancel", () => (touch = null));
  window.addEventListener("keydown", (e) => {
    if (
      ["ArrowLeft", "ArrowRight"].includes(e.key) &&
      game.state === "running"
    ) {
      e.preventDefault();
      if (!e.repeat) game.move(e.key === "ArrowLeft" ? -1 : 1);
    }
    if (e.key === "Escape") game.pause();
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) game.pause();
  });
  window.addEventListener("blur", () => game.pause());
}
