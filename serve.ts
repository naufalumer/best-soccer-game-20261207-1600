// Riverside Cup — Street Soccer: tiny static server for local play.
// Serves game/ at the root: `node serve.ts` plays at http://localhost:8080,
// `node serve.ts --port 8091` on port 8091. Development only — the entry
// itself is the static files under game/, served by any static host.
//
// Written fresh for this entry (7 Dec 2026): Node standard library only,
// no dependencies, no framework.

import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(fileURLToPath(new URL(".", import.meta.url)), "game");

const TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".svg": "image/svg+xml",
};

function portFromArgs(): number {
  const i = process.argv.indexOf("--port");
  if (i >= 0 && process.argv[i + 1]) {
    const p = Number.parseInt(process.argv[i + 1], 10);
    if (Number.isFinite(p) && p > 0 && p < 65536) return p;
  }
  return 8080;
}

const port = portFromArgs();

const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url || "/", "http://localhost");
    let path = decodeURIComponent(url.pathname);
    if (path === "/") path = "/index.html";
    // Stay inside game/: normalise and reject any path that escapes it.
    // A query string never reaches the filesystem — it is stripped by
    // parsing the URL first, so ?shot=start still serves index.html.
    const file = normalize(join(root, path));
    if (!file.startsWith(root)) {
      res.writeHead(403, { "content-type": "text/plain" });
      res.end("forbidden");
      return;
    }
    const body = await readFile(file);
    res.writeHead(200, { "content-type": TYPES[extname(file)] || "application/octet-stream" });
    res.end(body);
  } catch {
    res.writeHead(404, { "content-type": "text/plain" });
    res.end("not found");
  }
});

server.listen(port, () => {
  console.log(`Riverside Cup at http://localhost:${port}/`);
});
