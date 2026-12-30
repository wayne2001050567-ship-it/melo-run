// A single Web Audio loop shares the iOS gesture and audio session with lesson cues.
export function quietQuestion(q) {
  return !!(q?.audio || q?.bpm || (q?.id >= 6 && q.id <= 8));
}

export class Music {
  constructor(audio, settings) {
    this.audio = audio;
    this.settings = settings;
    this.level = .31;
    this.offset = 0;
    this.hidden = document.hidden;
    const gesture = () => {
      if (!this.settings.music || this.hidden) return;
      if (this.audio.context?.state !== 'running') this.audio.unlock();
      this.active = true;
      this.sync();
    };
    for (const event of ['pointerup','keydown','click'])
      window.addEventListener(event, gesture, {capture:true, passive:true});
    const visible = state => {
      this.hidden = !state || document.hidden;
      if (!this.hidden && this.active && this.settings.music) this.audio.unlock();
      this.sync();
    };
    document.addEventListener('visibilitychange', () => visible(!document.hidden));
    window.addEventListener('pagehide', () => visible(false));
    window.addEventListener('pageshow', () => visible(true));
    window.addEventListener('blur', () => visible(false));
    window.addEventListener('focus', () => visible(true));
  }
  setLevel(value) {
    this.level = value;
    this.sync();
  }
  toggle() {
    this.settings.music = !this.settings.music;
    if (this.settings.music) {
      this.audio.unlock();
      this.active = true;
      this.failed = false;
    }
    this.sync();
  }
  sync() {
    const ctx = this.audio.context;
    if (!ctx) return;
    const now = ctx.currentTime;
    if (!this.active || !this.settings.music || !this.level || this.hidden) {
      if (this.source) {
        this.offset = (this.offset + now - this.started) % this.source.loopEnd;
        this.source.stop();
        this.source.disconnect();
        this.source = null;
      }
      return;
    }
    if (!this.buffer) {
      if (this.loading || this.failed) return;
      this.loading = true;
      fetch('./audio/night-groove.mp3').then(r => {
        if (!r.ok) throw Error('Music unavailable');
        return r.arrayBuffer();
      }).then(data => ctx.decodeAudioData(data)).then(buffer => {
        this.buffer = buffer;
        this.loading = false;
        this.sync();
      }).catch(() => {
        this.failed = true;
        this.loading = false;
      });
      return;
    }
    if (!this.gain) {
      this.gain = ctx.createGain();
      this.gain.connect(ctx.destination);
    }
    if (!this.source) {
      const source = this.source = ctx.createBufferSource();
      source.buffer = this.buffer;
      source.loop = true;
      source.loopEnd = Math.min(48, this.buffer.duration);
      source.connect(this.gain);
      this.gain.gain.cancelScheduledValues(now);
      this.gain.gain.setValueAtTime(0,now);
      this.started = now;
      source.start(now,this.offset);
    }
    this.gain.gain.setTargetAtTime(this.level, now, .06);
  }
}
