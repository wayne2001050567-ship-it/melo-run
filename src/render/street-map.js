import * as T from "three";
import { loadModel } from "./assets.js";
export function createStreetMap(def) {
  const root = new T.Group();
  const mat = (c) => new T.MeshLambertMaterial({ color: c });
  const road = mat(def.palette.road),
    grass = mat(0xb7c7a1),
    trunk = mat(0xb29b7d),
    leaf = mat(0x8ca780);
  const segments = [];
  function cube(w, h, d, m, x, y, z, g) {
    const o = new T.Mesh(new T.BoxGeometry(w, h, d), m);
    o.position.set(x, y, z);
    g.add(o);
    return o;
  }
  for (let i = 0; i < 10; i++) {
    const g = new T.Group();
    cube(7, 0.16, 12, road, 0, -0.12, 0, g);
    cube(2, 0.25, 12, mat(0xf8f3df), -4.5, -0.05, 0, g);
    cube(2, 0.25, 12, mat(0xf8f3df), 4.5, -0.05, 0, g);
    for (const x of [-1.15, 1.15])
      cube(0.045, 0.01, 4, mat(0xfffcf0), x, 0.005, 0, g);
    for (const side of [-1, 1]) {
      cube(6, 0.1, 12, grass, side * 8, -0.2, 0, g);
      const h = 2 + ((i * 7) % 5) * 0.65;
      cube(
        2.5,
        h,
        3,
        mat([0xd9dfc8, 0xe7caa9, 0xc5d9de][i % 3]),
        side * 7,
        h / 2,
        -2,
        g,
      );
      cube(2.7, 0.25, 3.2, mat(0x819687), side * 7, h, -2, g);
      for (let wy = 1; wy < h; wy += 1.1)
        cube(0.65, 0.55, 0.05, mat(0xfff1bf), side * 7, wy, -0.47, g);
      cube(0.18, 1.2, 0.18, trunk, side * 4.5, 0.6, 2, g);
      const tree = new T.Mesh(new T.IcosahedronGeometry(0.9, 0), leaf);
      tree.position.set(side * 4.5, 1.8, 2);
      g.add(tree);
    }
    g.position.z = -i * 12;
    root.add(g);
    segments.push(g);
  }
  // A future GLB can supply an entire reusable 12-unit street segment.
  if (def.modelUrl)
    loadModel(def.modelUrl)
      .then((model) => {
        for (const segment of segments) {
          segment.clear();
          segment.add(model.clone(true));
        }
      })
      .catch(console.warn);
  return {
    root,
    update(distance) {
      segments.forEach(
        (g, i) => (g.position.z = ((distance - i * 12 + 120) % 120) - 108),
      );
    },
  };
}
