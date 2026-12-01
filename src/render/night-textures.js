import * as T from "three";
function texture(size, paint) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  paint(canvas.getContext("2d"), size);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  return map;
}
export function concreteTexture() {
  const map = texture(512, (ctx, s) => {
    ctx.fillStyle = "#878076";
    ctx.fillRect(0, 0, s, s);
    let seed = 45;
    const rng = () => (seed = (1664525 * seed + 1013904223) >>> 0) / 4294967296;
    for (let i = 0; i < 22000; i++) {
      ctx.fillStyle = rng() > 0.5 ? "#ffffff0d" : "#151c2114";
      const r = 1 + rng() * 2;
      ctx.fillRect(rng() * s, rng() * s, r, r);
    }
    ctx.strokeStyle = "#343b3e33";
    ctx.lineWidth = 1;
    for (const [x, y] of [
      [30, 80],
      [220, 340],
      [460, 120],
    ]) {
      ctx.beginPath();
      ctx.moveTo(x, y);
      for (let k = 0; k < 6; k++)
        ctx.lineTo(x + k * 8 + Math.sin(k) * 8, y + k * 15);
      ctx.stroke();
    }
  });
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.repeat.set(2, 3);
  return map;
}
export function brickTexture() {
  const map = texture(256, (ctx, s) => {
    ctx.fillStyle = "#776657";
    ctx.fillRect(0, 0, s, s);
    for (let y = 0; y < 8; y++)
      for (let x = -1; x < 5; x++) {
        const xx = x * 64 + (y % 2) * 32;
        ctx.fillStyle = ["#a2654c", "#925742", "#a76b51", "#985c46"][
          (y * 7 + x + 8) % 4
        ];
        ctx.fillRect(xx + 2, y * 32 + 2, 60, 28);
        ctx.fillStyle = "#dba37a22";
        ctx.fillRect(xx + 4, y * 32 + 4, 54, 2);
      }
  });
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.repeat.set(2, 2);
  return map;
}
export function glowTexture() {
  return texture(64, (ctx, s) => {
    const g = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    g.addColorStop(0, "rgba(255,224,162,.8)");
    g.addColorStop(0.25, "rgba(255,218,141,.35)");
    g.addColorStop(1, "rgba(255,218,141,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);
  });
}
export function signTexture(text) {
  return texture(256, (ctx, s) => {
    ctx.fillStyle = "#bb9466";
    ctx.fillRect(0, 0, s, s);
    ctx.fillStyle = "#342f2a";
    ctx.textAlign = "center";
    ctx.font = "bold 34px sans-serif";
    ctx.fillText(text, s / 2, 138);
    ctx.font = "14px sans-serif";
    ctx.fillText("巷 弄 日 常", s / 2, 174);
  });
}

export function studioSignTexture(){
 const canvas=document.createElement('canvas');canvas.width=256;canvas.height=512;const ctx=canvas.getContext('2d');
 ctx.fillStyle='#50382C';ctx.fillRect(0,0,256,512);ctx.strokeStyle='#D5A34D';ctx.lineWidth=5;ctx.strokeRect(10,10,236,492);
 ctx.fillStyle='#D5A34D';ctx.textAlign='center';ctx.font='bold 37px sans-serif';ctx.fillText('MELO',128,74);
 ctx.fillStyle='#F2E3C8';ctx.font='bold 112px sans-serif';ctx.fillText('迷',128,225);ctx.fillText('錄',128,355);ctx.font='26px sans-serif';ctx.fillText('音樂工作室',128,450);
 const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;return map;
}
