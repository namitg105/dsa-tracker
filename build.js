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
// Pages redirects index.html to the directory URL. A redirected response
// cannot satisfy a navigation request with redirect mode "manual".
const assets = files.map((file) =>
  file === "index.html" ? "./" : "./" + file,
);
hash.update(JSON.stringify(assets));
const cache = "dsa-os-" + hash.digest("hex").slice(0, 16);
await writeFile(
  "dist/sw.js",
  `const cache = ${JSON.stringify(cache)};
self.addEventListener('install', event => {
  event.waitUntil(caches.open(cache)
    .then(store => store.addAll(${JSON.stringify(assets)}))
    .then(() => self.skipWaiting()));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys
    .filter(key => key.startsWith('dsa-os-') && key !== cache)
    .map(key => caches.delete(key)))));
});
self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET' || new URL(request.url).origin !== location.origin) return;
  event.respondWith(caches.open(cache).then(async store => {
    const cached = await store.match(request.mode === 'navigate' ? './' : request);
    return cached || fetch(request);
  }));
});
`,
);
console.log("Built", files.length, "assets", cache);
