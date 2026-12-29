/* Nuestra Historia. Solo se guarda el documento público de arranque y
 * recursos estáticos. /api, fotos privadas y datos autenticados nunca
 * pasan por Cache Storage. Las notificaciones se conservan. */
const CACHE = 'nh-iconos-v5'
const READER = 'nh-reader-v1'
const HOME = new URL('/', self.location.origin).href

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

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys()
    await Promise.all(keys.filter(k => k.startsWith('nh-reader-') && k !== READER).map(k => caches.delete(k)))
    await self.clients.claim()
  })())
})

function isAsset(url) {
  return url.origin === self.location.origin &&
    /^\/(?:_next\/static|marcos|stickers|icons)\//.test(url.pathname)
}

async function asset(request) {
  const url = new URL(request.url)
  const cache = await caches.open(url.pathname.startsWith('/icons/') ? CACHE : READER).catch(() => null)
  const hit = await cache?.match(request).catch(() => null)
  if (hit) return hit
  const res = await fetch(request)
  if (cache && res.ok && !res.redirected && res.status === 200 &&
      !/private|no-store/i.test(res.headers.get('cache-control') || '')) {
    await cache.put(request, res.clone()).catch(() => {})
  }
  return res
}

// Calentar el documento anónimo sin cookies. Nunca guardar una navegación real.
async function warm(assets) {
  const cache = await caches.open(READER)
  const observed = assets.filter(a => {
    try { return typeof a === 'string' && isAsset(new URL(a)) } catch { return false }
  }).slice(0, 160)
  const html = await fetch(HOME, { credentials: 'omit', cache: 'no-cache' })
  if (!html.ok || html.redirected || !html.headers.get('content-type')?.includes('text/html') ||
      /private|no-store/i.test(html.headers.get('cache-control') || '')) return
  // La lista de rendimiento del navegador puede truncarse. Incluir siempre
  // los scripts y estilos de la versión exacta del HTML que se va a guardar.
  const markup = await html.clone().text()
  const required = Array.from(markup.matchAll(/(?:src|href)="(\/_next\/static\/[^"]+\.(?:css|js)(?:\?[^"]*)?)"/g),
    m => new URL(m[1].replaceAll('&amp;', '&'), HOME).href)
  // Confirmar primero el arranque. Una ilustración opcional ausente no
  // debe descartar un documento y todos sus scripts ya descargados.
  const boot = [...new Set(required)]
  for (let i = 0; i < boot.length; i += 6) {
    await Promise.all(boot.slice(i, i + 6).map(async url => {
      const res = await asset(new Request(url, { credentials: 'omit' }))
      if (!res.ok || !(await cache.match(url))) throw Error('static')
    }))
  }
  await cache.put(HOME, html)
  const optional = [...new Set(observed)].filter(url => !boot.includes(url))
  for (let i = 0; i < optional.length; i += 6) {
    await Promise.allSettled(optional.slice(i, i + 6).map(url =>
      asset(new Request(url, { credentials: 'omit' }))))
  }
}

let warming
self.addEventListener('message', event => {
  if (event.data?.type === 'nh-warm-reader' && Array.isArray(event.data.assets)) {
    if (!warming) warming = warm(event.data.assets).catch(() => {}).finally(() => { warming = null })
    event.waitUntil(warming)
  }
})

self.addEventListener('fetch', event => {
  const req = event.request
  if (req.method !== 'GET') return
  const url = new URL(req.url)
  if (url.origin !== self.location.origin) return
  if (req.mode === 'navigate' && url.pathname === '/') {
    event.respondWith(fetch(req).catch(async () => {
      const copy = await (await caches.open(READER)).match(HOME)
      return copy || Response.error()
    }))
  } else if (isAsset(url) && !req.headers.has('range')) {
    event.respondWith(asset(req))
  }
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
