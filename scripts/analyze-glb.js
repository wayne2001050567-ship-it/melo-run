import { readFile, writeFile } from "node:fs/promises";
const bytes = await readFile(
  "assets/models/original/sunny-wobble-original.glb",
);
const len = bytes.readUInt32LE(12),
  json = JSON.parse(bytes.subarray(20, 20 + len).toString());
const groups = {
  images: new Set(json.images.map((i) => i.bufferView)),
  geometry: new Set(),
  animation: new Set(),
  skin: new Set(),
};
for (const mesh of json.meshes)
  for (const p of mesh.primitives)
    for (const i of [...Object.values(p.attributes), p.indices])
      groups.geometry.add(json.accessors[i].bufferView);
for (const a of json.animations)
  for (const s of a.samplers)
    for (const i of [s.input, s.output])
      groups.animation.add(json.accessors[i].bufferView);
for (const s of json.skins)
  groups.skin.add(json.accessors[s.inverseBindMatrices].bufferView);
const totals = Object.fromEntries(
  Object.entries(groups).map(([key, views]) => [
    key,
    [...views].reduce((sum, i) => sum + json.bufferViews[i].byteLength, 0),
  ]),
);
const result = {
  bytes: bytes.length,
  jsonBytes: len,
  bufferViewBytes: totals,
  otherHeadersAndPadding:
    bytes.length - len - Object.values(totals).reduce((a, b) => a + b, 0),
};
await writeFile(
  "reports/model-size-breakdown.json",
  JSON.stringify(result, null, 2) + "\n",
);
console.log(result);
