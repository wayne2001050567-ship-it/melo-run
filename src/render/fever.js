import * as T from "three";

export class FeverTrail extends T.Group {
  constructor(){
    super();
    this.visible=false;
    this.reduced=matchMedia("(prefers-reduced-motion: reduce)");
    const canvas=document.createElement("canvas");
    canvas.width=canvas.height=96;
    const ctx=canvas.getContext("2d");
    ctx.shadowBlur=12;
    ctx.shadowColor="#ff9700";
    ctx.fillStyle="#fff59d";
    ctx.font="bold 72px serif";
    ctx.textAlign="center";
    ctx.fillText("♫",48,72);
    const map=new T.CanvasTexture(canvas);
    this.notes=Array.from({length:10},()=>{
      const sprite=new T.Sprite(new T.SpriteMaterial({map,depthWrite:false}));
      this.add(sprite);
      return sprite;
    });
    this.halo=new T.Mesh(new T.RingGeometry(.89,1,48),
      new T.MeshBasicMaterial({color:0xffcd55,transparent:true,opacity:.8,depthWrite:false}));
    this.halo.rotation.x=-Math.PI/2;
    this.halo.position.y=.06;
    this.add(this.halo);
  }
  update(game,hero,sun,base){
    this.visible=game.state==="running" && game.fever>0;
    sun.intensity=base;
    if(!this.visible)return;
    this.position.x=hero.position.x;
    const t=this.reduced.matches ? 0 : game.distance/12;
    const pulse=.5+.5*Math.cos(t*2*Math.PI);
    this.halo.scale.setScalar(.85+pulse*.33);
    sun.intensity+=.35+pulse*.45;
    this.notes.forEach((n,i)=>{
      const p=(t*1.2+i*.3)%1;
      n.position.set((i%2?1:-1)*(.55+p*.95),.24+1.05*p,p*3.6+.22);
      n.scale.setScalar(.4+.23*Math.sin(i*7));
      n.material.opacity=Math.sin(Math.PI*p);
      n.material.rotation=Math.sin(t*4+i)*.42;
    });
  }
}
