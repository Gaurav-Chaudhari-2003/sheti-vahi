// Serves out/ the way a static host does: /pik is pik.html.
import { createReadStream, existsSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join, normalize } from "node:path";

const out = new URL("../out", import.meta.url).pathname;
const base = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
const port = Number(process.env.PORT ?? 3000);
const types = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".txt": "text/plain; charset=utf-8",
  ".json": "application/json", ".webmanifest": "application/manifest+json", ".png": "image/png", ".svg": "image/svg+xml", ".woff2": "font/woff2",
};
const isFile = (f) => existsSync(f) && statSync(f).isFile();

createServer((req, res) => {
  const { pathname } = new URL(req.url, "http://localhost");
  const path = normalize(decodeURIComponent(pathname.startsWith(base) ? pathname.slice(base.length) : pathname));
  const wanted = path === "/" || path === "." ? "/index.html" : path;
  const file = [join(out, wanted), join(out, `${wanted}.html`)].find((f) => f.startsWith(out) && isFile(f));
  const served = file ?? join(out, "404.html");
  res.writeHead(file ? 200 : 404, { "content-type": types[extname(served)] ?? "application/octet-stream", "cache-control": "no-cache" });
  createReadStream(served).pipe(res);
}).listen(port, "127.0.0.1", () => console.log(`http://localhost:${port}${base}/`));
