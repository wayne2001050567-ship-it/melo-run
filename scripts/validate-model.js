import { readFile, writeFile } from "node:fs/promises";
import validator from "gltf-validator";
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { MeshoptDecoder } from "meshoptimizer";
await MeshoptDecoder.ready;
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ "meshopt.decoder": MeshoptDecoder });
const source = await readFile(
  "assets/models/original/sunny-wobble-original.glb",
);
const bytes = await readFile("public/models/sunny-wobble.glb");
const decoded = await io.readBinary(bytes);
for (const extension of decoded.getRoot().listExtensionsUsed())
  extension.dispose();
const cases = {
  original: source,
  compressed: bytes,
  decoded: await io.writeBinary(decoded),
};
const results = {};
for (const [name, data] of Object.entries(cases)) {
  const result = await validator.validateBytes(new Uint8Array(data), {
    uri: name + ".glb",
    maxIssues: 100,
  });
  results[name] = result;
  console.log(name, JSON.stringify(result.issues));
  if (result.issues.numErrors) process.exitCode = 1;
}
await writeFile(
  "reports/model-validation.json",
  JSON.stringify(results, null, 2) + "\n",
);
