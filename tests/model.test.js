import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { MeshoptDecoder } from "meshoptimizer";
import { CHARACTERS } from "../src/data/config.js";
test("奶蛙：Meshopt 解碼、10464面、42骨骼與六段動畫保留", async () => {
  await MeshoptDecoder.ready;
  const io = new NodeIO()
    .registerExtensions(ALL_EXTENSIONS)
    .registerDependencies({ "meshopt.decoder": MeshoptDecoder });
  const bytes = await readFile("public/models/sunny-wobble.glb");
  assert(bytes.length <= 3_000_000);
  const doc = await io.readBinary(bytes),
    root = doc.getRoot();
  assert.equal(
    root
      .listMeshes()
      .flatMap((m) => m.listPrimitives())
      .reduce((n, p) => n + p.getIndices().getCount() / 3, 0),
    10464,
  );
  assert.equal(root.listSkins()[0].listJoints().length, 42);
  assert.equal(root.listAnimations().length, 6);
  assert(root.listAnimations().some((a) => a.getName() === "Running"));
  root
    .listTextures()
    .forEach((t) => assert.deepEqual(t.getSize(), [1024, 1024]));
  assert.equal(CHARACTERS.melo.animation, "Running");
  assert.equal(CHARACTERS.melo.name, "奶蛙");
});

test('神秘女國中生：免費選用、壓縮模型可解碼，保留跑步與步行',async()=>{
 await MeshoptDecoder.ready;
 const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.decoder':MeshoptDecoder});
 const bytes=await readFile('public/models/mystery-student.glb');
 assert(bytes.length<2_000_000);
 const root=(await io.readBinary(bytes)).getRoot();
 assert.deepEqual(root.listAnimations().map(a=>a.getName()).sort(),['Running','Walking']);
 assert(root.listSkins()[0].listJoints().length>30);
 assert(root.listMeshes().length>0);
 for(const t of root.listTextures())assert.deepEqual(t.getSize(),[1024,1024]);
 assert.equal(CHARACTERS.mysteryStudent.name,'神秘女國中生');
 assert.equal(CHARACTERS.mysteryStudent.availableByDefault,true);
});
