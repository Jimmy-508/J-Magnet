"use strict";
/* J-Magnet 離線 service worker（GitHub Pages）
   策略：同源 GET stale-while-revalidate —— 先回快取（離線可開、開啟快），
   背景再抓新版更新快取，下次開啟就是新版（線上自動更新）。
   改版時把 CACHE 版本號 +1，activate 會清掉舊 cache。 */
var CACHE = "j-magnet-v5";
var CORE = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./icon.svg"
];

self.addEventListener("install", function (event) {
  event.waitUntil(
    caches.open(CACHE)
      .then(function (cache) { return cache.addAll(CORE); })
      .then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener("activate", function (event) {
  event.waitUntil(
    caches.keys()
      .then(function (keys) {
        return Promise.all(keys.map(function (key) {
          return key === CACHE ? null : caches.delete(key);
        }));
      })
      .then(function () { return self.clients.claim(); })
  );
});

self.addEventListener("fetch", function (event) {
  var req = event.request;
  if (req.method !== "GET") return;
  var url = new URL(req.url);
  if (url.origin !== self.location.origin) return; /* 跨源（字型等）不攔截 */
  event.respondWith(
    caches.open(CACHE).then(function (cache) {
      return cache.match(req, { ignoreSearch: true }).then(function (cached) {
        var network = fetch(req).then(function (res) {
          if (res && res.ok) cache.put(req, res.clone());
          return res;
        }).catch(function () {
          if (cached) return cached;
          if (req.mode === "navigate") return cache.match("./index.html");
          throw new Error("offline and not cached: " + req.url);
        });
        if (cached) {
          event.waitUntil(network.catch(function () { /* 離線背景更新失敗忽略 */ }));
          return cached;
        }
        return network;
      });
    })
  );
});
