/* =====================================================
   CACHE OFFLINE — protótipo PIX / GitHub Pages
   Armazena o HTML publicado e as imagens usadas no recibo.
===================================================== */
const CACHE_NAME = 'pix-prototipo-offline-v1';
const IMAGE_FILES = ['lg.png', 'lgw.png'];

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    await caches.open(CACHE_NAME);
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key.startsWith('pix-prototipo-offline-') && key !== CACHE_NAME).map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('message', event => {
  if (!event.data || event.data.type !== 'CACHE_CURRENT_PAGE' || !event.data.url) return;
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    const pageUrl = new URL(event.data.url, self.location.origin);
    if (pageUrl.origin !== self.location.origin) return;

    const urls = [pageUrl.href, ...IMAGE_FILES.map(file => new URL(file, pageUrl).href)];
    await Promise.all(urls.map(async url => {
      try {
        const response = await fetch(url, { cache: 'reload' });
        if (response.ok && response.type !== 'opaque') await cache.put(url, response.clone());
      } catch (error) {
        // Se já existir uma cópia em cache, ela permanece disponível.
      }
    }));
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;

  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    const cached = await cache.match(request, { ignoreSearch: false });
    if (cached) {
      // Atualiza em segundo plano quando houver internet.
      fetch(request).then(response => {
        if (response && response.ok) cache.put(request, response.clone());
      }).catch(() => {});
      return cached;
    }

    try {
      const response = await fetch(request);
      if (response && response.ok) await cache.put(request, response.clone());
      return response;
    } catch (error) {
      // Permite abrir a página inicial armazenada quando estiver sem rede.
      const fallback = await cache.match(new URL('./', self.registration.scope).href);
      if (fallback && request.mode === 'navigate') return fallback;
      return new Response('Conteúdo indisponível offline. Abra o protótipo uma vez com internet para armazená-lo.', {
        status: 503,
        headers: { 'Content-Type': 'text/plain; charset=utf-8' }
      });
    }
  })());
});
