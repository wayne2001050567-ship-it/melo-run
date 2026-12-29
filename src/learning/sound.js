import { gradeTaps } from "./catalog.js";

export class LessonSound {
  constructor(audio) {
    this.audio = audio;
  }
  stop() {
    this.bus?.disconnect();
    this.bus = null;
    cancelAnimationFrame(this.frame);
    this.clock = null;
  }
  play(sequence, bpm = 0) {
    this.stop();
    this.audio.unlock();
    const ctx = this.audio.context;
    if (!ctx) return false;
    const bus = this.bus = ctx.createGain();
    bus.connect(ctx.destination);
    const time = ctx.currentTime + .09;
    const tone = (midi, offset, duration, click = false) => {
      const osc = ctx.createOscillator(), env = ctx.createGain();
      const at = time + offset;
      osc.type = click ? "sine" : "triangle";
      osc.frequency.value = 440 * 2 ** ((midi - 69) / 12);
      env.gain.setValueAtTime(.0001, at);
      env.gain.linearRampToValueAtTime(click ? .3 : .14, at + .008);
      env.gain.exponentialRampToValueAtTime(.0001, at + duration);
      osc.connect(env).connect(bus);
      osc.start(at);
      osc.stop(at + duration + .01);
    };
    if (bpm) {
      for (let i = 0; i < 8; i++) tone(i%4 ? 76 : 84, i * 60/bpm, .125, true);
      this.clock = { ctx, time, bpm, offsets: [null,null,null,null] };
    } else if (Array.isArray(sequence)) {
      sequence.forEach((group, i) => {
        for (const note of [group].flat()) tone(note, i * .65, Array.isArray(group) ? 1.7 : .92);
      });
    } else {
      for (let i = 0; i < 4; i++) tone(i ? 72 : 78, i * .65, .145, true);
      tone(72, (sequence.split + .5) * .65, .145, true);
    }
    return true;
  }
  tick(bpm, show, done) {
    if (!this.play(null, bpm)) return false;
    const clock = this.clock;
    let last = -2;
    const update = () => {
      if (this.clock !== clock) return;
      const beat = this.position();
      if (Math.floor(beat) !== last) show(last = Math.floor(beat), clock.offsets);
      if (beat < 7.5) this.frame = requestAnimationFrame(update);
      else {
        this.stop();
        done({ ...gradeTaps(clock.offsets), offsets: clock.offsets });
      }
    };
    update();
    return true;
  }
  position() {
    const {ctx, time, bpm} = this.clock;
    return (ctx.currentTime - time) * bpm / 60;
  }
  tap() {
    if (!this.clock) return;
    const now = this.position() - 4;
    const i = Math.round(now);
    if (i < 0 || i > 3 || this.clock.offsets[i] !== null) return;
    this.clock.offsets[i] = Math.round((now - i) * 60000 / this.clock.bpm);
    return i;
  }
}
