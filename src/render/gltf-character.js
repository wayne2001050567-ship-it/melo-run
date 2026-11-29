import * as T from "three";
import { loadAsset } from "./assets.js";

// The engine owns lane motion. This adapter owns model placement and animation only.
export function createGLTFCharacter(def, fallback) {
  const root = new T.Group();
  root.add(fallback.root);
  let mixer = null,
    action = null,
    lastTime = 0;
  const state = {
    root,
    status: "loading",
    error: null,
    metrics: null,
    ready: null,
    animate(time, running, dt = 0, speed = 1) {
      if (!mixer) {
        fallback.animate(time, running);
        return;
      }
      if (time < lastTime) action.reset().play();
      lastTime = time;
      if (running) mixer.update(Math.min(dt, 0.1) * speed);
      root.userData.animationTime = action.time;
    },
  };
  const started = performance.now();
  performance.mark("melo-character-load-start");
  state.ready = loadAsset(def.modelUrl)
    .then((asset) => {
      const model = asset.scene;
      const clip = T.AnimationClip.findByName(asset.animations, def.animation);
      if (!clip) throw Error(`Missing animation: ${def.animation}`);
      // Uniform scaling preserves the authored silhouette, including the rear profile.
      model.updateMatrixWorld(true);
      const box = new T.Box3().setFromObject(model);
      const height = box.max.y - box.min.y;
      if (!Number.isFinite(height) || height <= 0)
        throw Error("Invalid character bounds");
      const visual = new T.Group();
      const scale = def.height / height;
      model.position.x -= (box.min.x + box.max.x) / 2;
      model.position.z -= (box.min.z + box.max.z) / 2;
      model.position.y -= box.min.y;
      visual.add(model);
      visual.scale.setScalar(scale);
      visual.rotation.y = def.rotationY || 0;
      mixer = new T.AnimationMixer(model);
      action = mixer.clipAction(clip);
      action.play();
      mixer.update(0);
      const skinned = [];
      model.traverse((node) => {
        if (node.isSkinnedMesh) {
          node.frustumCulled = false;
          skinned.push(node);
        }
      });
      root.clear();
      root.add(visual);
      // Release only the temporary geometric fallback, never the loaded model textures.
      fallback.root.traverse((n) => {
        n.geometry?.dispose();
        if (Array.isArray(n.material)) n.material.forEach((m) => m.dispose());
        else n.material?.dispose();
      });
      state.status = "ready";
      root.userData.character = def.name;
      root.userData.characterStatus = "ready";
      state.metrics = {
        loadMs: performance.now() - started,
        animation: clip.name,
        duration: clip.duration,
        clips: asset.animations.map((a) => a.name),
        joints: skinned[0]?.skeleton.bones.length,
        triangles: skinned.reduce(
          (n, m) =>
            n +
            (m.geometry.index?.count || m.geometry.attributes.position.count) /
              3,
          0,
        ),
      };
      performance.mark("melo-character-ready", { detail: state.metrics });
      performance.measure(
        "melo-character-load",
        "melo-character-load-start",
        "melo-character-ready",
      );
      return state.metrics;
    })
    .catch((error) => {
      state.status = "fallback";
      state.error = error;
      root.userData.characterStatus = "fallback";
      console.warn("奶蛙模型載入失敗，使用幾何角色", error);
      return null;
    });
  return state;
}
