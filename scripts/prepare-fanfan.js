// The original standing Meshy mesh has a welded shirt, separate hands and UV splits.
// Compute weights in height units so the exported bind pose retains its proportions.
import {NodeIO} from '@gltf-transform/core';
import {ALL_EXTENSIONS, EXTMeshoptCompression} from '@gltf-transform/extensions';
import {textureCompress, prune} from '@gltf-transform/functions';
import {MeshoptEncoder} from 'meshoptimizer';
import {Euler, Quaternion} from 'three';
import sharp from 'sharp';
import {writeFile} from 'node:fs/promises';

await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.encoder':MeshoptEncoder});
const doc = await io.read(process.argv[2]);
const root = doc.getRoot(), scene = root.listScenes()[0];
const mesh = root.listNodes().find(n => n.getMesh());
const prim = mesh.getMesh().listPrimitives()[0], positions = prim.getAttribute('POSITION');
const height = positions.getMax([])[1]-positions.getMin([])[1], base = positions.getMin([])[1];
const buf = root.listBuffers()[0];
const array = (type, data) => doc.createAccessor().setType(type).setArray(data).setBuffer(buf);
const skin = doc.createSkin('Fanfan');
const bones = [], inverse = [];
function joint(name, parent, x,y,z) {
  const node = doc.createNode(name), world = [x*height,base+y*height,z*height];
  const local = world.map((v,i)=>v-(parent?.world[i]||0));
  node.setTranslation(local);
  (parent?.node||scene).addChild(node);
  const bone = {node,world,local,id:bones.length};
  bones.push(bone);
  skin.addJoint(node);
  inverse.push(1,0,0,0,0,1,0,0,0,0,1,0,...world.map(v=>-v),1);
  return bone;
}
const hips = joint('Hips',null,0,.448,0);
const spine = joint('Spine',hips,0,.53,0);
const head = joint('Head',spine,0,.816,0);
const sides = [-1,1].map(s=>{
  const n = s===1?'Left':'Right';
  const arm = joint(n+'Arm',spine,s*.102,.772,0);
  const elbow = joint(n+'Forearm',arm,s*.123,.617,-.012);
  const thigh = joint(n+'Thigh',hips,s*.053,.435,0);
  const shin = joint(n+'Shin',thigh,s*.058,.242,.005);
  const foot = joint(n+'Foot',shin,s*.066,.056,-.015);
  return {s,arm,elbow,thigh,shin,foot};
});
skin.setSkeleton(hips.node).setInverseBindMatrices(array('MAT4',new Float32Array(inverse)));
mesh.setSkin(skin).setName('Fanfan');
const smooth = (a,b,y)=>{const t=Math.max(0,Math.min(1,(y-a)/(b-a)));return t*t*(3-2*t);};
// Follow topology below the sleeve seam. A spatial cut alone can drag the shirt
// hem along with a wrist when the character bends an elbow.
const parent = [], weld = new Map(), coords = [];
function find(i) {
  while(parent[i]!==i){parent[i]=parent[parent[i]]; i=parent[i];}
  return i;
}
for(let i=0;i<positions.getCount();i++) {
  const v=positions.getElement(i,[]), key=v.map(n=>n.toFixed(5)).join(',');
  if(!weld.has(key))weld.set(key,i);
  parent.push(weld.get(key));
  coords.push([Math.abs(v[0])/height,(v[1]-base)/height]);
}
const indices=prim.getIndices().getArray();
for (let i=0;i<indices.length;i+=3) {
  const [a,b,c]=indices.subarray(i,i+3);
  if([a,b,c].every(j=>coords[j][1]<.65)) {
    parent[find(a)]=find(b); parent[find(b)]=find(c);
  }
}
const arms=new Set();
coords.forEach(([x,y],i)=>{if(x>.115 && y>.48 && y<.55)arms.add(find(i));});
if(arms.size!==2)throw Error('Unexpected hand topology');
const js = [], ws = [];
for(let i=0;i<positions.getCount();i++){
  const [a,b] = positions.getElement(i,[]);
  const x=Math.abs(a)/height,y=(b-base)/height;
  const {arm,elbow,thigh,shin,foot}=sides[+(a>0)];
  const weights=[];
  const add=(j,w)=>{if(w>0)weights.push([j.id,w]);};
  const sleeve=(y<.65?+arms.has(find(i)):smooth(.071,.112,x))*(1-smooth(.746,.81,y));
  if(y>.443 && y<.81 && sleeve>0){
    const u=smooth(.567,.657,y);
    add(elbow,sleeve*(1-u));add(arm,sleeve*u);add(spine,1-sleeve);
  }else if(y<.49){
    const leg=(1-smooth(.393,.49,y))*(1-smooth(.365,.416,y)*(1-smooth(.003,.052,x)));
    const upper=smooth(.192,.291,y), ankle=1-smooth(.04,.093,y);
    add(foot,leg*ankle);add(shin,leg*(1-upper-ankle));add(thigh,leg*upper);add(hips,1-leg);
  }else{
    const h=smooth(.793,.85,y),pelvis=1-smooth(.493,.611,y);
    add(head,h);add(spine,1-pelvis-h);add(hips,pelvis);
  }
  while(weights.length<4)weights.push([0,0]);
  for(const [id,w] of weights){js.push(id);ws.push(w);}
}
prim.setAttribute('JOINTS_0',array('VEC4',new Uint16Array(js)));
prim.setAttribute('WEIGHTS_0',array('VEC4',new Float32Array(ws)));
function animate(name, duration, count, run) {
  const animation = doc.createAnimation(name);
  const times=Array.from({length:count+1},(_,i)=>duration*i/count);
  const input=array('SCALAR',new Float32Array(times));
  function track(bone,fn,translation=false){
    const values=times.flatMap((_,i)=>{
      const v=fn(2*Math.PI*i/count);
      if(translation)return v.map((n,k)=>bone.local[k]+n*height);
      return new Quaternion().setFromEuler(new Euler(...v.map(n=>n*Math.PI/180),'YXZ')).toArray();
    });
    const sampler=doc.createAnimationSampler().setInput(input).setOutput(array(translation?'VEC3':'VEC4',new Float32Array(values)));
    animation.addSampler(sampler).addChannel(doc.createAnimationChannel().setTargetNode(bone.node)
      .setTargetPath(translation?'translation':'rotation').setSampler(sampler));
  }
  const {sin,cos}=Math;
  track(hips,t=>[0, run?-.008+.019*cos(2*t):.0025*(1-cos(t)),0],true);
  track(hips,t=>run?[0,5*cos(t),2*sin(t)]:[0,1*sin(t),.7*sin(t)]);
  track(spine,t=>run?[10+1.4*sin(2*t),-12*cos(t),-2*sin(t)]:[1.3*sin(t),-2*sin(t),0]);
  track(head,t=>run?[-8-1.8*sin(2*t),5*cos(t),0]:[1.8*sin(t+.3),4*sin(t),-1.2*cos(t)]);
  for(const {s,arm,elbow,thigh,shin,foot} of sides){
    track(arm,t=>run?[18+31*s*cos(t),-s*8,s*5]:[1.4*sin(t),0,s*(2+sin(t))]);
    track(elbow,t=>run?[-67+9*s*sin(t),0,0]:[-4+sin(t),0,0]);
    if(!run)continue;
    const hip=t=>-14-33*s*cos(t);
    const knee=t=>18+68*((1-s*sin(t))*.5)**2;
    track(thigh,t=>[hip(t),0,0]);
    track(shin,t=>[knee(t),0,0]);
    track(foot,t=>[12-hip(t)*.55-knee(t)*.63,0,0]);
  }
}
animate('Running',.7,32,true);
animate('LobbyIdle',3.6,48,false);
await doc.transform(prune(),textureCompress({encoder:sharp,targetFormat:'webp',resize:[1536,1536],quality:90}));
doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({method:EXTMeshoptCompression.EncoderMethod.QUANTIZE});
const bytes=await io.writeBinary(doc);
await writeFile('public/models/fanfan.glb',bytes);
console.log(bytes.length);
