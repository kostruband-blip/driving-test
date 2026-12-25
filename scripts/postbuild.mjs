// Prepares build/client for static hosting (GitHub Pages).
import { createHash } from "node:crypto";
import { cp, readFile, readdir, rm, stat, writeFile } from "node:fs/promises";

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

// The bank is read as plain JSON; the router's own copy of the same data is never asked for.
for (const name of await readdir(new URL("bank/", client))) {
  if (name.endsWith(".json.data")) await rm(new URL(`bank/${name}`, client));
}

// Keep files that start with "_" from being dropped by Jekyll.
await writeFile(new URL(".nojekyll", client), "");

// The worker that keeps the site working without a connection, and what it has to fetch.
const files = (await readdir(client, { recursive: true, withFileTypes: true }))
  .filter((entry) => entry.isFile())
  .map((entry) => `${entry.parentPath ?? entry.path}/${entry.name}`.slice(decodeURIComponent(client.pathname).length).replace(/^\/+/, ""))
  .filter((file) => !/^(offline-.*|sw\.js|\.nojekyll|404\.html|third-party-licenses\.md|.*spa-fallback.*)$/.test(file))
  .sort();
const hash = async (names) => {
  const sum = createHash("sha256");
  for (const name of names) sum.update(name).update(await readFile(new URL(name, client)));
  return sum.digest("hex").slice(0, 12);
};
const media = files.filter((file) => file.startsWith("media/"));
const rest = files.filter((file) => !file.startsWith("media/"));
const caches = { app: `gdt-app-${await hash([...rest, "404.html"])}`, media: `gdt-media-${await hash(media)}` };
const shell = rest.filter((file) => /^assets\/.*\.(js|css|woff2|webp)$/.test(file) || /^[^/]+\.(svg|png|webmanifest)$/.test(file));
const template = await readFile(new URL("sw.template.js", import.meta.url), "utf8");
await writeFile(new URL("sw.js", client), template
  .replace("__VERSION__", caches.app.slice("gdt-app-".length))
  .replace("__MEDIA__", caches.media.slice("gdt-media-".length))
  .replace("__SHELL__", JSON.stringify(shell)));
await writeFile(new URL("offline-caches.json", client), JSON.stringify(caches));

const pageOf = (file) => file.replace(/index\.html$/, "");
const locales = files.map((file) => /^([a-z]{2})\/index\.html$/.exec(file)?.[1]).filter(Boolean);
for (const locale of locales) {
  const wanted = files.filter((file) => {
    if (file.startsWith(`${locale}/`) || file === `${locale}.data`) return true;
    if (file === "index.html" || file.startsWith("media/")) return true;
    // "ua-b.pdr-1.ru.json" is a translation; it belongs to its own language only.
    const translation = /^bank\/.*\.([a-z]{2})\.json$/.exec(file)?.[1];
    return file.startsWith("bank/") && (translation === undefined || translation === locale);
  });
  let bytes = 0;
  for (const file of wanted) bytes += (await stat(new URL(file, client))).size;
  await writeFile(new URL(`offline-${locale}.json`, client), JSON.stringify({ files: wanted.map(pageOf), bytes }));
  console.log(`postbuild: offline copy in "${locale}": ${wanted.length} files, ${(bytes / 1e6).toFixed(1)} MB`);
}
console.log("postbuild: wrote 404.html, .nojekyll and sw.js");
