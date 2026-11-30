import * as T from "three";
import { loadAsset } from "./assets.js";
import { createStreetMap } from "./street-map.js";
import { ALLEY, studioPlacement } from "./maps-layout.js";
import { InstancePool } from "./instance-pool.js";
import {
  concreteTexture,
  brickTexture,
  glowTexture,
  signTexture,
} from "./night-textures.js";
export function createNightAlley(def) {
  const root = new T.Group(),
    night = new T.Group();
  root.add(night);
  night.visible = false;
  const fallback = createStreetMap(def.fallback);
  root.add(fallback.root);
  const pool = new InstancePool(night),
    box = new T.BoxGeometry(1, 1, 1),
    plane = new T.PlaneGeometry(1, 1),
    sphere = new T.IcosahedronGeometry(1, 1),
    pot = new T.CylinderGeometry(0.27, 0.2, 0.42, 7);
  const lambert = (c) => new T.MeshLambertMaterial({ color: c });
  const materials = {
    road: new T.MeshLambertMaterial({
      color: 0x9d9487,
      map: concreteTexture(),
    }),
    curb: lambert(0x8b8273),
    wall: lambert(0xffffff),
    brick: new T.MeshLambertMaterial({ color: 0xc49e88, map: brickTexture() }),
    trim: lambert(0x4a5458),
    pot: lambert(0x9e634d),
    leaf: lambert(0x66846b),
    window: new T.MeshBasicMaterial({ color: 0xffcf86 }),
    wire: lambert(0x171e25),
    bulb: new T.MeshBasicMaterial({ color: 0xffd796, toneMapped: false }),
    lane: new T.MeshBasicMaterial({ color: 0xc6b995 }),
    glow: new T.MeshBasicMaterial({
      map: glowTexture(),
      color: 0xffd28a,
      transparent: true,
      opacity: 0.38,
      depthWrite: false,
      blending: T.AdditiveBlending,
      toneMapped: false,
    }),
    pool: new T.MeshBasicMaterial({
      map: glowTexture(),
      color: 0xffcd89,
      transparent: true,
      opacity: 0.17,
      depthWrite: false,
    }),
  };
  const bulbGeometry = new T.SphereGeometry(0.09, 7, 5);
  const points = Array.from({ length: 21 }, (_, i) => {
    const x = -5.5 + i * 0.55;
    return new T.Vector3(x, 7.2 + 0.034 * x * x, 0);
  });
  const cableGeometry = new T.TubeGeometry(
    new T.CatmullRomCurve3(points),
    24,
    0.016,
    3,
    false,
  );
  const signs = ["巷口唱片", "好日茶室", "小巷理髮", "日和商行"].map(
    (text) => new T.MeshBasicMaterial({ map: signTexture(text) }),
  );
  const cube = (key, material, segment, x, y, z, w, h, d, color) =>
    pool.add(
      key,
      box,
      material,
      segment,
      [x, y, z],
      [w, h, d],
      [0, 0, 0],
      color,
    );
  const studios = [];
  for (let i = 0; i < ALLEY.segments; i++) {
    cube("road", materials.road, i, 0, -0.1, 0, 7, 0.18, 18);
    for (const side of [-1, 1]) {
      cube("curb", materials.curb, i, side * 4.125, -0.025, 0, 1.25, 0.25, 18);
      const studio = (i === 1 && side === 1) || (i === 5 && side === -1);
      if (studio) studios.push({ segment: i, side, z: -4 });
      const positions = studio ? [5] : [-4.6, 4.6];
      positions.forEach((z, j) => {
        const variant = (i * 5 + j + (side > 0 ? 2 : 0)) % 4,
          h = 3.5 + variant * 0.9,
          width = 6.9,
          depth = 3.5 + (i % 2) * 0.5,
          x = side * (5.05 + depth / 2);
        const brick = variant === 1 || variant === 3;
        cube(
          brick ? "brick" : "wall",
          brick ? materials.brick : materials.wall,
          i,
          x,
          h / 2,
          z,
          depth,
          h,
          width,
          brick ? null : [0x9c9e91, 0xa1aaa4, 0xb2a89b, 0x8d9699][variant],
        );
        cube(
          "trim",
          materials.trim,
          i,
          x,
          h + 0.08,
          z,
          depth + 0.3,
          0.17,
          width + 0.2,
        );
        // Warm window panes and thin iron grilles on the road-facing wall.
        const face = side * 5.015;
        for (let floor = 0; floor < (variant > 1 ? 2 : 1); floor++)
          for (const off of [-1.8, 1.8]) {
            cube(
              "window",
              materials.window,
              i,
              face,
              1.65 + floor * 2,
              z + off,
              0.045,
              1.18,
              1.2,
            );
            for (const grid of [-0.36, 0, 0.36])
              cube(
                "trim",
                materials.trim,
                i,
                face - side * 0.04,
                1.65 + floor * 2,
                z + off + grid,
                0.055,
                1.25,
                0.035,
              );
            cube(
              "trim",
              materials.trim,
              i,
              face - side * 0.045,
              1.65 + floor * 2,
              z + off,
              0.06,
              0.04,
              1.25,
            );
          }
        cube(
          "trim",
          materials.trim,
          i,
          side * 4.7,
          2.95,
          z,
          0.75,
          0.12,
          width - 0.25,
        );
        if (variant === 2) {
          cube("trim", materials.trim, i, side * 4.55, 3.9, z, 1, 0.12, 4.7);
          for (const off of [-2.2, 0, 2.2])
            cube(
              "trim",
              materials.trim,
              i,
              side * 4.1,
              4.15,
              z + off,
              0.06,
              0.5,
              0.06,
            );
        }
        // Reused signs with varied shopfronts rather than identical studio clones.
        pool.add(
          `sign-${variant}`,
          plane,
          signs[variant],
          i,
          [side * 4.99, 2.6, z],
          [2.2, 0.65, 1],
          [0, (-side * Math.PI) / 2, 0],
        );
      });
      for (const z of [-7.7, 1.1]) {
        const x = side * (4.08 + (i % 2) * 0.12);
        pool.add("pot", pot, materials.pot, i, [x, 0.31, z]);
        pool.add(
          "leaves",
          sphere,
          materials.leaf,
          i,
          [x, 0.85, z],
          [0.31, 0.5, 0.31],
        );
        pool.add(
          "leaves",
          sphere,
          materials.leaf,
          i,
          [x + side * 0.12, 1.12, z],
          [0.22, 0.35, 0.22],
        );
      }
    }
    for (const x of [-1.15, 1.15])
      for (const z of [-6, 0, 6])
        cube("lane", materials.lane, i, x, 0.004, z, 0.035, 0.012, 2.4);
    for (const row of [-5, 5]) {
      pool.add("cables", cableGeometry, materials.wire, i, [0, 0, row]);
      for (let k = 0; k < 7; k++) {
        const x = -4.6 + k * 1.52 + Math.sin(i * 3 + k) * 0.19,
          y = 7.2 + 0.034 * x * x;
        cube("wire", materials.wire, i, x, y - 0.1, row, 0.025, 0.2, 0.025);
        pool.add("bulbs", bulbGeometry, materials.bulb, i, [x, y - 0.24, row]);
        pool.add(
          "glow",
          plane,
          materials.glow,
          i,
          [x, y - 0.24, row + 0.025],
          [0.62, 0.62, 1],
        );
      }
      pool.add(
        "light-pools",
        plane,
        materials.pool,
        i,
        [0, 0.012, row],
        [6.9, 8.8, 1],
        [-Math.PI / 2, 0, 0],
      );
    }
  }
  pool.build();
  const state = {
    root,
    status: "loading",
    error: null,
    metrics: {
      segments: ALLEY.segments,
      length: ALLEY.length,
      instances: pool.instanceCount,
      batches: pool.batches.size,
      studioCount: studios.length,
      studioBounds: [],
    },
    ready: null,
    get environment() {
      return state.status === "ready"
        ? def.environment
        : def.fallback.environment;
    },
    update(distance, camera) {
      if (state.status !== "fallback") pool.update(distance, camera);
      if (state.status !== "ready") fallback.update(distance);
    },
  };
  state.ready = loadAsset(def.modelUrl)
    .then((asset) => {
      asset.scene.updateMatrixWorld(true);
      const bounds = new T.Box3().setFromObject(asset.scene);
      const meshes = [];
      asset.scene.traverse((n) => {
        if (n.isMesh) meshes.push(n);
      });
      if (!meshes.length) throw Error("Studio contains no meshes");
      studios.forEach(({ segment, side, z }) => {
        const placement = studioPlacement(bounds, side, z);
        const world = new T.Matrix4().compose(
          new T.Vector3(placement.x, 0.1, z),
          new T.Quaternion().setFromAxisAngle(
            new T.Vector3(0, 1, 0),
            placement.yaw + (def.frontRotationY || 0),
          ),
          new T.Vector3(1, 1, 1),
        );
        const normalized = world.multiply(placement.normalizer);
        meshes.forEach((mesh, index) =>
          pool.add(
            `studio-${index}`,
            mesh.geometry,
            mesh.material,
            segment,
            [0, 0, 0],
            [1, 1, 1],
            [0, 0, 0],
            null,
            normalized.clone().multiply(mesh.matrixWorld),
          ),
        );
        state.metrics.studioBounds.push({
          side,
          innerEdge: placement.innerEdge,
          minY: 0.1,
          height: placement.height,
          frontDirection: side === 1 ? "left-forward" : "right-forward",
          x: placement.x,
          z,
        });
      });
      pool.build();
      state.status = "ready";
      state.metrics.instances = pool.instanceCount;
      state.metrics.batches = pool.batches.size;
      state.metrics.trianglesPerStudio = meshes.reduce(
        (n, m) =>
          n +
          (m.geometry.index?.count || m.geometry.attributes.position.count) / 3,
        0,
      );
      fallback.root.visible = false;
      root.remove(fallback.root);
      night.visible = true;
      return state.metrics;
    })
    .catch((error) => {
      state.status = "fallback";
      state.error = String(error);
      night.visible = false;
      fallback.root.visible = true;
      pool.dispose();
      console.warn("迷錄夜巷載入失敗，保留原城市地圖", error);
      return null;
    });
  return state;
}
