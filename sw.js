/* Keeps the app fast and usable on weak internet. Pictures never change (named by content), so they come from the phone; code and data come from the network first. */
var C = 'tuwaiq-v1';
self.addEventListener('install', function (e) { self.skipWaiting(); e.waitUntil(caches.open(C).then(function (c) { return c.addAll(['./', 'app.js', 'data.json', 'ar.woff2', 'la.woff2', 'icon.png', 'manifest.json']); })); });
self.addEventListener('activate', function (e) { e.waitUntil(caches.keys().then(function (k) { return Promise.all(k.filter(function (x) { return x !== C; }).map(function (x) { return caches.delete(x); })); }).then(function () { return self.clients.claim(); })); });
self.addEventListener('fetch', function (e) {
  var u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin || /\.mp4$/.test(u.pathname)) return;
  var fixed = /\/i\/|\.woff2$|icon\.png$/.test(u.pathname), key = e.request.mode === 'navigate' ? './' : e.request;
  function net() { return fetch(e.request).then(function (r) { if (r.status === 200) { var k = r.clone(); caches.open(C).then(function (c) { c.put(key, k); }); } return r; }); }
  function kept() { return caches.match(key); }
  if (fixed) { e.respondWith(kept().then(function (r) { return r || net(); })); return; }
  e.respondWith(new Promise(function (ok, no) {
    var t = setTimeout(function () { kept().then(function (r) { if (r) ok(r); }); }, 3500);
    net().then(function (r) { clearTimeout(t); ok(r); }, function (x) { clearTimeout(t); kept().then(function (r) { r ? ok(r) : no(x); }); });
  }));
});
