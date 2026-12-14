/* Service worker de Nuestra Historia — a propósito MÍNIMO.
   Solo guarda en caché los iconos (para que la app instalada arranque
   rápido). NUNCA guarda páginas ni respuestas de la API: así tus fotos y
   textos siempre vienen frescos de la nube y las actualizaciones de la
   app nunca quedan "atascadas" en una versión vieja. */
const CACHE = 'nh-iconos-v1'

self.addEventListener('install', () => self.skipWaiting())

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  )
})

self.addEventListener('fetch', (event) => {
  const req = event.request
  if (req.method !== 'GET') return
  const url = new URL(req.url)
  if (url.origin !== self.location.origin) return
  if (!url.pathname.startsWith('/icons/')) return
  event.respondWith(
    caches.open(CACHE).then((cache) =>
      cache.match(req).then(
        (hit) =>
          hit ||
          fetch(req).then((res) => {
            cache.put(req, res.clone())
            return res
          })
      )
    )
  )
})
