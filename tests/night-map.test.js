import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import { ALLEY, segmentZ, studioPlacement } from "../src/render/maps-layout.js";
import { InstancePool } from "../src/render/instance-pool.js";
import { RenderQuality } from "../src/render/render-quality.js";
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { MeshoptDecoder } from "meshoptimizer";
test("循環街區始終連續，僅在攝影機後方回收", () => {
  const span = ALLEY.segments * ALLEY.length;
  for (const distance of [0, 1, 31, 32, 34, 143, 1000, 1e7]) {
    const positions = Array.from({ length: ALLEY.segments }, (_, i) =>
      segmentZ(distance, i),
    ).sort((a, b) => a - b);
    for (let i = 1; i < positions.length; i++)
      assert(Math.abs(positions[i] - positions[i - 1] - ALLEY.length) < 1e-6);
    for (let i = 0; i < ALLEY.segments; i++) {
      const before = segmentZ(distance, i),
        after = segmentZ(distance + 0.1, i);
      assert(
        Math.abs(after - before - 0.1) < 1e-5 ||
          before - ALLEY.length / 2 > 14.5,
      );
      assert(after <= ALLEY.behind && after >= ALLEY.behind - span);
    }
  }
});
test("工作室校正地面與比例，兩側旋轉後都不侵入跑道", () => {
  const bounds = new T.Box3(
    new T.Vector3(-0.942, -0.696, -0.775),
    new T.Vector3(0.943, 0.69, 0.776),
  );
  for (const side of [-1, 1]) {
    const p = studioPlacement(bounds, side, -4);
    assert(p.innerEdge >= ALLEY.roadHalf + 0.4);
    const normalized = bounds.clone().applyMatrix4(p.normalizer);
    assert(Math.abs(normalized.min.y) < 1e-6);
    assert(Math.abs(normalized.getSize(new T.Vector3()).x - ALLEY.studioWidth) < 1e-6);
    const front = new T.Vector3(0, 0, 1).applyAxisAngle(
      new T.Vector3(0, 1, 0),
      p.yaw,
    );
    assert.equal(Math.sign(front.x), -side);
    assert(front.z > 0);
  }
});
test("物件池更新不建立新模型，批次與實例數固定", () => {
  const root = new T.Group(),
    pool = new InstancePool(root),
    geometry = new T.BoxGeometry(),
    material = new T.MeshBasicMaterial();
  for (let i = 0; i < 8; i++)
    pool.add("test", geometry, material, i, [4, 1, 0]);
  pool.build();
  const uuid = root.children[0].uuid;
  for (let i = 0; i < 1000; i++) pool.update(i * 0.7);
  assert.equal(root.children.length, 1);
  assert.equal(root.children[0].uuid, uuid);
  assert.equal(pool.instanceCount, 8);
  assert.equal(root.children[0].count, 8);
  pool.dispose();
});
test("自適應解析度只調整渲染，暫停不調整，低FPS會降級", () => {
  const q = new RenderQuality({ deviceRatio: 3, mobile: true });
  assert.equal(q.ratio, 1.5);
  for (let i = 0; i < 120; i++) q.observe(1 / 30, false);
  assert.equal(q.ratio, 1.5);
  for (let i = 0; i < 120; i++) q.observe(1 / 30, true);
  assert(q.ratio < 1.5 && q.ratio >= 0.85);
});
test("工作室模型8450面、原有材質貼圖皆可解碼", async () => {
  await MeshoptDecoder.ready;
  const doc = await new NodeIO()
    .registerExtensions(ALL_EXTENSIONS)
    .registerDependencies({ "meshopt.decoder": MeshoptDecoder })
    .read("public/models/melo-studio.glb");
  assert.equal(
    doc.getRoot().listMeshes()[0].listPrimitives()[0].getIndices().getCount() /
      3,
    8450,
  );
  assert.equal(doc.getRoot().listTextures().length, 3);
  doc
    .getRoot()
    .listTextures()
    .forEach((t) => assert.deepEqual(t.getSize(), [2048, 2048]));
  const m = doc.getRoot().listMaterials()[0];
  assert(
    m.getBaseColorTexture() &&
      m.getNormalTexture() &&
      m.getMetallicRoughnessTexture(),
  );
});

test("鏡頭裁切只縮短繪製清單，不移除池中實例或改變顏色", () => {
  const root = new T.Group(),
    pool = new InstancePool(root),
    g = new T.BoxGeometry(),
    m = new T.MeshBasicMaterial();
  pool.add("x", g, m, 0, [0, 1, -10], [1, 1, 1], [0, 0, 0], 0xff0000);
  pool.add("x", g, m, 0, [500, 1, -10], [1, 1, 1], [0, 0, 0], 0x00ff00);
  pool.build();
  const camera = new T.PerspectiveCamera(50, 1, 0.1, 100);
  camera.position.set(0, 1, 5);
  camera.lookAt(0, 1, -10);
  pool.update(0, camera);
  assert.equal(pool.instanceCount, 2);
  assert.equal(root.children[0].count, 1);
  assert(root.children[0].instanceColor.array[0] > 0.9);
  camera.position.x = 500;
  camera.lookAt(500, 1, -10);
  pool.update(0, camera);
  assert.equal(root.children[0].count, 1);
  assert(root.children[0].instanceColor.array[1] > 0.9);
  pool.dispose();
});

test('招牌加入既有批次時擴容，更新不超出 GPU buffer',()=>{
 const root=new T.Group(),pool=new InstancePool(root),g=new T.BoxGeometry(),m=new T.MeshBasicMaterial();
 pool.add('trim',g,m,0);pool.build();
 pool.add('trim',g,m,1);pool.build();pool.update(1);
 assert.equal(pool.batches.get('trim').mesh.instanceMatrix.count,2);
 assert.equal(root.children.length,1);
 pool.dispose();
});
