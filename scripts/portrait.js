import {chromium} from 'playwright';
import {build} from 'esbuild';
import {readFile} from 'node:fs/promises';
import sharp from 'sharp';
const lib=await build({stdin:{contents:`import * as T from 'three';
 import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
 import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
 Object.assign(window,{T,loader:new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)});`, resolveDir:process.cwd()},bundle:true,write:false});
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--enable-webgl','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try {
 const page=await browser.newPage();
 await page.addScriptTag({content:lib.outputFiles[0].text});
 for(const name of process.argv.slice(2)){
 const data=(await readFile('public/models/'+name+'.glb')).toString('base64');
 const frames=await page.evaluate(async ({name,data})=>{
   const asset=await loader.parseAsync(Uint8Array.from(atob(data),x=>x.charCodeAt(0)).buffer,'');
   const scene=new T.Scene(),model=asset.scene;
   const render=new T.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true});
   render.setSize(480,600);
   const key=new T.DirectionalLight(0xfff4df,1.9);
   key.position.set(4,6,5);
   const rim=new T.DirectionalLight(0xffdfaa,2.5);
   rim.position.set(-2,3,-3);
   scene.add(model,key,rim,new T.HemisphereLight(0xfffaff,0xffdcce,1.72));
   const mixer=new T.AnimationMixer(model);
   const action=mixer.clipAction(asset.animations.find(a=>/Idle|Walking/.test(a.name)));
   action.play();mixer.update(0); model.updateMatrixWorld(true);
   const box=new T.Box3().setFromObject(model,true), h=box.max.y-box.min.y;
   const center=box.getCenter(new T.Vector3());
   function snap(k,angle,top){
     const r=h*k*.5, cam=new T.OrthographicCamera(-r*.8,r*.8,r,-r,.001,h*10);
     const target=new T.Vector3(center.x,box.max.y+h*top-r,center.z);
     cam.position.copy(target).add(new T.Vector3(Math.sin(angle)*h*2,h*.025,Math.cos(angle)*h*2));
     cam.lookAt(target);render.render(scene,cam);
     return render.domElement.toDataURL().split(',')[1];
   }
   const portraits=[snap(name==='fanfan'?.363:.44,-.22,.032)];
   if(name==='fanfan'){
     action.stop();mixer.clipAction(asset.animations.find(a=>a.name==='Running')).play();
     for(const angle of [.18,1.57,3.13])for(const t of [0,.175,.35,.525]){
       mixer.setTime(t);portraits.push(snap(1.14,angle,.07));
     }
   }
   render.dispose();return portraits;
 },{name,data});
 await sharp(Buffer.from(frames[0],'base64')).resize(240,300).webp({quality:90}).toFile('public/models/'+name+'.webp');
 if(frames.length>1)await sharp({create:{width:800,height:750,channels:3,background:'#807070'}})
 .composite(await Promise.all(frames.slice(1).map(async (f,i)=>({input:await sharp(Buffer.from(f,'base64')).resize(200,250).png().toBuffer(),left:i%4*200,top:Math.floor(i/4)*250})))).jpeg({quality:90}).toFile('reports/fanfan.jpg');
 }
}finally{await browser.close()}
