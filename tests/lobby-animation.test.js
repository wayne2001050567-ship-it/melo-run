import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import { createLobbyIdle } from "../src/render/lobby-animation.js";
test("大廳待機為可循環骨骼動作，不移動角色根節點與腳部", () => {
  const root = new T.Group(),
    spine = new T.Bone(),
    head = new T.Bone();
  spine.name = "mixamorigSpine2";
  head.name = "mixamorigHead";
  root.add(spine);
  spine.add(head);
  const clip = createLobbyIdle(root, {
    bones: { spine: "mixamorig:Spine2", head: "mixamorig:Head" },
  });
  assert.equal(clip.duration, 4);
  assert.equal(clip.tracks.length, 2);
  clip.tracks.forEach((track) => {
    assert(track.name.endsWith(".quaternion"));
    assert.deepEqual(
      Array.from(track.values.slice(0, 4)),
      Array.from(track.values.slice(-4)),
    );
  });
  const mixer = new T.AnimationMixer(root),
    action = mixer.clipAction(clip);
  action.play();
  mixer.update(1);
  assert(Math.abs(head.quaternion.y) > 0.001);
  assert.deepEqual(root.position.toArray(), [0, 0, 0]);
  action.stop();
  assert.deepEqual(head.quaternion.toArray(), [0, 0, 0, 1]);
});
test("沒有指定骨架的大廳模型可以保留靜態姿勢", () => {
  assert.equal(createLobbyIdle(new T.Group()).tracks.length, 0);
});
