// A bounded musical tempo keeps the last gates and slow-motion pickups playable.
const ramp = (v, lo, hi) => Math.max(0, Math.min(1, (v-lo)/(hi-lo)));
export function arrangement(speed) {
  const v = Number.isFinite(speed) ? speed : 1;
  const bpm = v < 1 ? Math.max(100,120+50*(v-1)) :
    Math.min(170,120+61*(1-Math.exp(-.9*(v-1))));
  return {bpm:Math.round(bpm), rate:bpm/120,
    shaker:.44*ramp(v,1.015,1.1)+.32*ramp(v,1.1,1.6),
    drums:.4*ramp(v,1.12,1.3)+.31*ramp(v,1.3,2)};
}

// Each channel holds a separate 4-bar part, aligned to the downbeat of the
// original 24-bar track. Both follow the main playhead across pause and seek.
export class Percussion {
  constructor(track, length=8) {
    this.length=length;
    this.track=track;
  }
  prepare(ctx) {
    if (!ctx || !this.track || this.loading || this.buffer) return;
    this.loading=true;
    const bytes=this.track.startsWith('data:')
      ? Promise.resolve(Uint8Array.from(atob(this.track.split(',')[1]), c=>c.charCodeAt(0)).buffer)
      : fetch(this.track).then(r=>r.arrayBuffer());
    bytes.then(data=>ctx.decodeAudioData(data)).then(buffer=>{
      if(buffer.numberOfChannels===2) this.buffer=buffer;
    }).catch(()=>{this.loading=false;});
  }
  stop() {
    if (!this.source) return;
    this.source.stop();
    this.source.disconnect();
    for(const g of this.gains)g.disconnect();
    this.source=null;
  }
  follow(ctx, position, pace, volume, media) {
    if (!ctx || !this.buffer || !volume) return this.stop();
    const now=ctx.currentTime;
    const length=Math.min(this.length,this.buffer.duration);
    const phase=position%length;
    if(this.source && media) {
      const drift=Math.abs((this.phase+(now-this.time)*this.rate)%length-phase);
      if(Math.min(drift,length-drift)>.06) this.stop();
    }
    if(!this.source){
      if(!pace.shaker && !pace.drums)return;
      const s=this.source=ctx.createBufferSource();
      s.buffer=this.buffer;
      s.loop=true;
      s.loopEnd=length;
      const split=ctx.createChannelSplitter(2);
      s.connect(split);
      this.gains=[0,1].map(i=>{
        const g=ctx.createGain();
        g.gain.value=0;
        split.connect(g,i);
        g.connect(ctx.destination);
        return g;
      });
      s.playbackRate.value=pace.rate;
      s.start(now,phase);
      this.rate=pace.rate;
      this.phase=phase;
      this.time=now;
      this.levels=[];
    }
    if(this.rate!==pace.rate){
      this.phase=(this.phase+(now-this.time)*this.rate)%length;
      this.time=now;
      this.rate=pace.rate;
      this.source.playbackRate.setValueAtTime(pace.rate,now);
    }
    [pace.shaker,pace.drums].forEach((n,i)=>{
      const target=volume*n;
      if(this.levels[i]!==target)this.gains[i].gain.setTargetAtTime(target,now,.09);
      this.levels[i]=target;
    });
  }
}
