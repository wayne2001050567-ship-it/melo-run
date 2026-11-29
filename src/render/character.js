import * as T from "three";
import { createGLTFCharacter } from "./gltf-character.js";
import { animateGeometricRunner } from "./animations.js";
export function createGeometricCharacter() {
  const root = new T.Group(),
    limbs = [];
  const mat = (c) => new T.MeshLambertMaterial({ color: c });
  const bodyMat = mat(0x718e79),
    skin = mat(0xf1d6b6),
    pants = mat(0x485c62);
  function box(w, h, d, m, x, y, z, parent = root) {
    const o = new T.Mesh(new T.BoxGeometry(w, h, d), m);
    o.position.set(x, y, z);
    parent.add(o);
    return o;
  }
  box(0.53, 0.65, 0.32, bodyMat, 0, 1.1, 0);
  const head = new T.Mesh(new T.SphereGeometry(0.29, 8, 6), skin);
  head.position.y = 1.75;
  root.add(head);
  box(0.56, 0.14, 0.5, bodyMat, 0, 1.97, 0);
  box(0.4, 0.09, 0.22, bodyMat, 0, 1.95, -0.26);
  for (const side of [-1, 1]) {
    const leg = new T.Group();
    leg.position.set(side * 0.16, 0.8, 0);
    box(0.19, 0.65, 0.22, pants, 0, -0.32, 0, leg);
    box(0.23, 0.15, 0.36, mat(0xfff9e9), 0, -0.65, -0.06, leg);
    root.add(leg);
    const arm = new T.Group();
    arm.position.set(side * 0.37, 1.35, 0);
    box(0.16, 0.5, 0.19, skin, 0, -0.24, 0, arm);
    root.add(arm);
    limbs.push({ leg, arm, side });
  }
  return {
    root,
    animate(t, running) {
      animateGeometricRunner(root, limbs, t, running);
    },
  };
}

export function createCharacter(def) {
  const fallback = createGeometricCharacter();
  return def.modelUrl
    ? createGLTFCharacter(def, fallback)
    : { ...fallback, status: "ready", ready: Promise.resolve() };
}
