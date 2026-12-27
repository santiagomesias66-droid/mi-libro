/* Service worker de Nuestra Historia — a propósito MÍNIMO.
   Solo guarda en caché los iconos (para que la app instalada arranque
   rápido). NUNCA guarda páginas ni respuestas de la API: así tus fotos y
   textos siempre vienen frescos de la nube y las actualizaciones de la
   app nunca quedan "atascadas" en una versión vieja.

   Además recibe los AVISOS PUSH (las cartas): los muestra como
   notificación del sistema aunque la app esté cerrada y, al tocarlos,
   abre el libro en la pestaña Personas. */
const CACHE = 'nh-iconos-v5'

/* Textos del aviso en el idioma del navegador (los datos vienen del
   servidor: { from: nombre, url: '...?open=personas', kind: 'letter' }) */
const PUSH_TXT = {
  es: { title: 'Nueva carta', body: '{name} te envió una carta' },
  en: { title: 'New letter', body: '{name} sent you a letter' },
  pt: { title: 'Nova carta', body: '{name} enviou uma carta' },
  fr: { title: 'Nouvelle lettre', body: '{name} t’a envoyé une lettre' },
  it: { title: 'Nuova lettera', body: '{name} ti ha inviato una lettera' },
  de: { title: 'Neuer Brief', body: '{name} hat dir einen Brief geschickt' },
}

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

/* ══ Avisos push (cartas) ══ */
self.addEventListener('push', (event) => {
  let data = {}
  try {
    data = event.data ? event.data.json() : {}
  } catch {}
  const lang = (self.navigator && self.navigator.language) || 'es'
  const d = PUSH_TXT[String(lang).slice(0, 2)] || PUSH_TXT.es
  const name = typeof data.from === 'string' && data.from ? data.from : ''
  const url = typeof data.url === 'string' && data.url ? data.url : '/?open=personas'
  event.waitUntil(
    self.registration.showNotification(d.title, {
      body: d.body.replace('{name}', name),
      icon: '/icons/icon-192.png',
      badge: '/icons/icon-192.png',
      tag: typeof data.tag === 'string' && data.tag ? data.tag : 'nh-carta',
      data: { url },
      vibrate: [90, 60, 90],
    })
  )
})

/* Al tocar la notificación: si el libro ya está abierto, se trae al frente
   y le dice que abra Personas; si no, se abre con ?open=personas */
self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const url =
    (event.notification.data && event.notification.data.url) || '/?open=personas'
  event.waitUntil(
    self.clients
      .matchAll({ type: 'window', includeUncontrolled: true })
      .then((list) => {
        for (const client of list) {
          if (client.url.indexOf(self.location.origin) === 0) {
            client.postMessage({ type: 'nh-open', tab: 'personas' })
            return client.focus()
          }
        }
        return self.clients.openWindow(url)
      })
  )
})
