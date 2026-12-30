import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { INSTRUMENTS } from "../data/config.js";

// Build each instrument once as one vertex-coloured mesh, including the hardware.
export function instrument(id) {
  const wood = id === "acoustic", bass = id === "bass";
  const finish = INSTRUMENTS[id].color, cream = "#fff1c5", rosewood = "#432333";
  const parts = [];
  function part(shape, color, x, y, z, tilt=0) {
    const g = shape.index ? shape.toNonIndexed() : shape;
    g.deleteAttribute("uv");
    g.rotateZ(tilt).translate(x,y,z);
    const c = new T.Color(color), colors = new Float32Array(g.attributes.position.count*3);
    for(let i=0;i<colors.length;i+=3)c.toArray(colors,i);
    g.setAttribute("color",new T.BufferAttribute(colors,3));
    parts.push(g);
  }
  const box=(w,h,d,...args)=>part(new T.BoxGeometry(w,h,d),...args);
  const disc=(r,x,y,z,c)=>part(new T.CircleGeometry(r,24),c,x,y,z);
  const body = new T.Shape();
  body.moveTo(0,-.34);
  if(wood) {
    body.bezierCurveTo(.25,-.34,.33,-.14,.19,.015);
    body.bezierCurveTo(.09,.13,.37,.31,0,.325);
    body.bezierCurveTo(-.37,.31,-.09,.13,-.19,.015);
    body.bezierCurveTo(-.33,-.14,-.25,-.34,0,-.34);
  } else {
    body.bezierCurveTo(.33,-.33,.22,-.11,.17,.01);
    body.bezierCurveTo(.13,.11,.25,.27,.17,.265);
    body.bezierCurveTo(.12,.25,.15,.13,0,.15);
    body.bezierCurveTo(-.18,.19,-.08,bass?.48:.37,-.19,bass?.43:.34);
    body.bezierCurveTo(-.32,.26,-.11,.05,-.22,-.12);
    body.bezierCurveTo(-.29,-.27,-.14,-.34,0,-.34);
  }
  const slab=(s,depth)=>new T.ExtrudeGeometry(s,{depth,curveSegments:10,bevelSize:.008,bevelThickness:.008,bevelSegments:1});
  part(slab(body,wood?.14:.085),wood?"#9d4625":finish,0,0,wood?-.14:-.085);
  part(slab(body,.012),cream,0,0,.006);
  part(slab(body,.01).scale(.95,.96,1),finish,0,0,.024);
  const nut=bass?1.1:.94;
  box(.094,nut-.12,.07,rosewood,0,(nut+.12)/2,.028);
  for(let i=0;i<14;i++){
    const y=nut-(nut-.16)*(1-Math.pow(.945,i))/.54;
    box(.096,.007,.004,cream,0,y,.064);
    if([3,5,7,9,12].includes(i))disc(.009,0,y+.023,.068,cream);
  }
  box(.149,.23,.055,wood?"#a64a20":finish,0,nut+.115,.028,bass?-.13:0);
  for(let i=0;i<(bass?4:6);i++){
    const side=i%2?1:-1;
    box(.048,.033,.039,cream,.086*side,nut+.05+Math.floor(i/2)*.064,.025);
    box(.003, nut+.16,.004,"#fff9eb",(i-(bass?1.5:2.5))*(bass?.019:.013),(nut-.16)/2,.071);
  }
  box(.17,.044,.03,rosewood,0,-.158,.053);
  if(wood){
    disc(.092,0,.045,.045,rosewood);
    disc(.085,0,.045,.046,cream);
    disc(.071,0,.045,.047,"#281726");
  }else{
    const guard=new T.Shape();
    guard.moveTo(-.09,.16);guard.lineTo(.07,.14);
    guard.bezierCurveTo(.06,-.04,.19,-.07,.15,-.21);
    guard.bezierCurveTo(.04,-.23,-.08,.02,-.09,.16);
    part(slab(guard,.003),cream,0,0,.045);
    for(const y of [.082,-.055])box(.134,.04,.012,rosewood,0,y,.06);
    for(const y of [-.13,-.195])disc(.023,.111,y,.061,"#ad7135");
  }
  // Leather sling curves behind the upper bout and over the left shoulder.
  const path = new T.CatmullRomCurve3([
    new T.Vector3(-.12,-.24,-.06), new T.Vector3(-.33,.025,-.26),
    new T.Vector3(-.36,.36,-.37), new T.Vector3(-.32,.39,-.64),
    new T.Vector3(-.1,.28,-.42), new T.Vector3(0,.31,-.05)
  ]);
  part(new T.TubeGeometry(path,24,.034,7,false),"#663722",0,0,0);
  return new T.Mesh(mergeGeometries(parts), new T.MeshLambertMaterial({vertexColors:true}));
}

export class Backline {
  cache = new Map();
  root = new T.Group();
  set(id, back) {
    this.back = back;
    if(this.id===id)return;
    this.id=id;
    this.root.clear();
    if(!id)return;
    if(!this.cache.has(id))this.cache.set(id,instrument(id));
    this.root.add(this.cache.get(id));
  }
  pose(character,hero,lobby) {
    const {root} = character;
    root.rotation.y=lobby && this.back ? Math.PI : 0;
    if(!this.id)return;
    const mesh=this.root.children[0];
    const back = !lobby || this.back;
    this.root.rotation.y=back?0:Math.PI;
    this.root.scale.copy(root.scale);
    // Follow the animated upper spine, even during fast lane changes.
    if(character.anchor === undefined && character.status==="ready"){
      character.anchor=null;
      root.traverse(n=>{if(n.isBone && /spine(2)?$/i.test(n.name))character.anchor=n;});
    }
    if(character.anchor)character.anchor.getWorldPosition(this.root.position);
    else this.root.position.copy(root.position).y+=root.scale.x;
    mesh.rotation.z=-.86;
    const frog=hero==="melo", student=hero==="fanfan";
    mesh.scale.setScalar(frog ? .97 : .78);
    mesh.position.set(frog ? -.225 : -.16, frog ? -.14 : student ? .08 : -.27,
      frog ? .42 : hero==="mengmeng" ? .34 : .24);
  }
}
