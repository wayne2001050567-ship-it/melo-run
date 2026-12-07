import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {fitLobbyCamera} from '../src/render/lobby-camera.js';
import {createPoseIdle} from '../src/render/lobby-animation.js';
for(const [w,h] of [[342,350],[280,220],[468,450]]){
 test(`鏡頭依模型寬高取景，不裁切邊界 ${w}×${h}`,()=>{
  for(const bounds of [new T.Box3(new T.Vector3(-1,-.1,-.9),new T.Vector3(1,1.9,.9)),new T.Box3(new T.Vector3(-.92,-.1,-.92),new T.Vector3(.92,2.7,.92))]){
   const camera=new T.PerspectiveCamera(38,w/h,.1,30),points=fitLobbyCamera(camera,bounds,w/h);
   assert(points.every(([x,y,z])=>Math.abs(x)<=.88&&Math.abs(y)<=.88&&z>-1&&z<1));
   const center=bounds.getCenter(new T.Vector3()).project(camera);assert(Math.abs(center.x)<1e-6&&Math.abs(center.y)<1e-6);
  }
 });
}
test('缺少Idle時只取自然姿勢，腳步固定，呼吸循環且不修改原始動畫',()=>{
 const source=new T.AnimationClip('Walking',1,[new T.VectorKeyframeTrack('Hips.position',[0,1],[0,1,0,3,2,4]),new T.QuaternionKeyframeTrack('mixamorigSpine2.quaternion',[0,1],[0,0,0,1,0,0,0,1])]);
 const idle=createPoseIdle(source),track=idle.tracks[0];
 assert.equal(idle.name,'LobbyIdle');assert.equal(idle.duration,4);
 assert.deepEqual(Array.from(track.values),Array(5).fill([0,1,0]).flat());
 assert.deepEqual(Array.from(source.tracks[0].values),[0,1,0,3,2,4]);
 const q=idle.tracks[1].values;assert.deepEqual(Array.from(q.slice(0,4)),Array.from(q.slice(-4)));assert.notEqual(q[4],q[0]);
});
