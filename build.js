import {
  readdir,
  mkdir,
  copyFile,
  writeFile,
  readFile,
} from "node:fs/promises";
import { createHash } from "node:crypto";
const files = (await readdir(".")).filter(
  (n) =>
    /\.(html|js|css|svg|png|webmanifest|csv|xlsx)$/.test(n) &&
    !/(\.test\.js|^(build|server|check|eslint.config)\.js)$/.test(n),
);
await mkdir("dist", { recursive: true });
const hash = createHash("sha256");
for (const f of files) {
  await copyFile(f, "dist/" + f);
  hash.update(await readFile(f));
}
const cache = "dsa-os-" + hash.digest("hex").slice(0, 16);
await writeFile(
  "dist/sw.js",
  `const cache=${JSON.stringify(cache)};self.addEventListener('install',e=>e.waitUntil(caches.open(cache).then(c=>c.addAll(${JSON.stringify(files.map((x) => "./" + x))}))));self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('dsa-os-')&&k!==cache).map(k=>caches.delete(k))))));self.addEventListener('fetch',e=>{if(e.request.method==='GET'&&new URL(e.request.url).origin===location.origin)e.respondWith(caches.open(cache).then(async c=>(await c.match(e.request.mode==='navigate'?'./index.html':e.request))||fetch(e.request)));});`,
);
console.log("Built", files.length, "assets", cache);
