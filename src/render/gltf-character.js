import * as T from "three";
import { loadAsset } from "./assets.js";
import { createLobbyIdle, createPoseIdle } from "./lobby-animation.js";

// The engine owns lane motion. This adapter owns model placement and animation only.
export function createGLTFCharacter(def, fallback) {
  const root = new T.Group();
  root.add(fallback.root);
  let mixer = null,
    action = null,
    lastTime = 0,
    idleAction = null,
    visual = null,
    disposed = false;
  let presentation = "run";
  const applyPresentation = () => {
    if (!mixer) return;
    mixer.stopAllAction();
    const active = presentation === "lobby" ? idleAction : action;
    active.reset().play();
    mixer.update(0);
    visual.rotation.y =
      presentation === "lobby"
        ? (def.lobby?.rotationY ?? (def.rotationY || 0) + Math.PI)
        : def.rotationY || 0;
    root.userData.visualRotation = visual.rotation.y;
  };
  const state = {
    root,
    status: "loading",
    error: null,
    metrics: null,
    ready: null,
    activeAnimation: def.animation,
    setPresentation(mode) {
      if (mode === presentation) return;
      presentation = mode;
      state.activeAnimation = mode === "lobby" ? state.lobbyAnimation || "LobbyIdle" : def.animation;
      applyPresentation();
    },
    dispose() {
      disposed = true;
      mixer?.stopAllAction();
      if (mixer && visual) mixer.uncacheRoot(visual.children[0]);
      disposeTree(root);
      root.clear();
    },
    animate(time, running, dt = 0, speed = 1) {
      if (!mixer) {
        fallback.animate(time, running);
        return;
      }
      if (presentation === "lobby") {
        if (
          !globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches
        )
          mixer.update(Math.min(dt, 0.1));
        root.userData.animationTime = idleAction.time;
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
      if (disposed) {
        disposeTree(model);
        return null;
      }
      const clip = inPlace(T.AnimationClip.findByName(asset.animations, def.animation), def.inPlaceAnimation);
      if (!clip) throw Error(`Missing animation: ${def.animation}`);
      // Uniform scaling preserves the authored silhouette, including the rear profile.
      model.updateMatrixWorld(true);
      const box = new T.Box3().setFromObject(model);
      const height = box.max.y - box.min.y;
      if (!Number.isFinite(height) || height <= 0)
        throw Error("Invalid character bounds");
      visual = new T.Group();
      const scale = def.height / height;
      model.position.x -= (box.min.x + box.max.x) / 2;
      model.position.z -= (box.min.z + box.max.z) / 2;
      model.position.y -= box.min.y;
      visual.add(model);
      visual.scale.setScalar(scale);
      visual.rotation.y = def.rotationY || 0;
      const authoredIdle = def.lobby?.animation
        ? T.AnimationClip.findByName(asset.animations, def.lobby.animation)
        : asset.animations.find(a => /idle/i.test(a.name));
      const idleClip = authoredIdle
        ? inPlace(authoredIdle, true)
        : def.lobby?.poseAnimation
          ? createPoseIdle(T.AnimationClip.findByName(asset.animations, def.lobby.poseAnimation))
          : createLobbyIdle(model, def.lobby?.idle);
      state.lobbyAnimation = idleClip?.name;
      if (!idleClip) throw Error(`Missing lobby animation: ${def.lobby.animation}`);
      mixer = new T.AnimationMixer(model);
      idleAction = mixer.clipAction(idleClip);
      idleAction.setEffectiveTimeScale(def.lobby?.animationSpeed || 1);
      action = mixer.clipAction(clip);
      // Cache an envelope of the lobby pose once, not an expensive per-frame scan.
      mixer.stopAllAction();idleAction.reset().play();
      visual.rotation.y = def.lobby?.rotationY ?? 0;
      const envelope = new T.Box3();
      for (const time of [0,1,2,3]) {
        idleAction.time=time;mixer.update(0);visual.updateMatrixWorld(true);
        envelope.union(new T.Box3().setFromObject(visual,true));
      }
      state.lobbyBounds=envelope;
      applyPresentation();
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
      state.activeAnimation = presentation === "lobby" ? idleClip.name : clip.name;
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
      if (disposed) return null;
      state.status = "fallback";
      state.error = error;
      root.userData.characterStatus = "fallback";
      console.warn(`${def.name}模型載入失敗，使用幾何角色`, error);
      return null;
    });
  return state;
}

function disposeTree(root) {
  const geometries = new Set(),
    materials = new Set(),
    textures = new Set(),
    skeletons = new Set();
  root.traverse((n) => {
    if (n.geometry) geometries.add(n.geometry);
    if (n.isSkinnedMesh) skeletons.add(n.skeleton);
    for (const m of n.material
      ? Array.isArray(n.material)
        ? n.material
        : [n.material]
      : []) {
      materials.add(m);
      for (const value of Object.values(m))
        if (value?.isTexture) textures.add(value);
    }
  });
  skeletons.forEach((s) => s.dispose());
  geometries.forEach((g) => g.dispose());
  materials.forEach((m) => m.dispose());
  textures.forEach((t) => {
    t.dispose();
    t.image?.close?.();
  });
}

// Keep authored gait and vertical bounce while the engine owns road travel.
function inPlace(clip, enabled) {
  if (!clip || !enabled) return clip;
  const result = clip.clone();
  for (const track of result.tracks) {
    if (!/(hips|root)\.position$/i.test(track.name)) continue;
    for (let i = 3; i < track.values.length; i += 3) {
      track.values[i] = track.values[0];
      track.values[i + 2] = track.values[2];
    }
  }
  return result;
}
