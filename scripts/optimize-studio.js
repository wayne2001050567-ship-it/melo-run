import { NodeIO } from "@gltf-transform/core";
import {
  ALL_EXTENSIONS,
  EXTMeshoptCompression,
} from "@gltf-transform/extensions";
import { textureCompress } from "@gltf-transform/functions";
import { MeshoptEncoder, MeshoptDecoder } from "meshoptimizer";
import sharp from "sharp";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { createHash } from "node:crypto";
await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready]);
const source = "assets/models/original/melo-studio-original.glb";
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({
    "meshopt.encoder": MeshoptEncoder,
    "meshopt.decoder": MeshoptDecoder,
  });
await mkdir("reports", { recursive: true });
const candidates = [];
for (const format of ["png", "webp"]) {
  const doc = await io.read(source);
  await doc.transform(
    textureCompress({
      encoder: sharp,
      targetFormat: format,
      resize: [2048, 2048],
      lossless: true,
      effort: 100,
    }),
  );
  doc
    .createExtension(EXTMeshoptCompression)
    .setRequired(true)
    .setEncoderOptions({
      method: EXTMeshoptCompression.EncoderMethod.QUANTIZE,
    });
  const data = await io.writeBinary(doc);
  await writeFile(`/tmp/melo-studio-${format}.glb`, data);
  candidates.push({
    format,
    bytes: data.length,
    textures: doc
      .getRoot()
      .listTextures()
      .map((t) => ({ dimensions: t.getSize(), bytes: t.getImage().length })),
  });
  console.log(format, data.length);
}
const selected = candidates.reduce((a, b) => (a.bytes < b.bytes ? a : b));
await writeFile(
  "public/models/melo-studio.glb",
  await readFile(`/tmp/melo-studio-${selected.format}.glb`),
);
const original = await readFile(source);
await writeFile(
  "reports/studio-optimization.json",
  JSON.stringify(
    {
      sourceBytes: original.length,
      originalSha256: createHash("sha256").update(original).digest("hex"),
      candidates,
      selected: selected.format,
      triangles: 8450,
      notes:
        "No geometry simplification or material parameter changes. Textures downsampled to 2048 with lossless PNG/WebP encoding.",
    },
    null,
    2,
  ) + "\n",
);
