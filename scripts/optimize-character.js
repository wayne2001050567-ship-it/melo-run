import { NodeIO } from "@gltf-transform/core";
import {
  ALL_EXTENSIONS,
  EXTMeshoptCompression,
} from "@gltf-transform/extensions";
import { textureCompress } from "@gltf-transform/functions";
import { MeshoptEncoder, MeshoptDecoder } from "meshoptimizer";
import sharp from "sharp";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready]);
const source = "assets/models/original/sunny-wobble-original.glb";
const output = "public/models/sunny-wobble.glb";
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({
    "meshopt.encoder": MeshoptEncoder,
    "meshopt.decoder": MeshoptDecoder,
  });
function summarize(doc) {
  const r = doc.getRoot();
  return {
    triangles: r
      .listMeshes()
      .flatMap((m) => m.listPrimitives())
      .reduce((n, p) => n + p.getIndices().getCount() / 3, 0),
    skins: r
      .listSkins()
      .map((s) => ({ name: s.getName(), joints: s.listJoints().length })),
    animations: r.listAnimations().map((a) => ({
      name: a.getName(),
      channels: a.listChannels().length,
      duration: Math.max(
        ...a.listSamplers().map((s) => s.getInput().getMax([])[0]),
      ),
    })),
    textures: r.listTextures().map((t) => ({
      size: t.getSize(),
      mimeType: t.getMimeType(),
      bytes: t.getImage().byteLength,
    })),
  };
}
const original = await io.read(source);
const before = summarize(original);
const candidates = [];
for (const [name, format, compressed] of [
  ["png-1024", "png", false],
  ["webp-1024", "webp", false],
  ["webp-meshopt-1024", "webp", true],
  ["png-meshopt-1024", "png", true],
]) {
  const doc = await io.read(source);
  await doc.transform(
    textureCompress({
      encoder: sharp,
      targetFormat: format,
      resize: [1024, 1024],
      lossless: true,
      effort: 100,
    }),
  );
  // No simplification, reorder, quantization or animation resampling: retain numeric data exactly.
  if (compressed)
    doc
      .createExtension(EXTMeshoptCompression)
      .setRequired(true)
      .setEncoderOptions({
        method: EXTMeshoptCompression.EncoderMethod.QUANTIZE,
      });
  const binary = await io.writeBinary(doc);
  const file = `/tmp/melo-${name}.glb`;
  await mkdir("public/models", { recursive: true });
  await writeFile(file, binary);
  const decoded = await io.readBinary(binary);
  const after = summarize(decoded);
  if (
    before.triangles !== after.triangles ||
    JSON.stringify(before.skins) !== JSON.stringify(after.skins) ||
    JSON.stringify(before.animations) !== JSON.stringify(after.animations)
  )
    throw Error("Structure changed");

  // Compare semantic mesh and animation values, independent of buffer packing order.
  for (const [i, mesh] of original.getRoot().listMeshes().entries())
    for (const [j, p] of mesh.listPrimitives().entries()) {
      const q = decoded.getRoot().listMeshes()[i].listPrimitives()[j];
      const faces = (indices) => {
        const result = [];
        for (let k = 0; k < indices.length; k += 3) {
          const [a, b, c] = indices.slice(k, k + 3);
          result.push(
            [`${a},${b},${c}`, `${b},${c},${a}`, `${c},${a},${b}`].sort()[0],
          );
        }
        return result.sort();
      };
      if (
        JSON.stringify(faces(p.getIndices().getArray())) !==
        JSON.stringify(faces(q.getIndices().getArray()))
      )
        throw Error("Changed topology");
      for (const sem of p.listSemantics())
        if (
          !Buffer.from(
            p.getAttribute(sem).getArray().buffer,
            p.getAttribute(sem).getArray().byteOffset,
            p.getAttribute(sem).getArray().byteLength,
          ).equals(
            Buffer.from(
              q.getAttribute(sem).getArray().buffer,
              q.getAttribute(sem).getArray().byteOffset,
              q.getAttribute(sem).getArray().byteLength,
            ),
          )
        )
          throw Error(`Changed mesh ${sem}`);
    }
  for (const [i, a] of original.getRoot().listAnimations().entries())
    for (const [j, s] of a.listSamplers().entries())
      for (const side of ["getInput", "getOutput"]) {
        const x = s[side]().getArray(),
          y = decoded
            .getRoot()
            .listAnimations()
            [i].listSamplers()
            [j][side]()
            .getArray();
        if (
          !Buffer.from(x.buffer, x.byteOffset, x.byteLength).equals(
            Buffer.from(y.buffer, y.byteOffset, y.byteLength),
          )
        )
          throw Error("Animation values changed");
      }
  candidates.push({ name, bytes: binary.byteLength, ...after });
  console.log(name, binary.byteLength);
}
const best = candidates.reduce((a, b) => (a.bytes < b.bytes ? a : b));
await writeFile(output, await readFile(`/tmp/melo-${best.name}.glb`));
const bytes = await readFile(source);
await mkdir("reports", { recursive: true });
await writeFile(
  "reports/model-optimization.json",
  JSON.stringify(
    {
      source,
      output,
      sourceBytes: bytes.length,
      sourceSHA256: createHash("sha256").update(bytes).digest("hex"),
      before,
      candidates,
      selected: best.name,
      method:
        "1024px textures; PNG or lossless WebP comparison; lossless Meshopt without quantization or topology changes",
      numericValuesPreserved: true,
    },
    null,
    2,
  ) + "\n",
);
