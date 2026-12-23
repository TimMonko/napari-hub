// Serve dist/ the way GitHub Pages and Cloudflare do, for the checks:
// plugins/ndevio serves plugins/ndevio.html, a folder its index.html, and
// a missing page 404.html (if there is one) with status 404.
import fs from "node:fs";
import http from "node:http";
import path from "node:path";

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript",
  ".mjs": "text/javascript",
  ".css": "text/css",
  ".json": "application/json",
  ".svg": "image/svg+xml",
  ".webp": "image/webp",
  ".png": "image/png",
  ".xml": "application/xml",
  ".txt": "text/plain",
  ".wasm": "application/wasm",
};

/** The file a path is served from, or null: the file, then <path>.html, then <path>/index.html. */
export function resolve(dist, base, pathname) {
  if (!pathname.startsWith(base) && `${pathname}/` !== base) return null;
  const root = path.resolve(dist);
  const file = path.join(root, decodeURIComponent(pathname.slice(base.length)));
  if (file !== root && !file.startsWith(root + path.sep)) return null; // outside dist/
  for (const candidate of [file, `${file}.html`, path.join(file, "index.html")]) {
    if (fs.statSync(candidate, { throwIfNoEntry: false })?.isFile()) return candidate;
  }
  return null;
}

/** Start a server on a free port; resolves to its origin and a close function. */
export function serve(dist, base) {
  const server = http.createServer((req, res) => {
    const { pathname } = new URL(req.url ?? "/", "http://localhost");
    const file = resolve(dist, base, pathname);
    const body = file ?? path.join(dist, "404.html");
    if (!fs.existsSync(body)) return res.writeHead(404, { "Content-Type": "text/plain" }).end("Not found");
    res.writeHead(file ? 200 : 404, { "Content-Type": TYPES[path.extname(body)] ?? "application/octet-stream" });
    fs.createReadStream(body).pipe(res);
  });
  return new Promise((done) => {
    server.listen(0, "127.0.0.1", () => {
      const { port } = server.address();
      done({ origin: `http://127.0.0.1:${port}`, close: () => server.close() });
    });
  });
}
