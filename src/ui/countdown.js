// Presentation countdown only. The running engine starts after this reaches zero.
export class StartCountdown {
 constructor(seconds=3){this.duration=seconds;this.elapsed=0;this.paused=false;}
 get value(){return Math.max(0,Math.ceil(this.duration-this.elapsed-1e-8));}
 get done(){return this.elapsed>=this.duration-1e-8;}
 update(dt){const before=this.value;if(!this.paused&&Number.isFinite(dt)&&dt>0)this.elapsed=Math.min(this.duration,this.elapsed+Math.min(dt,.25));return before!==this.value;}
 pause(){this.paused=true;}
 resume(){this.paused=false;}
}
