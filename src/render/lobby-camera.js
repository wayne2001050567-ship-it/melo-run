import * as T from 'three';
export function boundsCorners(bounds){
 return [bounds.min.x,bounds.max.x].flatMap(x=>[bounds.min.y,bounds.max.y].flatMap(y=>[bounds.min.z,bounds.max.z].map(z=>new T.Vector3(x,y,z))));
}
// Fit both width and height, including depth and a modest view from above.
export function fitLobbyCamera(camera,bounds,aspect){
 camera.aspect=aspect;camera.updateProjectionMatrix();
 const center=bounds.getCenter(new T.Vector3()),size=bounds.getSize(new T.Vector3());
 const tangent=Math.tan(T.MathUtils.degToRad(camera.fov)/2),corners=boundsCorners(bounds);
 let distance=Math.max(size.y/(2*tangent),size.x/(2*tangent*aspect)) + size.z/2;
 for(let i=0;i<30;i++){
  camera.position.set(center.x,center.y+distance*.13,center.z+distance);
  camera.lookAt(center);camera.updateMatrixWorld(true);
  const max=Math.max(...corners.map(v=>{const p=v.clone().project(camera);return Math.max(Math.abs(p.x),Math.abs(p.y));}));
  if(max<=.88)break;
  distance*=1.05;
 }
 return corners.map(v=>v.project(camera).toArray());
}
