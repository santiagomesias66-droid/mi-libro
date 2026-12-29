import type { PageEntry, Settings } from '../page'

/** Copia de lectura de la última carga confirmada. Nunca se utiliza como
 * origen de edición, migración, sincronización ni inicio de sesión. */
export type ReadingCopy = { settings: Settings; entries: PageEntry[]; expires: number; token: string }
const KEY = 'nh:book:read:1'
export const GENERATION = 'nh:book:session'
const TTL = 6 * 60 * 60 * 1000

export function forgetReadingCopy() {
  try { sessionStorage.removeItem(KEY) } catch {}
  try { localStorage.removeItem(GENERATION) } catch {}
}

export function rememberBook(settings: Settings, entries: PageEntry[]) {
  try {
    sessionStorage.removeItem(KEY)
    // Solo queda un identificador aleatorio entre pestañas. Una nueva carga
    // autorizada sustituye la copia anterior, incluso tras cambiar de cuenta.
    const token = crypto.randomUUID()
    localStorage.setItem(GENERATION, token)
    const copy: ReadingCopy = { settings, entries, token, expires: Date.now() + TTL }
    sessionStorage.setItem(KEY, JSON.stringify(copy))
  } catch {
    // Navegación privada, cuota o almacenamiento bloqueado: continuar en línea.
    try { sessionStorage.removeItem(KEY) } catch {}
  }
}

export function readBook(): ReadingCopy | null {
  try {
    const raw = sessionStorage.getItem(KEY)
    if (!raw) return null
    const copy: ReadingCopy = JSON.parse(raw)
    if (copy?.token && copy.token === localStorage.getItem(GENERATION) &&
        Number.isFinite(copy.expires) && copy.expires > Date.now() &&
        Number.isInteger(copy.settings?.totalSheets) && copy.settings.totalSheets > 0 &&
        copy.settings.totalSheets <= 40 && Array.isArray(copy.entries)) return copy
    sessionStorage.removeItem(KEY)
  } catch {}
  return null
}

/** Primera instalación de la PWA: el primer documento ya se descargó
 * cuando el worker obtiene control. Calentar únicamente recursos públicos. */
export function warmReader() {
  if (process.env.NODE_ENV !== 'production' || !('serviceWorker' in navigator)) return
  void navigator.serviceWorker.ready.then(({ active }) => {
    const assets = performance.getEntriesByType('resource').map(r => r.name).filter(name => {
      const u = new URL(name, location.origin)
      return u.origin === location.origin && /^\/(?:_next\/static|marcos|stickers|icons)\//.test(u.pathname)
    })
    active?.postMessage({ type: 'nh-warm-reader', assets })
  }).catch(() => {})
}
