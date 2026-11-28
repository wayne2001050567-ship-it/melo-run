import { readdir, readFile, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import path from "node:path";
const root = path.resolve("dist");
async function walk(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  const files = await Promise.all(
    entries.map((e) =>
      e.isDirectory() ? walk(path.join(dir, e.name)) : path.join(dir, e.name),
    ),
  );
  return files.flat();
}
const files = (await walk(root)).filter((p) => !p.endsWith("/sw.js")).sort();
const digest = createHash("sha256");
for (const p of files) digest.update(await readFile(p));
const version = "melo-run-" + digest.digest("hex").slice(0, 16);
const urls = files.map(
  (p) => "./" + path.relative(root, p).split(path.sep).join("/"),
);
const source = `// Generated from the complete production build. Do not edit.
const PREFIX='melo-run:'+self.registration.scope+':';
const CACHE=PREFIX+${JSON.stringify(version)};
const ASSETS=${JSON.stringify(urls)};
self.addEventListener('install',event=>event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(ASSETS))));
// No skipWaiting: a new version activates after existing game windows close.
self.addEventListener('activate',event=>event.waitUntil((async()=>{for(const name of await caches.keys()){if(name.startsWith(PREFIX)&&name!==CACHE)await caches.delete(name);}await self.clients.claim();})()));
self.addEventListener('fetch',event=>{
 if(event.request.method!=='GET'||new URL(event.request.url).origin!==self.location.origin)return;
 event.respondWith((async()=>{
  const cache=await caches.open(CACHE);
  // Precached files are immutable and same-origin; dev preview may add Vary: Origin.
  const hit=await cache.match(event.request,{ignoreVary:true});if(hit)return hit;
  if(event.request.mode==='navigate'){try{return await fetch(event.request);}catch{return await cache.match(new URL('./index.html',self.registration.scope),{ignoreVary:true});}}
  return fetch(event.request);
 })());
});
`;
await writeFile(path.join(root, "sw.js"), source);
console.log(`PWA: ${urls.length} assets, ${version}`);
