// Lets the SeizureNote web version open without a signal. It only stores the app's own files;
// the diary itself stays in the page's storage and never passes through here.
var ASKED = new URL(self.location.href).searchParams.get("build");
var BUILD = ASKED === "old" || ASKED === "oldest" ? ASKED : "new";
var CACHE = "seizurenote-" + BUILD + "-20261231044346";

self.addEventListener("install", function (event) {
  event.waitUntil(
    fetch(BUILD + "/precache.json", { cache: "no-store" })
      .then(function (res) { return res.json(); })
      .then(function (files) {
        return caches.open(CACHE).then(function (cache) {
          return cache.addAll(["./"].concat(files.map(function (f) { return BUILD + "/" + f; })));
        });
      })
  );
});

// A new version takes over the next time SeizureNote is opened, not while a page is still loading
// files from the old one; clearing the old files mid-load is what left the screen blank.
self.addEventListener("activate", function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) { return k.indexOf("seizurenote-") === 0 && k !== CACHE; }).map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener("fetch", function (event) {
  var req = event.request;
  if (req.method !== "GET" || new URL(req.url).origin !== self.location.origin) return;
  if (req.mode === "navigate") {
    // Pages: the newest copy when online, the saved copy when not.
    event.respondWith(
      fetch(req).then(function (res) {
        var copy = res.clone();
        caches.open(CACHE).then(function (cache) { cache.put(req, copy); });
        return res;
      }).catch(function () {
        return caches.match(req, { ignoreSearch: true }).then(function (hit) { return hit || caches.match(BUILD + "/index.html"); });
      })
    );
    return;
  }
  // App files never change once published (their names change instead), so the saved copy is used first.
  event.respondWith(
    caches.match(req).then(function (hit) {
      return hit || fetch(req).then(function (res) {
        if (res.ok) { var copy = res.clone(); caches.open(CACHE).then(function (cache) { cache.put(req, copy); }); }
        return res;
      });
    })
  );
});
