export class AudioFeedback {
  constructor() {
    this.context = null;
    this.enabled = true;
  }
  unlock() {
    try {
      this.context ??= new (window.AudioContext || window.webkitAudioContext)();
      this.context.resume();
    } catch {}
  }
  play(kind) {
    if (!this.enabled || !this.context) return;
    const ctx = this.context,
      o = ctx.createOscillator(),
      gain = ctx.createGain();
    o.connect(gain);
    gain.connect(ctx.destination);
    o.type = "sine";
    const now = ctx.currentTime;
    o.frequency.setValueAtTime(
      kind === "over" ? 180 : kind === "correct" ? 660 : 880,
      now,
    );
    o.frequency.exponentialRampToValueAtTime(
      kind === "over" ? 100 : 990,
      now + 0.12,
    );
    gain.gain.setValueAtTime(0.075, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    o.start();
    o.stop(now + 0.21);
  }
}
