// Only cache static dependencies of the homepage. Keep HTML and project data on the network.
// Increment this version when changing an unversioned asset below.
const prefix = 'portfolio-hero:' + self.registration.scope + ':';
const version = prefix + '3';
let storage;
function openCache() {
  if (!storage) storage = caches.open(version).catch(error => { storage = null; throw error; });
  return storage;
}
const assets = new Set([
  'art/sky.jpg', 'art/italic.woff2', 'assets/inter.woff2',
  'vendor/three.min.js', 'vendor/fog.min.js', 'vendor/gsap.min.js',
  'vendor/Flip.min.js', 'vendor/ScrollTrigger.min.js', 'vendor/SplitText.min.js',
  'vendor/lenis.min.js', 'vendor/lenis.css',
  'sailplane.css', 'sailplane.js?v=5', 'hero-fog.js?v=air3',
  'portfolio.css?v=read1', 'portfolio.js?v=read1'
].map(path => new URL(path, self.registration.scope).href));

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await openCache();
    // Reuse the HTTP cache populated by the first visit, after the page has loaded.
    await Promise.allSettled([...assets].map(async url => {
      const response = await fetch(url, {cache:'force-cache'});
      if (response.ok && !response.redirected) await cache.put(url, response);
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k.startsWith(prefix) && k !== version).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET' || request.mode === 'navigate' || !assets.has(request.url) ||
      request.headers.has('range') || ['reload','no-store','no-cache'].includes(request.cache)) return;
  event.respondWith((async () => {
    const cache = await openCache().catch(() => null);
    if (!cache) return fetch(request);
    const hit = await cache.match(request.url).catch(() => null);
    if (hit) return hit;
    const response = await fetch(request);
    if (response.ok && !response.redirected) {
      await cache.put(request.url, response.clone()).catch(() => {});
    }
    return response;
  })());
});
