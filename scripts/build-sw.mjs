// Runs after `next build`: lists every exported file and writes out/sw.js.
import { createHash } from "node:crypto";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const out = new URL("../out/", import.meta.url).pathname;
const base = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

const files = readdirSync(out, { recursive: true, withFileTypes: true })
  .filter((f) => f.isFile())
  .map((f) => join(f.parentPath, f.name).slice(out.length))
  .filter((f) => f !== "sw.js" && !f.endsWith(".map") && !/^(404|_not-found)/.test(f))
  .sort();

const hash = createHash("sha256").update(base);
for (const f of files) hash.update(f).update(readFileSync(join(out, f)));

// Pages are stored under the address people open: /pik, not /pik.html.
const paths = files.map((f) => `/${f === "index.html" ? "" : f.replace(/\.html$/, "")}`);

const sw = readFileSync(new URL("./sw.template.js", import.meta.url), "utf8")
  .replace("__VERSION__", hash.digest("hex").slice(0, 12))
  .replace("__BASE__", base)
  .replace("__FILES__", () => JSON.stringify(paths, null, 2));

writeFileSync(join(out, "sw.js"), sw);
console.log(`sw.js: ${paths.length} files stored for offline use`);
