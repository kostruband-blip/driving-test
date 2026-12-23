// Prepares build/client for static hosting (GitHub Pages).
import { cp, readFile, rm, writeFile } from "node:fs/promises";

const client = new URL(process.env.VITE_SHOW_DRAFTS === "1" ? "../build/drafts/client/" : "../build/client/", import.meta.url);
const read = (name) => readFile(new URL(name, client), "utf8").catch(() => "");

// Unknown addresses get the single-page fallback, which renders "page not found".
// React Router names it "__spa-fallback.html", or "index.html" when BASE_PATH is set.
let fallback = "";
for (const name of ["__spa-fallback.html", "index.html"]) {
  const html = await read(name);
  if (html.includes('"isSpaMode":true')) fallback ||= html;
}
if (!fallback) throw new Error("postbuild: the single-page fallback is missing");
await writeFile(new URL("404.html", client), fallback);

// With BASE_PATH the pages are written to a subfolder, but the host already serves
// this whole folder under that path, so the pages move up to its root.
const subfolder = (process.env.BASE_PATH ?? "").replace(/^\/+|\/+$/g, "");
if (subfolder) {
  const pages = new URL(`${subfolder}/`, client);
  await cp(pages, client, { recursive: true });
  await rm(pages, { recursive: true });
}

// Keep files that start with "_" from being dropped by Jekyll.
await writeFile(new URL(".nojekyll", client), "");
console.log("postbuild: wrote 404.html and .nojekyll");
