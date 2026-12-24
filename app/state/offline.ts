import { useCallback, useEffect, useState } from "react";

import type { Locale } from "~/i18n/index";

const BASE = import.meta.env.BASE_URL;

/** The worker exists only in the built site (scripts/sw.template.js). */
export function registerOffline(): void {
  if (!import.meta.env.PROD || !("serviceWorker" in navigator)) return;
  navigator.serviceWorker.register(`${BASE}sw.js`).catch(() => undefined);
}

export type OfflineStatus = "checking" | "unsupported" | "none" | "loading" | "ready" | "failed";

interface OfflineList {
  files: string[];
  bytes: number;
}

const listPath = (locale: Locale) => `${BASE}offline-${locale}.json`;
/** The worker looks pages up without the slash at the end. */
const keyOf = (path: string) => (path.length > BASE.length ? path.replace(/\/$/, "") : path);

/** The names of the worker's caches are known only once it has opened them. */
async function openCaches() {
  await navigator.serviceWorker.ready;
  const names = await caches.keys();
  const app = names.filter((name) => name.startsWith("gdt-app-"));
  const media = (await (await fetch(`${BASE}offline-caches.json`, { cache: "reload" })).json()) as { app: string; media: string };
  // Another version is waiting for its turn: its files would not fit this one.
  if (!app.includes(media.app)) throw new Error("the worker is being updated");
  return { app: await caches.open(media.app), media: await caches.open(media.media) };
}

async function isDownloaded(locale: Locale): Promise<boolean> {
  return (await caches.match(listPath(locale))) !== undefined;
}

/** The whole site in one language on this device: pages, questions, explanations and pictures. */
export function useOffline(locale: Locale) {
  const [status, setStatus] = useState<OfflineStatus>("checking");
  const [share, setShare] = useState(0);
  const [megabytes, setMegabytes] = useState<number | null>(null);

  useEffect(() => {
    let active = true;
    const check = async () => {
      if (!import.meta.env.PROD || !("serviceWorker" in navigator) || !("caches" in window)) return "unsupported";
      if (await isDownloaded(locale)) return "ready";
      const response = await fetch(listPath(locale));
      if (response.ok && active) setMegabytes(Math.ceil(((await response.json()) as OfflineList).bytes / 1e6));
      return "none";
    };
    check().catch(() => "none" as const).then((next) => { if (active) setStatus(next); });
    return () => { active = false; };
  }, [locale]);

  const download = useCallback(async () => {
    setStatus("loading");
    setShare(0);
    try {
      const target = await openCaches();
      const response = await fetch(listPath(locale), { cache: "reload" });
      if (!response.ok) throw new Error(`${response.status}`);
      const { files } = (await response.clone().json()) as OfflineList;
      const queue = [...files];
      const next = async () => {
        for (let file = queue.pop(); file !== undefined; file = queue.pop()) {
          const path = BASE + file;
          const cache = file.startsWith("media/") ? target.media : target.app;
          if (!(file.startsWith("media/") && (await cache.match(path)))) {
            const answer = await fetch(path, { cache: "reload" });
            if (!answer.ok) throw new Error(`${path}: ${answer.status}`);
            await cache.put(keyOf(path), answer.redirected ? new Response(await answer.blob(), { headers: answer.headers }) : answer);
          }
          setShare(1 - queue.length / files.length);
        }
      };
      await Promise.all(Array.from({ length: 6 }, next));
      // The list goes last: it says that everything before it is there.
      await target.app.put(listPath(locale), response);
      await navigator.storage?.persist?.().catch(() => false);
      setStatus("ready");
    } catch {
      setStatus("failed");
    }
  }, [locale]);

  const remove = useCallback(async () => {
    for (const name of await caches.keys()) {
      if (!name.startsWith("gdt-app-")) continue;
      const cache = await caches.open(name);
      await cache.delete(listPath(locale));
      for (const request of await cache.keys()) {
        if (new URL(request.url).pathname.startsWith(`${BASE}${locale}`)) await cache.delete(request);
      }
    }
    const others = (await Promise.all((await caches.keys()).map(async (name) => (await caches.open(name)).keys()))).flat();
    if (!others.some((request) => /\/offline-[a-z]+\.json$/.test(new URL(request.url).pathname))) {
      for (const name of await caches.keys()) if (name.startsWith("gdt-media-")) await caches.delete(name);
    }
    setStatus("none");
  }, [locale]);

  return { status, share, megabytes, download, remove };
}
