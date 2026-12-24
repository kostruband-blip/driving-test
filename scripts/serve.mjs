// Minimal static server that behaves like GitHub Pages: files, directory index, 404.html.
import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { createServer } from "node:http";
import { extname, join, normalize, sep } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL(process.env.VITE_SHOW_DRAFTS === "1" ? "../build/drafts/client/" : "../build/client/", import.meta.url));
const base = (process.env.BASE_PATH ?? "/").replace(/\/?$/, "/");
const port = Number(process.env.PORT ?? 4173);
const types = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json",
  ".data": "text/x-script",
  ".webmanifest": "application/manifest+json",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
};

const info = async (path) => stat(path).catch(() => null);

createServer(async (request, response) => {
  const url = new URL(request.url ?? "/", "http://x");
  const pathname = decodeURIComponent(url.pathname);
  let relative = null;
  if (pathname === base.slice(0, -1) || pathname.startsWith(base)) relative = pathname.slice(base.length);
  const target = relative === null ? null : normalize(join(root, relative));
  let file = null;
  if (target && (target + sep).startsWith(root)) {
    const found = await info(target);
    if (found?.isFile()) file = target;
    else if (found?.isDirectory() && (await info(join(target, "index.html")))) {
      // GitHub Pages redirects a directory address to the same address with "/".
      if (!pathname.endsWith("/")) {
        response.writeHead(301, { location: `${url.pathname}/${url.search}` }).end();
        return;
      }
      file = join(target, "index.html");
    }
  }
  const served = file ?? join(root, "404.html");
  response.writeHead(file ? 200 : 404, { "content-type": types[extname(served)] ?? "application/octet-stream" });
  createReadStream(served)
    .on("error", () => response.end())
    .pipe(response);
}).listen(port, "0.0.0.0", () => console.log(`Serving ${root} at http://localhost:${port}${base}`));
