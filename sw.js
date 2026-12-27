const CACHE = 'hais-v94';
const ASSETS = ['./', './index.html'];
const TALIMNAME = ['./talimname_81mm.pdf', './talimname_106mm.pdf', './talimname_120mm.pdf'];
const KILAVUZ = ['./kilavuz/aydin.jpg', './kilavuz/cal120.jpg', './kilavuz/cekmece.jpg', './kilavuz/defter.jpg', './kilavuz/demet.jpg', './kilavuz/dost.jpg', './kilavuz/gece.jpg', './kilavuz/girdi.jpg', './kilavuz/giris.jpg', './kilavuz/gozet.jpg', './kilavuz/harita.jpg', './kilavuz/konvoy1.jpg', './kilavuz/konvoy2.jpg', './kilavuz/liste.jpg', './kilavuz/metro1.jpg', './kilavuz/metro2.jpg', './kilavuz/polar.jpg', './kilavuz/sis.jpg', './kilavuz/sonuc1.jpg', './kilavuz/sonuc2.jpg', './kilavuz/tanzim1.jpg', './kilavuz/tanzim2.jpg', './kilavuz/teknik.jpg', './kilavuz/ust.jpg', './kilavuz/zaman1.jpg', './kilavuz/zaman2.jpg', './kilavuz/zaman3.jpg'];

self.addEventListener('install', e => {
    e.waitUntil(
        caches.open(CACHE).then(c => c.addAll(ASSETS).then(() => Promise.all(KILAVUZ.concat(TALIMNAME).map(u => c.add(u).catch(() => {}))))).catch(() => {})
    );
    self.skipWaiting();
});

self.addEventListener('activate', e => {
    e.waitUntil(
        caches.keys().then(keys =>
            Promise.all(keys.filter(k => /^hais-v\d+$/.test(k) && k !== CACHE).map(k => caches.delete(k)))
        )
    );
    self.clients.claim();
});

self.addEventListener('fetch', e => {
    if (e.request.method !== 'GET') return;
    var url = new URL(e.request.url);

    // Çevrimdışı uydu karoları — önce önbellek (indirilmiş bölgeler), yoksa ağ
    if (url.hostname.includes('tiles.maps.eox.at')) {
        e.respondWith(
            caches.open('hais-offline-sat').then(c => c.match(e.request)).then(r => r || fetch(e.request).catch(() => new Response('', {status:503})))
        );
        return;
    }

    // Tile ve API istekleri — network first, cache yok (canlı veri)
    if (url.hostname.includes('arcgisonline') ||
        url.hostname.includes('openstreetmap') ||
        url.hostname.includes('opentopomap') ||
        url.hostname.includes('open-elevation') ||
        url.hostname.includes('open-meteo') ||
        url.hostname.includes('opentopodata') ||
        url.hostname.includes('groq.com') ||
        url.hostname.includes('anthropic')) {
        e.respondWith(fetch(e.request).catch(() => new Response('', {status:503})));
        return;
    }

    // Leaflet ve diğer kütüphane CDN'leri (cdnjs/unpkg) — network first, cache'e düş
    if (url.hostname.includes('cdnjs.cloudflare') || url.hostname.includes('unpkg.com')) {
        e.respondWith(
            fetch(e.request).then(res => {
                if (res && res.status === 200) {
                    var copy = res.clone();
                    caches.open(CACHE).then(c => c.put(e.request, copy));
                }
                return res;
            }).catch(() => caches.match(e.request))
        );
        return;
    }

    // Ana doküman (HTML/navigasyon) — network first, ağ yoksa cache'e düş.
    // KRİTİK: cache boşsa (hiç ziyaret edilmemişse) burada da başarısız olur —
    // bu yüzden install aşamasında './' ve './index.html' önceden cache'leniyor.
    if (e.request.mode === 'navigate' ||
        e.request.destination === 'document' ||
        url.pathname.endsWith('/') || url.pathname.endsWith('.html')) {
        e.respondWith(
            fetch(e.request, { cache: 'no-cache' }).then(res => {
                if (res && res.status === 200) {
                    var copy = res.clone();
                    caches.open(CACHE).then(c => c.put(e.request, copy));
                }
                return res;
            }).catch(() =>
                caches.match(e.request)
                    .then(c => c || caches.match('./index.html'))
                    .then(c => c || caches.match('./'))
            )
        );
        return;
    }

    // Diğerleri (statik varlıklar) — cache first
    e.respondWith(
        caches.match(e.request).then(cached => {
            if (cached) return cached;
            return fetch(e.request).then(res => {
                if (res && res.status === 200) {
                    caches.open(CACHE).then(c => c.put(e.request, res.clone()));
                }
                return res;
            }).catch(() => e.request.mode === 'navigate' ? caches.match('./index.html') : Response.error());
        })
    );
});
