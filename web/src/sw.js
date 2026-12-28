/*
 * Keeps Bridge open without a connection. The version and the file list are
 * filled in by vite.config.ts from the finished build.
 */
const VERSION = "__VERSION__";
const FILES = __FILES__;
const SHELL = `shell-${VERSION}`;
const KEPT = "chapters-v1";
const base = new URL("./", self.location).pathname;

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(SHELL)
      .then((cache) => cache.addAll(FILES.map((file) => new Request(base + file, { cache: "reload" }))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      for (const name of await caches.keys()) if (name !== SHELL && name !== KEPT) await caches.delete(name);
      await self.clients.claim();
    })(),
  );
});

/** The page asks to keep a chapter's voice clips once the student has opened it. */
self.addEventListener("message", (event) => {
  if (!Array.isArray(event.data?.keep)) return;
  event.waitUntil(
    (async () => {
      const cache = await caches.open(KEPT);
      for (const file of event.data.keep) {
        const url = new URL(base + file, self.location);
        if (url.origin === self.location.origin && !(await cache.match(url))) await cache.add(url).catch(() => undefined);
      }
    })(),
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin || !url.pathname.startsWith(base)) return;
  const path = url.pathname.slice(base.length);
  if (path.startsWith("api/")) {
    // Chapters a student opened stay readable. Nothing from the teacher's desk is ever kept.
    if (/^api\/chapters(\/|$)/.test(path)) event.respondWith(freshOrKept(request, KEPT, 6000));
    return;
  }
  if (request.mode === "navigate") return event.respondWith(freshOrKept(request, SHELL, 4000, base + "index.html"));
  if (path.endsWith(".mp3")) return event.respondWith(clip(request));
  event.respondWith(caches.match(request, { ignoreSearch: true }).then((kept) => kept ?? fetch(request)));
});

async function freshOrKept(request, name, wait, instead) {
  const cache = await caches.open(name);
  const network = fetch(request).then((response) => {
    if (response.ok && !instead) void cache.put(request, response.clone());
    return response;
  });
  const slow = new Promise((_, reject) => setTimeout(reject, wait, new Error("slow")));
  try {
    const response = await Promise.race([network, slow]);
    if (response.ok || response.status < 500) return response;
    throw new Error("server");
  } catch {
    return (await cache.match(instead ?? request)) ?? network;
  }
}

/** Audio players ask for pieces of a file. A kept file has to be cut the same way. */
async function clip(request) {
  const whole = (await caches.match(request.url)) ?? (await fetch(request.url));
  const range = /^bytes=(\d+)-(\d*)$/.exec(request.headers.get("range") ?? "");
  if (!whole.ok || !range) return whole;
  const body = await whole.arrayBuffer();
  const from = Number(range[1]);
  const to = range[2] ? Math.min(Number(range[2]), body.byteLength - 1) : body.byteLength - 1;
  return new Response(body.slice(from, to + 1), {
    status: 206,
    headers: { "Content-Type": "audio/mpeg", "Content-Range": `bytes ${from}-${to}/${body.byteLength}`, "Content-Length": String(to + 1 - from) },
  });
}
