// SabPost service worker: makes the app open offline and receives videos shared from other apps.
var CACHE = "sabpost-app-v2";
var SHELL = ["app.html", "app.css", "app.js", "manifest.webmanifest", "app-icon-192.png", "app-icon-512.png"];

self.addEventListener("install", function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(SHELL); }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener("activate", function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

function saveShared(data) {
  return new Promise(function (resolve) {
    var req = indexedDB.open("sabpost", 1);
    req.onupgradeneeded = function () { req.result.createObjectStore("shared"); };
    req.onsuccess = function () {
      var tx = req.result.transaction("shared", "readwrite");
      tx.objectStore("shared").put(data, "last");
      tx.oncomplete = resolve; tx.onerror = resolve;
    };
    req.onerror = resolve;
  });
}

self.addEventListener("fetch", function (e) {
  var url = new URL(e.request.url);
  if (url.origin !== location.origin) return;

  // Android share sheet -> SabPost
  if (e.request.method === "POST" && url.pathname.endsWith("/share-target")) {
    e.respondWith((async function () {
      try {
        var form = await e.request.formData();
        var file = form.get("video");
        var text = [form.get("title"), form.get("text"), form.get("url")].filter(Boolean).join("\n");
        await saveShared({ file: file && file.size ? file : null, text: text });
      } catch (err) {}
      return Response.redirect("app.html?shared=1", 303);
    })());
    return;
  }

  if (e.request.method !== "GET") return;

  // App files: use the network when online (always fresh), the saved copy when offline.
  var path = url.pathname.split("/").pop();
  if (SHELL.indexOf(path) !== -1 || /app-icon-/.test(url.pathname)) {
    e.respondWith(fetch(e.request).then(function (res) {
      var copy = res.clone();
      caches.open(CACHE).then(function (c) { c.put(e.request, copy); });
      return res;
    }).catch(function () {
      return caches.match(e.request, { ignoreSearch: true });
    }));
  }
});
