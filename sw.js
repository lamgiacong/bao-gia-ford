// Lưu sẵn các file của app để mở được cả khi không có mạng.
// Mỗi lần sửa app, tăng số phiên bản để điện thoại tải bản mới.
const CACHE = 'baogiaford-v11';
const FILES = [
  './', 'index.html', 'manifest.webmanifest', 'css/app.css',
  'js/app.js', 'js/util.js', 'js/data.js', 'js/calc.js', 'js/parse.js', 'js/store.js', 'js/version.js', 'js/i18n.js',
  'js/quote-render.js', 'js/export.js', 'js/boss.js', 'js/pdf.js', 'js/ui-quote.js', 'js/ui-policy.js', 'js/ui-loan.js', 'js/ui-data.js', 'js/ui-history.js', 'js/money-input.js',
  'js/vendor/html2canvas.min.js', 'assets/logo-bacninh.jpg', 'assets/logo-longbien.png', 'assets/cars/transit-trend.jpg', 'assets/cars/transit-premium.jpg', 'assets/cars/transit-premium18.jpg',
  'icons/apple-touch-icon.png', 'icons/icon-192.png', 'icons/icon-512.png',
];
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
// Có mạng thì lấy bản mới nhất, mất mạng thì dùng bản đã lưu
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  e.respondWith(
    // cache: 'no-cache' để không lấy nhầm file cũ trong bộ nhớ đệm của trình duyệt
    fetch(e.request.mode === 'navigate' ? e.request.url : e.request, { cache: 'no-cache' })
      .then((res) => {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(e.request, copy));
        return res;
      })
      .catch(() => caches.match(e.request, { ignoreSearch: true }))
  );
});
