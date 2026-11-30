// Rendering-only feedback loop; never changes simulation time or game speed.
export class RenderQuality {
  constructor({ deviceRatio = 1, mobile = false } = {}) {
    this.max = Math.min(deviceRatio, mobile ? 1.5 : 1.75);
    this.min = Math.min(this.max, 0.85);
    this.ratio = this.max;
    this.frames = 0;
    this.seconds = 0;
    this.good = 0;
  }
  observe(dt, active) {
    if (!active || !Number.isFinite(dt) || dt <= 0 || dt > 0.25) return false;
    this.frames++;
    this.seconds += dt;
    if (this.seconds < 3) return false;
    const fps = this.frames / this.seconds;
    this.frames = 0;
    this.seconds = 0;
    let next = this.ratio;
    if (fps < 45) {
      next = Math.max(this.min, this.ratio - 0.2);
      this.good = 0;
    } else if (fps > 58) {
      if (++this.good >= 3) {
        next = Math.min(this.max, this.ratio + 0.1);
        this.good = 0;
      }
    } else this.good = 0;
    next = Math.round(next * 100) / 100;
    if (next === this.ratio) return false;
    this.ratio = next;
    return true;
  }
}
