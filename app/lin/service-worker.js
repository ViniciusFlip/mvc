
/* =====================================================
   CACHE OFFLINE — protótipo PIX / GitHub Pages
   Caminho de publicação: /lin/
===================================================== */

const CACHE_NAME = 'pix-prototipo-offline-v2';
const BASE_PATH = '/lin/';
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

    await Promise.all(
      keys
        .filter(key =>
          key.startsWith('pix-prototipo-offline-') &&
          key !== CACHE_NAME
        )
        .map(key => caches.delete(key))
    );

    await self.clients.claim();
  })());
});

/* Armazena a página atual e as imagens */

self.addEventListener('message', event => {
  if (
    !event.data ||
    event.data.type !== 'CACHE_CURRENT_PAGE' ||
    !event.data.url
  ) return;

  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    const pageUrl = new URL(event.data.url, self.location.origin);

    if (
      pageUrl.origin !== self.location.origin ||
      !pageUrl.pathname.startsWith(BASE_PATH)
    ) return;

    const urls = [
      pageUrl.href,
      new URL(BASE_PATH, self.location.origin).href,
      ...IMAGE_FILES.map(file =>
        new URL(file, pageUrl).href
      )
    ];

    await Promise.all(urls.map(async url => {
      try {
        const response = await fetch(url, {
          cache: 'reload'
        });

        if (response.ok && response.type !== 'opaque') {
          await cache.put(url, response.clone());
        }
      } catch (error) {
        // Mantém a cópia já armazenada.
      }
    }));
  })());
});

/* Intercepta as requisições da aplicação */

self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);

  if (
    request.method !== 'GET' ||
    url.origin !== self.location.origin ||
    !url.pathname.startsWith(BASE_PATH)
  ) return;

  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    const cached = await cache.match(request);

    if (cached) {
      fetch(request)
        .then(response => {
          if (response && response.ok) {
            cache.put(request, response.clone());
          }
        })
        .catch(() => {});

      return cached;
    }

    try {
      const response = await fetch(request);

      if (response && response.ok) {
        await cache.put(request, response.clone());
      }

      return response;

    } catch (error) {
      if (request.mode === 'navigate') {
        const fallback = await cache.match(
          new URL(BASE_PATH, self.location.origin).href
        );

        if (fallback) return fallback;
      }

      return new Response(
        'Conteúdo indisponível offline. Acesse o protótipo uma vez com internet.',
        {
          status: 503,
          headers: {
            'Content-Type': 'text/plain; charset=utf-8'
          }
        }
      );
    }
  })());
});
