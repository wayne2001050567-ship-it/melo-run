import {arrangement, Percussion} from "./pace.js";
export function quietQuestion(q) {
  return !!(q?.audio || q?.bpm || (q?.id >= 6 && q.id <= 8));
}

// The MP3 travels inside the game bundle so private previews never need
// another authenticated request or a media range request to play it.
export class Music {
  constructor(audio, settings, track, update, percussion, solo) {
    this.pace = arrangement(1);
    this.band = new Percussion(percussion);
    this.lead = new Percussion(solo,16);
    Object.assign(this, {audio, settings, track, update, level:.31, offset:0, hidden:document.hidden});
    this.mediaMode = settings.musicPlayer === "media";
    const gesture = e => {
      if (document.hidden || e.target.closest?.('#music-switch,#music,#alternate-audio')) return;
      this.hidden = false;
      if (this.settings.sound || this.settings.music) this.audio.unlock();
      if (this.settings.music && (!this.active || this.blocked || !this.playing)) this.start();
    };
    for (const event of ['touchend','pointerup','keydown','click'])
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
  get wanted() {
    return this.active && this.settings.music && !!this.level && !this.hidden;
  }
  get playing() {
    return this.wanted && (this.mediaMode ? !!this.media && !this.media.paused && this.media.readyState>=2 :
      !!this.source && this.audio.context?.state === 'running');
  }
  position() {
    if(this.mediaMode && this.media) return this.media.currentTime;
    if(!this.source) return this.offset;
    return (this.offset + (this.source.context.currentTime-this.started)*this.pace.rate) % this.source.loopEnd;
  }
  setSpeed(speed, fever=false) {
    const pace=arrangement(speed);
    if(this.source && pace.rate!==this.pace.rate) {
      this.offset=this.position();
      this.started=this.source.context.currentTime;
      this.source.playbackRate.setValueAtTime(pace.rate,this.started);
    }
    if(this.mediaMode && this.media && this.media.playbackRate!==pace.rate)
      this.media.playbackRate=pace.rate;
    this.pace=pace;
    if(speed===1 && !pace.shaker)this.band.stop();
    if(this.playing && (pace.shaker || this.band.source))
      this.band.follow(this.audio.context,this.position(),pace,this.level*1.5,this.mediaMode);
    if (fever && this.playing) {
      this.lead.follow(this.audio.context, this.position(), {...pace,shaker:.52,drums:.52}, this.level*1.5, this.mediaMode);
    } else this.lead?.stop();
    return pace.bpm;
  }
  setLevel(value) {
    this.level = value;
    this.sync();
  }
  start() {
    this.settings.music = true;
    this.hidden = document.hidden;
    this.active = true;
    this.blocked = false;
    this.audio.unlock();
    this.sync();
  }
  toggle() {
    if (!this.settings.music) return this.start();
    this.settings.music = false;
    this.sync();
  }
  stop() {
    this.band.stop();
    this.lead?.stop();
    clearTimeout(this.check);
    if (this.source) {
      this.offset = this.position();
      this.source.stop();
      this.source.disconnect();
      this.source = null;
    }
    if (this.media && !this.media.paused) {
      this.offset = this.media.currentTime;
      this.media.pause();
    }
    this.update();
  }
  alternate() {
    this.stop();
    this.mediaMode = !this.mediaMode;
    this.start();
  }
  playMedia() {
    if (!this.media) {
      this.media = new Audio(this.track);
      this.media.loop = true;
      this.media.preservesPitch = false;
      this.media.webkitPreservesPitch = false;
      this.media.setAttribute('playsinline', '');
      for (const event of ['playing','pause','error']) this.media.addEventListener(event,this.update);
    }
    try {
      this.media.playbackRate = this.pace.rate;
      this.media.volume = Math.min(1, this.level * 1.5);
      if (this.media.paused && !this.blocked) {
        if (this.media.readyState) this.media.currentTime = this.offset;
        this.media.play().catch(() => {
          if (this.mediaMode && this.wanted && this.media.paused) {
            this.blocked = true;
            this.update();
          }
        });
      }
    } catch { this.blocked = true; }
    this.update();
  }
  async decode(ctx) {
    this.loading = true;
    try {
      const data = this.track.startsWith('data:')
        ? Uint8Array.from(atob(this.track.split(',')[1]), c=>c.charCodeAt(0)).buffer
        : await (await fetch(this.track)).arrayBuffer();
      this.buffer = await ctx.decodeAudioData(data);
    } catch {
      this.mediaMode = true;
    } finally {
      this.loading = false;
      this.sync();
    }
  }
  sync() {
    if (!this.wanted) return this.stop();
    const ctx = this.audio.context;
    if (!ctx) this.mediaMode = true;
    this.band.prepare(ctx);
    this.lead.prepare(ctx);
    if (this.mediaMode) return this.playMedia();
    if (ctx !== this.ctx) {
      this.stop();
      this.ctx = ctx;
      this.gain = ctx.createGain();
      this.gain.connect(ctx.destination);
      ctx.addEventListener('statechange', this.update);
    }
    if (!this.buffer) {
      if (!this.loading) this.decode(ctx);
    } else {
      const now = ctx.currentTime;
      if (!this.source) {
        const source = this.source = ctx.createBufferSource();
        source.buffer = this.buffer;
        source.loop = true;
        source.playbackRate.value = this.pace.rate;
        source.loopEnd = Math.min(48, this.buffer.duration);
        source.connect(this.gain);
        this.gain.gain.cancelScheduledValues(now);
        this.gain.gain.setValueAtTime(0,now);
        this.started = now;
        source.start(now,this.offset % source.loopEnd);
      }
      this.gain.gain.setTargetAtTime(this.level * 1.5, now, .06);
    }
    clearTimeout(this.check);
    if (!this.playing) this.check = setTimeout(()=>{
      if (this.wanted && !this.playing && !this.mediaMode) this.alternate();
    },2500);
    this.update();
  }
}
