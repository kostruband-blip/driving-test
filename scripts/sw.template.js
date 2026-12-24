/**
 * Keeps the site working without a connection. scripts/postbuild.mjs writes the build into the
 * constants below, so every upload is a new worker with its own cache.
 *
 * What was visited is kept; "Settings → without the internet" fetches the rest of one language,
 * listed in offline-<language>.json. A new version fetches that list again before it takes over.
 */
const VERSION = "__VERSION__";
const SHELL = __SHELL__;
const APP = `gdt-app-${VERSION}`;
const MEDIA = "gdt-media-__MEDIA__";
const base = new URL(self.registration.scope).pathname;
const FALLBACK = `${base}404.html`;

/** A page is one entry, with and without the slash at its end and whatever its query is. */
const keyOf = (path) => (path.length > base.length ? path.replace(/\/$/, "") : path);
const cacheOf = (path) => (path.startsWith(`${base}media/`) ? MEDIA : APP);

/** A redirected response may not answer a navigation, so it is copied without its history. */
async function clean(response) {
  if (!response.redirected) return response;
  return new Response(await response.blob(), { status: response.status, headers: response.headers });
}

async function store(path, response) {
  await (await caches.open(cacheOf(path))).put(keyOf(path), await clean(response));
}

async function fetchAll(files) {
  const queue = [...files];
  const next = async () => {
    for (let file = queue.pop(); file !== undefined; file = queue.pop()) {
      const path = base + file;
      if (await (await caches.open(cacheOf(path))).match(keyOf(path))) continue;
      const response = await fetch(path, { cache: "no-cache" });
      if (!response.ok) throw new Error(`${path}: ${response.status}`);
      await store(path, response);
    }
  };
  await Promise.all(Array.from({ length: 6 }, next));
}

/** Languages that were downloaded with an earlier version. */
async function downloadedLists() {
  const lists = new Set();
  for (const name of await caches.keys()) {
    if (!name.startsWith("gdt-app-")) continue;
    for (const request of await (await caches.open(name)).keys()) {
      const list = /offline-[a-z]+\.json$/.exec(new URL(request.url).pathname);
      if (list) lists.add(list[0]);
    }
  }
  return lists;
}

self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    // "404.html" is a page of its own: it is stored as it is, whatever its status.
    const fallback = await fetch(FALLBACK, { cache: "no-cache" });
    await store(FALLBACK, new Response(await fallback.blob(), { headers: { "content-type": "text/html; charset=utf-8" } }));
    await fetchAll(SHELL);
    for (const list of await downloadedLists()) {
      const response = await fetch(base + list, { cache: "no-cache" });
      if (!response.ok) continue;
      await fetchAll((await response.clone().json()).files);
      await store(base + list, response);
    }
  })());
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    for (const name of await caches.keys()) {
      if (name.startsWith("gdt-") && name !== APP && name !== MEDIA) await caches.delete(name);
    }
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin || !url.pathname.startsWith(base)) return;
  // The page itself fills the cache when the learner downloads everything.
  if (request.cache === "reload" || /\/offline-[a-z]+\.json$/.test(url.pathname)) return;
  // Built files and pictures never change under the same name.
  const lasting = url.pathname.startsWith(`${base}assets/`) || url.pathname.startsWith(`${base}media/`);
  event.respondWith(lasting ? cacheFirst(event, url.pathname) : networkFirst(event, url.pathname));
});

async function saved(path) {
  return (await caches.open(cacheOf(path))).match(keyOf(path));
}

async function fromNetwork(event, path) {
  const response = await fetch(event.request);
  // A full disk must not break the page. Partial answers cannot be stored.
  if (response.status === 200) event.waitUntil(store(path, response.clone()).catch(() => undefined));
  return response;
}

async function cacheFirst(event, path) {
  return (await saved(path)) ?? fromNetwork(event, path);
}

async function networkFirst(event, path) {
  try {
    return await fromNetwork(event, path);
  } catch (error) {
    const copy = (await saved(path)) ?? (event.request.mode === "navigate" ? await saved(FALLBACK) : undefined);
    if (copy) return copy;
    throw error;
  }
}
