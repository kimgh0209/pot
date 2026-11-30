// 인터넷이 되면 새 버전을 받고, 안 되면 저장해 둔 화면을 보여준다.
const CACHE = "jina-pot";
const LIB = "https://www.gstatic.com/firebasejs/";
const FILES = ["./", "index.html", "manifest.webmanifest", "icon-180.png", "icon-512.png", "app-sync.js", "chii.js", "chii.css", "sync-core.js", "cloud.js",
  ...["app", "auth", "firestore"].map(n => `${LIB}13.4.0/firebase-${n}.js`)];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", e => {
  const url = e.request.url;
  // 우리 파일과 라이브러리만 다룬다. 로그인과 기록 요청은 건드리지 않는다.
  if (e.request.method !== "GET" || (new URL(url).origin !== location.origin && !url.startsWith(LIB))) return;
  e.respondWith(
    fetch(e.request).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); }
      return res;
    }).catch(() => caches.match(e.request, {ignoreSearch: true}).then(r => r || Response.error()))
  );
});
