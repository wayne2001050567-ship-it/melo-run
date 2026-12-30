export class AudioFeedback {
  constructor() {
    this.context = null;
    this.enabled = true;
  }
  unlock() {
    try {
      if (navigator.audioSession && navigator.audioSession.type !== "playback")
        navigator.audioSession.type = "playback";
    } catch { /* The optional session API may be unavailable in embedded views. */ }
    try {
      if (!this.context || this.context.state === "closed") {
        this.context = new (window.AudioContext || window.webkitAudioContext)();
        // Submit a frame during the gesture, before decoding the soundtrack.
        const pulse = this.context.createBufferSource();
        pulse.buffer = this.context.createBuffer(1, 1, this.context.sampleRate);
        pulse.connect(this.context.destination);
        pulse.start();
      }
      if (this.context.state !== "running") this.context.resume().catch(() => {});
    } catch { /* Music has its own media element fallback. */ }
  }
  stopResult() {
    this.resultBus?.disconnect();
    this.resultBus = null;
  }
  result(kind) {
    this.stopResult();
    if (!this.enabled) return;
    this.unlock();
    const ctx=this.context;
    if (!ctx) return;
    const bus=this.resultBus=ctx.createGain();
    bus.connect(ctx.destination);
    const start=ctx.currentTime+.06;
    // Rounded low landing, or bright layered bell strikes with a short shimmer.
    const retry=kind==="retry";
    const hits=retry ? [[0,490,.15,.27],[.14,330,.12,.36]] :
      [[0,660,.11,.3],[.13,880,.12,.34],[.27,1320,.13,.46]];
    if(kind==="perfect" || kind==="best")hits.push([.44,1760,.11,.53],[.51,2640,.045,.31]);
    for(const [delay,pitch,peak,duration] of hits) {
      for(const partial of [1,2.01]){
        const at=start+delay,osc=ctx.createOscillator(),gain=ctx.createGain();
        osc.frequency.setValueAtTime(pitch*partial,at);
        if(retry)osc.frequency.exponentialRampToValueAtTime(.68*pitch*partial,at+duration);
        gain.gain.setValueAtTime(0,at);
        gain.gain.linearRampToValueAtTime(partial===1?peak:peak*.17,at+.008);
        gain.gain.exponentialRampToValueAtTime(.0001,at+duration);
        osc.connect(gain).connect(bus);
        osc.start(at);osc.stop(at+duration);
      }
    }
  }
  play(kind) {
    if (!this.enabled) return;
    this.unlock();
    const ctx = this.context;
    if (!ctx) return;
    if (kind === "correct") {
      // Two rounded glass pops. Keep the tail short for the next listening cue.
      const t = ctx.currentTime + .005;
      for (const [delay, pitch, peak, duration] of [
        [0, 740, .14, .16], [.085, 1110, .16, .26],
        [.085, 2220, .026, .105],
      ]) {
        const start = t + delay;
        const pop = ctx.createOscillator(), env = ctx.createGain();
        pop.frequency.setValueAtTime(pitch * .94, start);
        pop.frequency.exponentialRampToValueAtTime(pitch, start + .014);
        env.gain.setValueAtTime(0, start);
        env.gain.linearRampToValueAtTime(peak, start + .006);
        env.gain.exponentialRampToValueAtTime(.0001, start + duration);
        pop.connect(env).connect(ctx.destination);
        pop.start(start);
        pop.stop(start + duration);
      }
      return;
    }
    const o = ctx.createOscillator(), gain = ctx.createGain();
    o.connect(gain).connect(ctx.destination);
    const now = ctx.currentTime;
    o.frequency.setValueAtTime(kind === "over" ? 180 : 880, now);
    o.frequency.exponentialRampToValueAtTime(kind === "over" ? 100 : 990, now + .12);
    gain.gain.setValueAtTime(.075, now);
    gain.gain.exponentialRampToValueAtTime(.001, now + .2);
    o.start();
    o.stop(now + .21);
  }
}
