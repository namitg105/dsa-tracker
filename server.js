import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { resolve, extname } from "node:path";
const root = resolve("dist");
const types = {
  ".html": "text/html",
  ".js": "text/javascript",
  ".css": "text/css",
  ".svg": "image/svg+xml",
  ".webmanifest": "application/manifest+json",
  ".csv": "text/csv",
  ".png": "image/png",
};
createServer(async (req, res) => {
  try {
    const name =
      decodeURIComponent(new URL(req.url, "http://localhost").pathname).replace(
        /^\/+/,
        "",
      ) || "index.html";
    if (name.split("/").some((x) => x.startsWith(".")) || name.includes("\\"))
      throw Error();
    const data = await readFile(resolve(root, name));
    res.writeHead(200, {
      "Content-Type": types[extname(name)] || "application/octet-stream",
      "Cache-Control": "no-cache",
      "X-Content-Type-Options": "nosniff",
    });
    res.end(data);
  } catch {
    res.writeHead(404);
    res.end("Page unavailable");
  }
}).listen(Number(process.env.PORT || 4173), "127.0.0.1", () =>
  console.log("DSA OS at http://127.0.0.1:" + (process.env.PORT || 4173)),
);
