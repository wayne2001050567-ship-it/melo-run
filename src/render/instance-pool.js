import * as T from "three";
import { ALLEY, segmentZ } from "./maps-layout.js";
// Fixed GPU buffers: compact visible records without creating meshes; motion only changes Z.
export class InstancePool {
  constructor(root) {
    this.root = root;
    this.batches = new Map();
    this.positions = new Float32Array(ALLEY.segments);
    this.distance = 0;
    this.built = false;
    this.lastUpdated = NaN;
    this.view = new T.Matrix4();
    this.lastView = new T.Matrix4();
    this.frustum = new T.Frustum();
    this.sphere = new T.Sphere();
    this.lastCameraActive = false;
  }
  add(
    key,
    geometry,
    material,
    segment,
    position = [0, 0, 0],
    scale = [1, 1, 1],
    rotation = [0, 0, 0],
    color = null,
    matrix = null,
  ) {
    let batch = this.batches.get(key);
    if (!batch) {
      batch = { geometry, material, records: [], mesh: null };
      this.batches.set(key, batch);
    }
    const transform =
      matrix ||
      new T.Matrix4().compose(
        new T.Vector3(...position),
        new T.Quaternion().setFromEuler(new T.Euler(...rotation)),
        new T.Vector3(...scale),
      );
    if (!geometry.boundingSphere) geometry.computeBoundingSphere();
    batch.records.push({
      center: geometry.boundingSphere.center.clone().applyMatrix4(transform),
      radius: geometry.boundingSphere.radius * transform.getMaxScaleOnAxis(),
      values: new Float32Array(transform.elements),
      rgb: new Float32Array(new T.Color(color ?? 0xffffff).toArray()),
      segment,
      matrix: transform.clone(),
      z: transform.elements[14],
      color,
    });
  }
  build() {
    for (const batch of this.batches.values()) {
      if (batch.mesh && batch.mesh.instanceMatrix.count >= batch.records.length) continue;
      if(batch.mesh){this.root.remove(batch.mesh);batch.mesh.dispose();}
      const mesh = new T.InstancedMesh(
        batch.geometry,
        batch.material,
        batch.records.length,
      );
      mesh.frustumCulled = false;
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
      batch.records.forEach((record, i) => {
        mesh.setMatrixAt(i, record.matrix);
        if (record.color) mesh.setColorAt(i, new T.Color(record.color));
      });
      batch.mesh = mesh;
      this.root.add(mesh);
    }
    this.built = true;
    this.lastUpdated = NaN;
    this.update(this.distance);
  }
  update(distance, camera = null) {
    if (camera) {
      camera.updateMatrixWorld();
      this.view.multiplyMatrices(
        camera.projectionMatrix,
        camera.matrixWorldInverse,
      );
    }
    if (
      this.lastUpdated === distance &&
      this.lastCameraActive === !!camera &&
      (!camera || this.lastView.equals(this.view))
    )
      return;
    this.lastUpdated = distance;
    this.distance = distance;
    this.lastCameraActive = !!camera;
    if (camera) {
      this.lastView.copy(this.view);
      this.frustum.setFromProjectionMatrix(this.view);
    }
    for (let i = 0; i < ALLEY.segments; i++)
      this.positions[i] = segmentZ(distance, i);
    let visible = 0;
    for (const batch of this.batches.values()) {
      const mesh = batch.mesh;
      if (!mesh) continue;
      const array = mesh.instanceMatrix.array,
        colors = mesh.instanceColor?.array;
      let count = 0;
      for (const record of batch.records) {
        const offset = this.positions[record.segment];
        if (camera) {
          this.sphere.center.set(
            record.center.x,
            record.center.y,
            record.center.z + offset,
          );
          this.sphere.radius = record.radius;
          if (!this.frustum.intersectsSphere(this.sphere)) continue;
          if (
            this.sphere.center.distanceToSquared(camera.position) >
            (96 + record.radius) ** 2
          )
            continue;
        }
        array.set(record.values, count * 16);
        array[count * 16 + 14] = record.z + offset;
        if (colors) colors.set(record.rgb, count * 3);
        count++;
      }
      mesh.count = count;
      mesh.visible = count > 0;
      visible += count;
      if (count) {
        mesh.instanceMatrix.clearUpdateRanges();
        mesh.instanceMatrix.addUpdateRange(0, count * 16);
        mesh.instanceMatrix.needsUpdate = true;
        if (mesh.instanceColor) {
          mesh.instanceColor.clearUpdateRanges();
          mesh.instanceColor.addUpdateRange(0, count * 3);
          mesh.instanceColor.needsUpdate = true;
        }
      }
    }
    this.visibleCount = visible;
  }
  get instanceCount() {
    let n = 0;
    for (const b of this.batches.values()) n += b.records.length;
    return n;
  }
  dispose() {
    const geometries = new Set(),
      materials = new Set(),
      textures = new Set();
    for (const b of this.batches.values()) {
      b.mesh?.dispose();
      geometries.add(b.geometry);
      for (const m of Array.isArray(b.material) ? b.material : [b.material]) {
        materials.add(m);
        Object.values(m).forEach((v) => {
          if (v?.isTexture) textures.add(v);
        });
      }
    }
    geometries.forEach((g) => g.dispose());
    materials.forEach((m) => m.dispose());
    textures.forEach((t) => {
      t.dispose();
      t.image?.close?.();
    });
    this.batches.clear();
    this.root.clear();
  }
}
