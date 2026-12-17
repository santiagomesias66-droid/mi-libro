/* ═══════════════════════════════════════════════════════════════════════════
   SERVIDOR DEL LIBRO — TODO EN UN ARCHIVO (app/api/[...path]/route.ts)

   Aquí vive TODO lo que corre en el servidor: la base de datos y las
   7 operaciones que usa el libro. Tú no tienes que llamar a ninguna:
   la propia web las usa sola al pulsar los botones.

     GET    /api/state          → trae todo el libro (ajustes + páginas)
     POST   /api/entries        → agrega un elemento a una página
     PATCH  /api/entries/<id>   → mueve/edita un elemento
     DELETE /api/entries/<id>   → borra un elemento
     PATCH  /api/settings       → guarda título, nombres y fecha
     POST   /api/sheets         → agrega/quita hojas (máximo 40)
     POST   /api/upload         → recibe una foto y la guarda
     GET    /api/photos/<id>    → sirve una foto guardada

   CUENTAS (el registro):
     POST   /api/auth/register  → crear cuenta (usuario + contraseña)
     POST   /api/auth/login     → entrar
     POST   /api/auth/logout    → salir
     POST   /api/auth/invite    → genera otro código de pareja
     POST   /api/auth/group-close → cierra el grupo (el código deja de valer)
     POST   /api/auth/link      → unirse al libro con un código (pareja/grupo)
     POST   /api/auth/delete-account → borrar mi cuenta (página /borrar-datos)
     GET    /api/auth/providers → ¿qué plataformas hay activas?
     GET    /api/auth/oauth/google|apple|facebook → ir a la plataforma
     GET/POST /api/auth/callback/<plataforma>     → volver con la cuenta

   DÓNDE SE GUARDA TODO:
   - MODO NUBE (el de Vercel): si defines las variables TURSO_DATABASE_URL
     y TURSO_AUTH_TOKEN, todo vive en tu base de datos de Turso Cloud
     (textos, páginas Y fotos). Así sobrevive a cualquier redespliegue.
   - MODO LOCAL (para probar en tu PC): si no hay variables, usa un
     archivo SQLite en db/libro.db. No hay que configurar nada.

   La primera vez que la base está vacía se siembra sola con el contenido
   inicial del libro (los textos de bienvenida).
   ═══════════════════════════════════════════════════════════════════════════ */

import { NextResponse } from 'next/server'
import { randomUUID, randomBytes, scryptSync, timingSafeEqual, createSign } from 'crypto'
import fs from 'fs'
import path from 'path'
import type { InValue } from '@libsql/client'

export const dynamic = 'force-dynamic'

/* ═══════════════════════════════════════════════════════════════════════════
   CAPA DE DATOS (Turso Cloud o SQLite local, con la misma interfaz)
   ═══════════════════════════════════════════════════════════════════════════ */

type Row = Record<string, unknown>

interface SqlDriver {
  all(sql: string, args?: unknown[]): Promise<Row[]>
  run(sql: string, args?: unknown[]): Promise<{ lastId: number; changes: number }>
}

/* Convierte valores JS a lo que SQLite acepta: fechas → epoch ms, undefined → null */
type SqlValue = null | number | bigint | string | Uint8Array

function toArg(v: unknown): SqlValue {
  if (v instanceof Date) return v.getTime()
  if (v === undefined || v === null) return null
  if (typeof v === 'number' || typeof v === 'bigint' || typeof v === 'string') return v
  if (v instanceof Uint8Array) return v
  return String(v)
}

/* ---------- Driver remoto: Turso Cloud vía @libsql/client ---------- */

async function createRemoteDriver(url: string, authToken?: string): Promise<SqlDriver> {
  const { createClient } = await import('@libsql/client')
  const client = createClient({ url, authToken })
  return {
    async all(sql, args = []) {
      const rs = await client.execute({ sql, args: args.map(toArg) as InValue[] })
      return rs.rows.map(r => ({ ...r }) as Row)
    },
    async run(sql, args = []) {
      const rs = await client.execute({ sql, args: args.map(toArg) as InValue[] })
      return { lastId: Number(rs.lastInsertRowid), changes: Number(rs.rowsAffected) }
    },
  }
}

/* ---------- Driver local: node:sqlite contra archivo (tu PC) ---------- */

function resolveDbFile(): string {
  const url = process.env.DATABASE_URL
  const file =
    url && url.startsWith('file:')
      ? url.slice('file:'.length)
      : path.join(process.env.DATA_DIR || path.join(process.cwd(), 'db'), 'libro.db')

  /* Si ya existe una base con contenido (desarrollo), se reutiliza */
  if (!fs.existsSync(file)) {
    fs.mkdirSync(path.dirname(file), { recursive: true })
    const src = path.join(process.cwd(), 'db', 'custom.db')
    if (fs.existsSync(src)) {
      try {
        fs.copyFileSync(src, file)
        console.log('[db] base de datos creada desde db/custom.db')
      } catch (e) {
        console.error('[db] no se pudo sembrar la base:', e)
      }
    }
  }
  return file
}

async function createLocalDriver(): Promise<SqlDriver> {
  const { DatabaseSync } = await import('node:sqlite')
  const db = new DatabaseSync(resolveDbFile())
  return {
    async all(sql, args = []) {
      return db.prepare(sql).all(...(args.map(toArg) as SqlValue[])) as Row[]
    },
    async run(sql, args = []) {
      const info = db.prepare(sql).run(...(args.map(toArg) as SqlValue[]))
      return { lastId: Number(info.lastInsertRowid), changes: Number(info.changes) }
    },
  }
}

/* ---------- Inicialización: crea tablas y siembra el contenido inicial ---------- */

let driverPromise: Promise<SqlDriver> | null = null

function getDriver(): Promise<SqlDriver> {
  if (!driverPromise) driverPromise = initDriver()
  return driverPromise
}

async function initDriver(): Promise<SqlDriver> {
  const tursoUrl = process.env.TURSO_DATABASE_URL
  const d = tursoUrl
    ? await createRemoteDriver(tursoUrl, process.env.TURSO_AUTH_TOKEN)
    : await createLocalDriver()
  console.log(`[db] modo de almacenamiento: ${tursoUrl ? 'Turso Cloud (remoto)' : 'SQLite local (archivo)'}`)

  await d.run(
    `CREATE TABLE IF NOT EXISTS Settings (
      id INTEGER PRIMARY KEY,
      title TEXT NOT NULL DEFAULT 'Nuestra Historia',
      name1 TEXT NOT NULL DEFAULT 'Mi amor',
      name2 TEXT NOT NULL DEFAULT 'Yo',
      startDate INTEGER NOT NULL,
      totalSheets INTEGER NOT NULL DEFAULT 3
    )`
  )
  await d.run(
    `CREATE TABLE IF NOT EXISTS PageEntry (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      pageNum INTEGER NOT NULL,
      type TEXT NOT NULL,
      content TEXT NOT NULL DEFAULT '',
      x REAL NOT NULL DEFAULT 50,
      y REAL NOT NULL DEFAULT 50,
      width REAL NOT NULL DEFAULT 50,
      rotation REAL NOT NULL DEFAULT 0,
      size REAL NOT NULL DEFAULT 4,
      color TEXT NOT NULL DEFAULT 'ink',
      createdAt INTEGER NOT NULL
    )`
  )
  /* Fotos guardadas como BLOB dentro de la propia base (sobreviven a los
     redespliegues en serverless porque viajan con la base de datos) */
  await d.run(
    `CREATE TABLE IF NOT EXISTS Photo (
      id TEXT PRIMARY KEY,
      mime TEXT NOT NULL,
      data BLOB NOT NULL,
      createdAt INTEGER NOT NULL
    )`
  )
  await seedIfEmpty(d)
  await ensureAuthTables(d)
  return d
}

/* ═══════════════════════════════════════════════════════════════════════════
   CUENTAS Y PAREJAS (el registro)

   Cada pareja tiene su LIBRO: sus elementos, fotos y ajustes llevan la
   columna bookId. Nadie ve el libro de otra pareja: todas las lecturas y
   escrituras llegan aquí con la sesión de la cuenta y se filtran por su
   bookId. El libro «legado» (el que ya existía con fotos) es el book 1 y
   lo reclama la PRIMERA cuenta que se registra sin código de pareja.

   - AppUser  : una cuenta por persona (usuario + contraseña + bookId)
   - Session  : el «recuerdame» (token en cookie httpOnly, 30 días)
   - Book     : el libro de una pareja + su código de invitación
   ═══════════════════════════════════════════════════════════════════════════ */

/* SQLite no tiene «ADD COLUMN IF NOT EXISTS»: se intenta y se ignora si ya está */
async function ensureColumn(d: SqlDriver, table: string, def: string): Promise<void> {
  try {
    await d.run(`ALTER TABLE ${table} ADD COLUMN ${def}`)
  } catch {
    /* la columna ya existía: normal */
  }
}

async function ensureAuthTables(d: SqlDriver): Promise<void> {
  await d.run(
    `CREATE TABLE IF NOT EXISTS AppUser (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT UNIQUE NOT NULL,
      passHash TEXT NOT NULL,
      displayName TEXT NOT NULL,
      bookId INTEGER NOT NULL,
      createdAt INTEGER NOT NULL
    )`
  )
  /* Columnas del ingreso con Google / Apple / Facebook:
     provider  → 'google' | 'apple' | 'facebook' ('' = cuenta con contraseña)
     providerId→ el número/ID que da la plataforma para esa persona
     email     → el correo de la plataforma (también se usa como username) */
  await ensureColumn(d, 'AppUser', 'provider TEXT NOT NULL DEFAULT \'\'')
  await ensureColumn(d, 'AppUser', 'providerId TEXT NOT NULL DEFAULT \'\'')
  await ensureColumn(d, 'AppUser', 'email TEXT NOT NULL DEFAULT \'\'')
  await d.run(
    `CREATE TABLE IF NOT EXISTS Session (
      token TEXT PRIMARY KEY,
      userId INTEGER NOT NULL,
      createdAt INTEGER NOT NULL,
      expiresAt INTEGER NOT NULL
    )`
  )
  await d.run(
    `CREATE TABLE IF NOT EXISTS Book (
      id INTEGER PRIMARY KEY,
      inviteCode TEXT UNIQUE,
      ownerId INTEGER,
      createdAt INTEGER NOT NULL
    )`
  )
  /* El libro al que pertenece cada elemento y cada foto (las viejas quedan
     como bookId 1 = el libro legado, el primero) */
  await ensureColumn(d, 'PageEntry', 'bookId INTEGER NOT NULL DEFAULT 1')
  await ensureColumn(d, 'Photo', 'bookId INTEGER NOT NULL DEFAULT 1')
  /* Fuente de los textos, paleta y fondo del libro, monedas de los juegos */
  await ensureColumn(d, 'PageEntry', "font TEXT NOT NULL DEFAULT ''")
  await ensureColumn(d, 'AppUser', 'coins INTEGER NOT NULL DEFAULT 0')
  await ensureColumn(d, 'Settings', "palette TEXT NOT NULL DEFAULT 'rosa'")
  await ensureColumn(d, 'Settings', "bgStyle TEXT NOT NULL DEFAULT 'estrellas'")
  /* Icono de la app que se ve en el celular ('libro' | 'manos') */
  await ensureColumn(d, 'Settings', "iconTheme TEXT NOT NULL DEFAULT 'libro'")
  /* Puntajes de los minijuegos y stickers comprados en la tienda */
  await d.run(
    `CREATE TABLE IF NOT EXISTS Score (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      userId INTEGER NOT NULL,
      game TEXT NOT NULL,
      score INTEGER NOT NULL,
      createdAt INTEGER NOT NULL
    )`
  )
  await d.run(
    `CREATE TABLE IF NOT EXISTS OwnedItem (
      userId INTEGER NOT NULL,
      itemId TEXT NOT NULL,
      createdAt INTEGER NOT NULL,
      PRIMARY KEY (userId, itemId)
    )`
  )
  /* Chat del libro (pestaña Personas): mensajes cortos entre los miembros */
  await d.run(
    `CREATE TABLE IF NOT EXISTS ChatMsg (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      bookId INTEGER NOT NULL,
      userId INTEGER NOT NULL,
      name TEXT NOT NULL,
      text TEXT NOT NULL,
      createdAt INTEGER NOT NULL
    )`
  )
  /* Grupos de amigos: 1 = el libro acepta más miembros (el código se ve);
     al llegar a 4 o al cerrar el grupo vuelve a 0 (el código se esconde) */
  await ensureColumn(d, 'Book', 'groupOpen INTEGER NOT NULL DEFAULT 0')
}

/* ---------- Contraseñas: scrypt con sal aleatoria ----------
   Formato guardado: "s1$<sal>$<hash>". Nunca se guarda la contraseña
   en claro; comparación en tiempo constante. */
function hashPassword(password: string): string {
  const salt = randomBytes(16).toString('hex')
  const hash = scryptSync(password, salt, 64).toString('hex')
  return `s1$${salt}$${hash}`
}

function verifyPassword(password: string, stored: string): boolean {
  const parts = stored.split('$')
  if (parts.length !== 3 || parts[0] !== 's1') return false
  try {
    const expected = Buffer.from(parts[2], 'hex')
    const got = scryptSync(password, parts[1], 64)
    return expected.length === got.length && timingSafeEqual(expected, got)
  } catch {
    return false
  }
}

/* ---------- Sesiones en cookie httpOnly ---------- */

const COOKIE = 'libro-sesion'
const SESSION_MS = 30 * 24 * 3600 * 1000 // 30 días

function parseCookies(req: Request): Record<string, string> {
  const out: Record<string, string> = {}
  const raw = req.headers.get('cookie') ?? ''
  for (const part of raw.split(';')) {
    const i = part.indexOf('=')
    if (i > 0) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim())
  }
  return out
}

function isHttps(req: Request): boolean {
  if (req.headers.get('x-forwarded-proto') === 'https') return true
  try {
    return new URL(req.url).protocol === 'https:'
  } catch {
    return false
  }
}

interface SessionUser {
  id: number
  username: string
  displayName: string
  bookId: number
}

/* ¿Quién llama? Lee la cookie, busca la sesión vigente y devuelve la cuenta.
   De paso borra sesiones vencidas (limpieza perezosa). */
async function getSessionUser(req: Request): Promise<SessionUser | null> {
  const token = parseCookies(req)[COOKIE]
  if (!token || !/^[0-9a-f]{64}$/.test(token)) return null
  const d = await getDriver()
  const now = Date.now()
  const rows = await d.all(
    'SELECT u.id, u.username, u.displayName, u.bookId, s.expiresAt FROM Session s JOIN AppUser u ON u.id = s.userId WHERE s.token = ?',
    [token]
  )
  const row = rows[0]
  if (!row) return null
  if (Number(row.expiresAt) < now) {
    await d.run('DELETE FROM Session WHERE token = ?', [token])
    return null
  }
  return {
    id: Number(row.id),
    username: str(row.username, ''),
    displayName: str(row.displayName, ''),
    bookId: Number(row.bookId),
  }
}

async function createSession(userId: number, req: Request): Promise<NextResponse> {
  const d = await getDriver()
  const token = randomBytes(32).toString('hex')
  const now = Date.now()
  await d.run('DELETE FROM Session WHERE expiresAt < ?', [now]) // limpieza
  await d.run('INSERT INTO Session (token, userId, createdAt, expiresAt) VALUES (?, ?, ?, ?)', [
    token,
    userId,
    now,
    now + SESSION_MS,
  ])
  const res = NextResponse.json({ ok: true })
  res.cookies.set(COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: isHttps(req),
    path: '/',
    maxAge: SESSION_MS / 1000,
  })
  return res
}

/* Respuesta de redirección que ya deja la sesión iniciada (la usan las
   cuentas de Google / Apple / Facebook al volver de la plataforma) */
async function sessionRedirect(userId: number, req: Request): Promise<NextResponse> {
  const d = await getDriver()
  const token = randomBytes(32).toString('hex')
  const now = Date.now()
  await d.run('DELETE FROM Session WHERE expiresAt < ?', [now])
  await d.run('INSERT INTO Session (token, userId, createdAt, expiresAt) VALUES (?, ?, ?, ?)', [
    token,
    userId,
    now,
    now + SESSION_MS,
  ])
  const res = NextResponse.redirect(new URL('/', getOrigin(req)))
  res.cookies.set(COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: isHttps(req),
    path: '/',
    maxAge: SESSION_MS / 1000,
  })
  return res
}

/* ---------- Límite de intentos de entrada (anti fuerza bruta) ----------
   8 intentos por usuario+IP cada 15 minutos, en memoria. */
const loginTries = new Map<string, { n: number; until: number }>()

function loginBlocked(key: string): number {
  const t = loginTries.get(key)
  if (!t) return 0
  if (Date.now() > t.until) {
    loginTries.delete(key)
    return 0
  }
  return t.n
}

function registerTry(key: string): void {
  const t = loginTries.get(key)
  const now = Date.now()
  if (!t || now > t.until) loginTries.set(key, { n: 1, until: now + 15 * 60 * 1000 })
  else t.n += 1
}

/* ---------- Códigos de invitación (sin letras ambiguas) ---------- */
const CODE_ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'

function newInviteCode(): string {
  const bytes = randomBytes(8)
  let s = ''
  for (let i = 0; i < 8; i++) s += CODE_ABC[bytes[i] % CODE_ABC.length]
  return s
}

function normCode(v: unknown): string {
  return typeof v === 'string' ? v.trim().toUpperCase() : ''
}

/* Miembros actuales de un libro */
async function bookMembers(d: SqlDriver, bookId: number): Promise<Row[]> {
  return d.all('SELECT id, username, displayName, createdAt FROM AppUser WHERE bookId = ? ORDER BY id ASC', [bookId])
}

/* ═══════════════════════════════════════════════════════════════════════════
   INGRESO CON GOOGLE · APPLE · FACEBOOK (OAuth 2.0, todo aquí mismo)

   CÓMO FUNCIONA:
   1. El navegador abre  /api/auth/oauth/google  (o apple / facebook).
      Aquí mandamos a la persona a la página de su cuenta de Google/Apple/
      Facebook con un «state» (un ticket anti-falsificación) guardado en
      una cookie.
   2. La plataforma devuelve a  /api/auth/callback/<plataforma>  con un
      código de un solo uso. Comparamos el state de la cookie, cambiamos
      el código por sus datos (correo, nombre, ID) y creamos la cuenta.
   3. La cookie de sesión queda puesta y la persona vuelve al libro ya
      dentro. Las cuentas de plataformas se guardan en la MISMA tabla
      AppUser (con provider/providerId) y participan de lo mismo: código
      de pareja, un libro por pareja, sesiones de 30 días.

   LAS LLAVES van en variables de entorno de Vercel (sin ninguna, los
   botones no aparecen y nada se rompe):
     GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET
     FACEBOOK_CLIENT_ID, FACEBOOK_CLIENT_SECRET
     APPLE_CLIENT_ID (el «Services ID»), APPLE_TEAM_ID, APPLE_KEY_ID,
     APPLE_PRIVATE_KEY (el contenido del archivo .p8)
   ═══════════════════════════════════════════════════════════════════════════ */

const OAUTH_PROVIDERS = ['google', 'apple', 'facebook'] as const

const OAUTH_COOKIE = 'libro-oauth'

/* El origen público de la app (https://mi-libro… en Vercel, localhost en PC) */
function getOrigin(req: Request): string {
  const proto = req.headers.get('x-forwarded-proto')?.split(',')[0]?.trim()
  const host = req.headers.get('x-forwarded-host')?.split(',')[0]?.trim() || req.headers.get('host')
  if (proto && host) return `${proto}://${host}`
  if (process.env.APP_URL) return process.env.APP_URL.replace(/\/$/, '')
  try {
    return new URL(req.url).origin
  } catch {
    return 'http://localhost:3000'
  }
}

/* ¿Está activa cada plataforma? (GET /api/auth/providers) */
function providerFlags(): Row {
  const e = process.env
  return {
    google: Boolean(e.GOOGLE_CLIENT_ID && e.GOOGLE_CLIENT_SECRET),
    facebook: Boolean(e.FACEBOOK_CLIENT_ID && e.FACEBOOK_CLIENT_SECRET),
    apple: Boolean(e.APPLE_CLIENT_ID && e.APPLE_TEAM_ID && e.APPLE_KEY_ID && e.APPLE_PRIVATE_KEY),
  }
}

function b64u(v: object): string {
  return Buffer.from(JSON.stringify(v)).toString('base64url')
}

function unb64u(s: string): Row | null {
  try {
    return JSON.parse(Buffer.from(s, 'base64url').toString('utf8')) as Row
  } catch {
    return null
  }
}

async function fetchFormJson(url: string, params: Record<string, string>): Promise<Row | null> {
  try {
    const r = await fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams(params),
    })
    return (await r.json()) as Row
  } catch {
    return null
  }
}

async function fetchJson(url: string, init?: RequestInit): Promise<Row | null> {
  try {
    const r = await fetch(url, init)
    return (await r.json()) as Row
  } catch {
    return null
  }
}

/* Solo decodifica el «payload» de un JWT (sin verificar firma: el id_token
   de Apple llega directamente desde Apple por HTTPS en el cambio de código) */
function decodeJwtPayload(jwt: string): Row | null {
  const parts = jwt.split('.')
  if (parts.length !== 3) return null
  return unb64u(parts[1])
}

/* El «client_secret» de Apple no es una palabra: es un JWT firmado (ES256)
   con la llave .p8, que fabricamos aquí mismo en cada ingreso */
function appleClientSecret(): string {
  const key = (process.env.APPLE_PRIVATE_KEY ?? '').replace(/\\n/g, '\n').trim()
  const now = Math.floor(Date.now() / 1000)
  const header = b64u({ alg: 'ES256', kid: process.env.APPLE_KEY_ID ?? '' })
  const payload = b64u({
    iss: process.env.APPLE_TEAM_ID ?? '',
    iat: now,
    exp: now + 3600,
    aud: 'https://appleid.apple.com',
    sub: process.env.APPLE_CLIENT_ID ?? '',
  })
  const data = `${header}.${payload}`
  const der = createSign('sha256').update(data).sign(key)
  /* La firma ECDSA viene en formato DER (ASN.1); el JWT la quiere cruda
     en 64 bytes: r (32) + s (32) */
  const rLen = der[3]
  let r = der.subarray(4, 4 + rLen)
  const sLen = der[5 + rLen]
  let s = der.subarray(6 + rLen, 6 + rLen + sLen)
  while (r.length > 32 && r[0] === 0) r = r.subarray(1)
  while (s.length > 32 && s[0] === 0) s = s.subarray(1)
  const raw = Buffer.concat([Buffer.alloc(32 - r.length), r, Buffer.alloc(32 - s.length), s])
  return `${data}.${raw.toString('base64url')}`
}

/* Inicio: manda a la plataforma con el ticket state en cookie.
   Si la pantalla de crear cuenta tenía un código de pareja escrito, viaja
   dentro del state para que la cuenta nueva entre a ese libro. */
function oauthStart(provider: string, req: Request): NextResponse {
  const origin = getOrigin(req)
  const goErr = (code: string) => NextResponse.redirect(`${origin}/?autherror=${encodeURIComponent(code)}`)
  if (!(OAUTH_PROVIDERS as readonly string[]).includes(provider)) return goErr('oauth')
  const flags = providerFlags()
  if (!flags[provider]) return goErr('noauth')

  const redirectUri = `${origin}/api/auth/callback/${provider}`
  const urlP = new URL(req.url).searchParams
  const code = normCode(urlP.get('code')).slice(0, 12)
  const state = b64u({ n: randomBytes(16).toString('hex'), c: code, t: Date.now() })
  const https = isHttps(req)

  let authorize: string
  if (provider === 'google') {
    authorize =
      'https://accounts.google.com/o/oauth2/v2/auth?' +
      new URLSearchParams({
        client_id: process.env.GOOGLE_CLIENT_ID ?? '',
        redirect_uri: redirectUri,
        response_type: 'code',
        scope: 'openid email profile',
        state,
        prompt: 'select_account',
      })
  } else if (provider === 'facebook') {
    authorize =
      'https://www.facebook.com/v19.0/dialog/oauth?' +
      new URLSearchParams({
        client_id: process.env.FACEBOOK_CLIENT_ID ?? '',
        redirect_uri: redirectUri,
        response_type: 'code',
        scope: 'email,public_profile',
        state,
      })
  } else {
    authorize =
      'https://appleid.apple.com/auth/authorize?' +
      new URLSearchParams({
        client_id: process.env.APPLE_CLIENT_ID ?? '',
        redirect_uri: redirectUri,
        response_type: 'code',
        response_mode: 'form_post',
        scope: 'name email',
        state,
      })
  }

  const res = NextResponse.redirect(authorize)
  res.cookies.set(OAUTH_COOKIE, state, {
    httpOnly: true,
    /* SameSite=None para que Apple pueda devolverlo con un POST cruzado */
    sameSite: https ? 'none' : 'lax',
    secure: https,
    path: '/',
    maxAge: 900,
  })
  return res
}

/* Qué libro le toca: con código de pareja → ese libro; sin código → la
   PRIMERA cuenta reclama el libro que ya existía (el 1, con las fotos de
   siempre) y las demás empiezan uno nuevo. */
async function assignBook(d: SqlDriver, code: string): Promise<{ bookId: number; err?: string }> {
  if (code) {
    const book = (await d.all('SELECT id, groupOpen FROM Book WHERE inviteCode = ?', [code]))[0]
    if (!book) return { bookId: 0, err: 'code-bad' }
    const bookId = Number(book.id)
    const members = await bookMembers(d, bookId)
    /* El tope depende del modo del libro: pareja cerrada = 2, grupo de
       amigos abierto (groupOpen = 1) = 4. Así alguien que se REGISTRA con
       el código de un grupo abierto entra igual que si usara «link». */
    const cap = Number(book.groupOpen ?? 0) === 1 ? 4 : 2
    if (members.length >= cap) return { bookId: 0, err: 'code-used' }
    return { bookId }
  }
  const claimed = (await d.all('SELECT COUNT(*) AS n FROM AppUser WHERE bookId = 1'))[0]
  if (Number(claimed?.n ?? 0) === 0) {
    const now = Date.now()
    await d.run('INSERT OR IGNORE INTO Book (id, inviteCode, ownerId, createdAt) VALUES (?, ?, NULL, ?)', [
      1,
      newInviteCode(),
      now,
    ])
    return { bookId: 1 }
  }
  const max = (await d.all('SELECT COALESCE(MAX(id), 1) AS m FROM Book'))[0]
  const bookId = Math.max(1, Number(max?.m ?? 1)) + 1
  await d.run('INSERT INTO Book (id, inviteCode, ownerId, createdAt) VALUES (?, ?, NULL, ?)', [
    bookId,
    newInviteCode(),
    Date.now(),
  ])
  return { bookId }
}

/* Crea (o conecta) la cuenta de la plataforma y la deja dentro */
async function oauthEnter(
  provider: string,
  req: Request,
  providerId: string,
  email: string,
  displayName: string
): Promise<NextResponse> {
  const d = await getDriver()
  const origin = getOrigin(req)
  const goErr = (code: string) => NextResponse.redirect(`${origin}/?autherror=${encodeURIComponent(code)}`)
  if (!providerId) return goErr('oauth')

  /* ¿Ya existe esta cuenta de la plataforma? */
  let row = (
    await d.all('SELECT id, provider, providerId, email FROM AppUser WHERE provider = ? AND providerId = ?', [
      provider,
      providerId,
    ])
  )[0]

  /* ¿O hay una cuenta con ese mismo correo (creada antes con contraseña)?
     La plataforma ya verificó que el correo es suyo: se conectan. */
  if (!row && email) {
    row = (await d.all('SELECT id, provider, providerId, email FROM AppUser WHERE username = ?', [email]))[0]
  }

  if (row) {
    const id = Number(row.id)
    if (!str(row.providerId, '')) {
      await d.run('UPDATE AppUser SET provider = ?, providerId = ?, email = ? WHERE id = ?', [
        provider,
        providerId,
        str(row.email, '') || email,
        id,
      ])
    }
    return sessionRedirect(id, req)
  }

  /* Cuenta nueva: qué libro le toca */
  const state = parseCookies(req)[OAUTH_COOKIE]
  const st = state ? unb64u(state) : null
  const invite = normCode(st?.c).slice(0, 12)
  const assigned = await assignBook(d, invite)
  const bookId = assigned.bookId
  if (assigned.err) return goErr(assigned.err)

  const username = email || `${provider}-${providerId}`
  const name = (displayName || email.split('@')[0] || username).slice(0, 40)
  const info = await d.run(
    'INSERT INTO AppUser (username, passHash, displayName, bookId, provider, providerId, email, createdAt) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
    [username, '', name, bookId, provider, providerId, email, Date.now()]
  )
  const userId = Number(info.lastId)
  if (bookId === 1) {
    await d.run('UPDATE Book SET ownerId = ?, inviteCode = COALESCE(inviteCode, ?) WHERE id = 1', [
      userId,
      newInviteCode(),
    ])
  }
  await seedBookContent(d, bookId)
  return sessionRedirect(userId, req)
}

/* Regreso de la plataforma: compara el ticket, cambia el código por los
   datos de la cuenta y entra. `form` trae los campos del POST de Apple. */
async function oauthCallback(provider: string, req: Request, form: URLSearchParams | null): Promise<NextResponse> {
  const origin = getOrigin(req)
  const goErr = (code: string) => NextResponse.redirect(`${origin}/?autherror=${encodeURIComponent(code)}`)

  const q = new URL(req.url).searchParams
  const state = form?.get('state') ?? q.get('state') ?? ''
  const saved = parseCookies(req)[OAUTH_COOKIE]
  const st = saved ? unb64u(saved) : null
  if (!state || !st || state !== saved || Date.now() - num(st.t, 0) > 15 * 60 * 1000) return goErr('state')

  const codeV = form?.get('code') ?? q.get('code') ?? ''
  if (!codeV) return goErr('oauth')
  const redirectUri = `${origin}/api/auth/callback/${provider}`

  if (provider === 'google') {
    const tok = await fetchFormJson('https://oauth2.googleapis.com/token', {
      code: codeV,
      client_id: process.env.GOOGLE_CLIENT_ID ?? '',
      client_secret: process.env.GOOGLE_CLIENT_SECRET ?? '',
      redirect_uri: redirectUri,
      grant_type: 'authorization_code',
    })
    const access = str(tok?.access_token, '')
    if (!access) return goErr('oauth')
    const prof = await fetchJson('https://openidconnect.googleapis.com/v1/userinfo', {
      headers: { authorization: `Bearer ${access}` },
    })
    return oauthEnter('google', req, str(prof?.sub, ''), str(prof?.email, ''), str(prof?.name, ''))
  }

  if (provider === 'facebook') {
    const tok = await fetchFormJson('https://graph.facebook.com/v19.0/oauth/access_token', {
      code: codeV,
      client_id: process.env.FACEBOOK_CLIENT_ID ?? '',
      client_secret: process.env.FACEBOOK_CLIENT_SECRET ?? '',
      redirect_uri: redirectUri,
      grant_type: 'authorization_code',
    })
    const access = str(tok?.access_token, '')
    if (!access) return goErr('oauth')
    const prof = await fetchJson(
      `https://graph.facebook.com/me?fields=id,name,email&access_token=${encodeURIComponent(access)}`
    )
    return oauthEnter('facebook', req, str(prof?.id, ''), str(prof?.email, ''), str(prof?.name, ''))
  }

  if (provider === 'apple') {
    if (!process.env.APPLE_PRIVATE_KEY) return goErr('noauth')
    const tok = await fetchFormJson('https://appleid.apple.com/auth/token', {
      grant_type: 'authorization_code',
      code: codeV,
      redirect_uri: redirectUri,
      client_id: process.env.APPLE_CLIENT_ID ?? '',
      client_secret: appleClientSecret(),
    })
    const payload = decodeJwtPayload(str(tok?.id_token, ''))
    const sub = str(payload?.sub, '')
    if (!sub) return goErr('oauth')
    /* El nombre solo llega la PRIMERA vez que la persona autoriza */
    let name = ''
    const rawUser = form?.get('user') ?? ''
    if (rawUser) {
      try {
        const u = JSON.parse(rawUser) as { name?: { firstName?: string; lastName?: string } }
        name = [u?.name?.firstName ?? '', u?.name?.lastName ?? ''].filter(Boolean).join(' ')
      } catch {
        /* sin nombre: usamos el correo */
      }
    }
    return oauthEnter('apple', req, sub, str(payload?.email, ''), name)
  }

  return goErr('oauth')
}

/* Contenido de bienvenida para un libro nuevo (el mismo que el sembrado
   inicial: la primera página explica el modo edición) */
async function seedBookContent(d: SqlDriver, bookId: number): Promise<void> {
  const now = Date.now()
  const exists = (await d.all('SELECT id FROM Settings WHERE id = ?', [bookId]))[0]
  if (!exists) {
    await d.run(
      'INSERT INTO Settings (id, title, name1, name2, startDate, totalSheets) VALUES (?, ?, ?, ?, ?, ?)',
      [bookId, 'Nuestra Historia', 'Mi amor', 'Yo', now - 1 * 86400000, 3]
    )
  }
  const hasEntries = (await d.all('SELECT COUNT(*) AS n FROM PageEntry WHERE bookId = ?', [bookId]))[0]
  if (Number(hasEntries?.n ?? 0) > 0) return
  const entries: Row[] = [
    { pageNum: 0, type: 'sticker', content: 'heart-pink', x: 50, y: 13, width: 13, rotation: -8, size: 1, color: 'default' },
    { pageNum: 0, type: 'text', content: '¡Nuestra historia\ncomienza aquí!', x: 50, y: 33, width: 76, rotation: -2, size: 6, color: 'pink' },
    { pageNum: 0, type: 'text', content: 'Este libro guarda nuestros momentos: fotos, palabras y pequeños detalles que no quiero olvidar. Cada página es un pedacito de nosotros.', x: 50, y: 56, width: 76, rotation: 0, size: 3.4, color: 'ink' },
    { pageNum: 0, type: 'text', content: 'Activa el modo edición (el lápiz) para escribir, subir fotos y decorar cualquier página.', x: 50, y: 76, width: 70, rotation: 0, size: 2.9, color: 'gold' },
    { pageNum: 0, type: 'date', content: new Date(now).toISOString().slice(0, 10), x: 50, y: 91, width: 40, rotation: 0, size: 2.8, color: 'default' },
  ]
  for (const e of entries) {
    await d.run(
      'INSERT INTO PageEntry (pageNum, type, content, x, y, width, rotation, size, color, createdAt, bookId) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
      [
        num(e.pageNum, 0), str(e.type, 'text'), str(e.content, ''),
        num(e.x, 50), num(e.y, 50), num(e.width, 50), num(e.rotation, 0), num(e.size, 4),
        str(e.color, 'ink'), now, bookId,
      ]
    )
  }
}

/* Contenido inicial del libro. Se inserta solo si la base está vacía
   (la primera vez en Turso). Evita siembras duplicadas si dos instancias
   arrancan a la vez. */
async function seedIfEmpty(d: SqlDriver): Promise<void> {
  try {
    const cnt = await d.all('SELECT COUNT(*) AS n FROM PageEntry')
    if (Number(cnt[0]?.n ?? 0) > 0) return

    const start = Date.now() - 152 * 24 * 3600 * 1000
    const iso = new Date(start).toISOString().slice(0, 10)
    const now = Date.now()

    await d.run(
      'INSERT OR IGNORE INTO Settings (id, title, name1, name2, startDate, totalSheets) VALUES (?, ?, ?, ?, ?, ?)',
      [1, 'Nuestra Historia', 'Mi amor', 'Yo', start, 3]
    )
    const recheck = await d.all('SELECT COUNT(*) AS n FROM PageEntry')
    if (Number(recheck[0]?.n ?? 0) > 0) return

    const entries: Row[] = [
      { pageNum: 0, type: 'sticker', content: 'heart-pink', x: 50, y: 13, width: 13, rotation: -8, size: 1, color: 'default' },
      { pageNum: 0, type: 'text', content: '¡Nuestra historia\ncomienza aquí!', x: 50, y: 33, width: 76, rotation: -2, size: 6, color: 'pink' },
      { pageNum: 0, type: 'text', content: 'Este libro guarda nuestros momentos: fotos, palabras y pequeños detalles que no quiero olvidar. Cada página es un pedacito de nosotros.', x: 50, y: 56, width: 76, rotation: 0, size: 3.4, color: 'ink' },
      { pageNum: 0, type: 'text', content: 'Activa el modo edición (el lápiz) para escribir, subir fotos y decorar cualquier página.', x: 50, y: 76, width: 70, rotation: 0, size: 2.9, color: 'gold' },
      { pageNum: 0, type: 'date', content: iso, x: 50, y: 91, width: 40, rotation: 0, size: 2.8, color: 'default' },
      { pageNum: 1, type: 'text', content: '5 meses juntos', x: 50, y: 30, width: 78, rotation: -2, size: 6.5, color: 'pink' },
      { pageNum: 1, type: 'text', content: '…y esto es solo el primer capítulo. Nos quedan muchísimas páginas por escribir juntos.', x: 50, y: 52, width: 76, rotation: 0, size: 3.4, color: 'ink' },
      { pageNum: 1, type: 'sticker', content: 'heart-deep', x: 30, y: 72, width: 10, rotation: -12, size: 1, color: 'default' },
      { pageNum: 1, type: 'sticker', content: 'heart-outline', x: 64, y: 74, width: 13, rotation: 10, size: 1, color: 'default' },
      { pageNum: 1, type: 'date', content: iso, x: 50, y: 90, width: 40, rotation: 0, size: 2.8, color: 'default' },
    ]
    for (const e of entries) {
      await d.run(
        'INSERT INTO PageEntry (pageNum, type, content, x, y, width, rotation, size, color, createdAt) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
        [
          num(e.pageNum, 0), str(e.type, 'text'), str(e.content, ''),
          num(e.x, 50), num(e.y, 50), num(e.width, 50), num(e.rotation, 0), num(e.size, 4),
          str(e.color, 'ink'), now,
        ]
      )
    }
    console.log('[db] libro sembrado con contenido inicial')
  } catch (e) {
    console.error('[db] semilla omitida:', e)
  }
}

/* ---------- Conversión fila JS ↔ fila SQL ---------- */

const num = (v: unknown, d: number) => (typeof v === 'number' && isFinite(v) ? v : d)
const str = (v: unknown, d: string) => (typeof v === 'string' ? v : d)

/* SQLite guarda las fechas como epoch ms; la app espera objetos Date */
function toJs(row: Row | undefined | null): Row | null {
  if (!row) return null
  const out = { ...row }
  if (typeof out.startDate === 'number') out.startDate = new Date(out.startDate)
  if (typeof out.createdAt === 'number') out.createdAt = new Date(out.createdAt)
  return out
}

function toStore(data: Row): Row {
  const out = { ...data }
  if (out.startDate instanceof Date) out.startDate = out.startDate.getTime()
  if (out.createdAt instanceof Date) out.createdAt = out.createdAt.getTime()
  return out
}

interface SettingsRow {
  id: number
  title: string
  name1: string
  name2: string
  startDate: Date
  totalSheets: number
}

function rowToSettings(row: Row | null): SettingsRow {
  return row as unknown as SettingsRow
}

async function insertSettings(d: SqlDriver, c: Row, id: number) {
  await d.run(
    'INSERT INTO Settings (id, title, name1, name2, startDate, totalSheets, palette, bgStyle, iconTheme) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
    [
      id,
      str(c.title, 'Nuestra Historia'),
      str(c.name1, 'Mi amor'),
      str(c.name2, 'Yo'),
      num(c.startDate, Date.now()),
      num(c.totalSheets, 3),
      str(c.palette, 'rosa'),
      str(c.bgStyle, 'estrellas'),
      str(c.iconTheme, 'libro'),
    ]
  )
}

const SETTINGS_COLS = 'id, title, name1, name2, startDate, totalSheets, palette, bgStyle, iconTheme'

/* ---------- Interfaz prisma-style que usan las operaciones ---------- */

export const prisma = {
  settings: {
    async upsert(args: { where: { id: number }; create: Row; update?: Row }): Promise<SettingsRow> {
      const d = await getDriver()
      const id = args.where.id
      const existing = (await d.all(`SELECT ${SETTINGS_COLS} FROM Settings WHERE id = ?`, [id]))[0]
      if (existing) {
        const upd = toStore(args.update ?? {})
        if (Object.keys(upd).length > 0) {
          const next = { ...existing, ...upd }
          await d.run(
            'UPDATE Settings SET title = ?, name1 = ?, name2 = ?, startDate = ?, totalSheets = ?, palette = ?, bgStyle = ?, iconTheme = ? WHERE id = ?',
            [
              str(next.title, 'Nuestra Historia'),
              str(next.name1, 'Mi amor'),
              str(next.name2, 'Yo'),
              num(next.startDate, Date.now()),
              num(next.totalSheets, 3),
              str(next.palette, 'rosa'),
              str(next.bgStyle, 'estrellas'),
              str(next.iconTheme, 'libro'),
              id,
            ]
          )
        }
      } else {
        await insertSettings(d, toStore(args.create), id)
      }
      const row = (await d.all(`SELECT ${SETTINGS_COLS} FROM Settings WHERE id = ?`, [id]))[0]
      return rowToSettings(toJs(row) as Row)
    },
    async update(args: { where: { id: number }; data: Row }): Promise<SettingsRow> {
      const d = await getDriver()
      const id = args.where.id
      // Fila cruda (fechas como epoch ms numérico) para no corromper startDate
      const cur = (await d.all(`SELECT ${SETTINGS_COLS} FROM Settings WHERE id = ?`, [id]))[0]
      if (!cur) throw new Error(`Settings ${id} no existe`)
      const next = { ...cur, ...toStore(args.data) }
      await d.run(
        'UPDATE Settings SET title = ?, name1 = ?, name2 = ?, startDate = ?, totalSheets = ?, palette = ?, bgStyle = ?, iconTheme = ? WHERE id = ?',
        [
          str(next.title, 'Nuestra Historia'),
          str(next.name1, 'Mi amor'),
          str(next.name2, 'Yo'),
          num(next.startDate, Date.now()),
          num(next.totalSheets, 3),
          str(next.palette, 'rosa'),
          str(next.bgStyle, 'estrellas'),
          str(next.iconTheme, 'libro'),
          id,
        ]
      )
      const row = (await d.all(`SELECT ${SETTINGS_COLS} FROM Settings WHERE id = ?`, [id]))[0]
      return rowToSettings(toJs(row) as Row)
    },
  },

  pageEntry: {
    async findMany(opts?: { bookId?: number; orderBy?: { id?: string } }): Promise<Row[]> {
      const d = await getDriver()
      const rows =
        typeof opts?.bookId === 'number'
          ? await d.all('SELECT * FROM PageEntry WHERE bookId = ? ORDER BY id ASC', [opts.bookId])
          : await d.all('SELECT * FROM PageEntry ORDER BY id ASC')
      return rows.map(r => toJs(r) as Row)
    },

    async count(opts?: { bookId?: number }): Promise<number> {
      const d = await getDriver()
      const r =
        typeof opts?.bookId === 'number'
          ? (await d.all('SELECT COUNT(*) AS n FROM PageEntry WHERE bookId = ?', [opts.bookId]))[0]
          : (await d.all('SELECT COUNT(*) AS n FROM PageEntry'))[0]
      return Number(r?.n ?? 0)
    },

    async create(args: { data: Row; bookId?: number }): Promise<Row> {
      const d = await getDriver()
      const c = toStore(args.data)
      const info = await d.run(
        'INSERT INTO PageEntry (pageNum, type, content, x, y, width, rotation, size, color, font, createdAt, bookId) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
        [
          num(c.pageNum, 0), str(c.type, 'text'), str(c.content, ''),
          num(c.x, 50), num(c.y, 50), num(c.width, 50), num(c.rotation, 0), num(c.size, 4),
          str(c.color, 'ink'), str(c.font, ''), num(c.createdAt, Date.now()), num(args.bookId, 1),
        ]
      )
      const row = (await d.all('SELECT * FROM PageEntry WHERE id = ?', [info.lastId]))[0]
      return toJs(row) as Row
    },

    async update(args: { where: { id: number }; data: Row; bookId?: number }): Promise<Row> {
      const d = await getDriver()
      const id = args.where.id
      const cur = (
        typeof args.bookId === 'number'
          ? (await d.all('SELECT * FROM PageEntry WHERE id = ? AND bookId = ?', [id, args.bookId]))[0]
          : (await d.all('SELECT * FROM PageEntry WHERE id = ?', [id]))[0]
      )
      if (!cur) throw new Error(`PageEntry ${id} no existe`)
      const next = { ...cur, ...toStore(args.data) }
      await d.run(
        'UPDATE PageEntry SET pageNum = ?, type = ?, content = ?, x = ?, y = ?, width = ?, rotation = ?, size = ?, color = ?, font = ? WHERE id = ?',
        [
          num(next.pageNum, 0), str(next.type, 'text'), str(next.content, ''),
          num(next.x, 50), num(next.y, 50), num(next.width, 50), num(next.rotation, 0), num(next.size, 4),
          str(next.color, 'ink'), str(next.font, ''), id,
        ]
      )
      const row = (await d.all('SELECT * FROM PageEntry WHERE id = ?', [id]))[0]
      return toJs(row) as Row
    },

    async deleteMany(args: { where: { id?: number; pageNum?: { gte: number } }; bookId?: number }): Promise<{ count: number }> {
      const d = await getDriver()
      const scoped = typeof args.bookId === 'number'
      if (typeof args.where.id === 'number') {
        const info = scoped
          ? await d.run('DELETE FROM PageEntry WHERE id = ? AND bookId = ?', [args.where.id, args.bookId])
          : await d.run('DELETE FROM PageEntry WHERE id = ?', [args.where.id])
        return { count: info.changes }
      }
      if (args.where.pageNum && typeof args.where.pageNum.gte === 'number') {
        const info = scoped
          ? await d.run('DELETE FROM PageEntry WHERE pageNum >= ? AND bookId = ?', [args.where.pageNum.gte, args.bookId])
          : await d.run('DELETE FROM PageEntry WHERE pageNum >= ?', [args.where.pageNum.gte])
        return { count: info.changes }
      }
      return { count: 0 }
    },
  },

  photo: {
    /* Guarda la foto como BLOB en la base de datos (Turso o SQLite local) */
    async create(args: { id: string; mime: string; data: Uint8Array; bookId?: number }): Promise<void> {
      const d = await getDriver()
      await d.run('INSERT OR REPLACE INTO Photo (id, mime, data, createdAt, bookId) VALUES (?, ?, ?, ?, ?)', [
        args.id,
        args.mime,
        args.data,
        Date.now(),
        num(args.bookId, 1),
      ])
    },

    async get(id: string, bookId?: number): Promise<{ id: string; mime: string; data: Uint8Array } | null> {
      const d = await getDriver()
      const r = (
        typeof bookId === 'number'
          ? (await d.all('SELECT id, mime, data FROM Photo WHERE id = ? AND bookId = ?', [id, bookId]))[0]
          : (await d.all('SELECT id, mime, data FROM Photo WHERE id = ?', [id]))[0]
      )
      if (!r) return null
      return {
        id: str(r.id, ''),
        mime: str(r.mime, 'image/jpeg'),
        data: new Uint8Array(r.data as Uint8Array),
      }
    },
  },

  async $disconnect(): Promise<void> {},
}

/* ═══════════════════════════════════════════════════════════════════════════
   PALABRA SECRETA (opcional, para que solo ustedes editen el libro)

   Si en Vercel defines la variable EDIT_PASSWORD (por ejemplo "corazon-luna"),
   entonces TODO lo que modifica el libro (agregar/mover/borrar elementos,
   subir fotos, cambiar ajustes, agregar hojas) exige la palabra secreta.
   Quien solo tenga el enlace podrá VER el libro, pero no cambiar nada.

   Si la variable no está definida, el libro queda abierto para editar
   (como antes). La palabra viaja en el encabezado «x-edit-password».
   ═══════════════════════════════════════════════════════════════════════════ */

function checkEdit(req: Request): boolean {
  const pw = process.env.EDIT_PASSWORD
  if (!pw) return true // sin palabra configurada: edición abierta
  return req.headers.get('x-edit-password') === pw
}

/* ═══════════════════════════════════════════════════════════════════════════
   LAS OPERACIONES (una sola puerta de entrada: /api/…)
   ═══════════════════════════════════════════════════════════════════════════ */

type Ctx = { params: Promise<{ path: string[] }> }

function fail(msg: string, code = 400) {
  return NextResponse.json({ error: msg }, { status: code })
}

/* Respuesta estándar «no hay sesión»: el navegador muestra la pantalla
   de entrar/crear cuenta */
function needAuth() {
  return NextResponse.json({ needAuth: true }, { status: 401 })
}

/* ---------- POST /api/auth/register · /api/auth/login ·
   /api/auth/logout · /api/auth/invite · /api/auth/link ---------- */

/* ---------- TIENDA Y MINIJUEGOS ----------
   Los stickers «mascotas» se compran con monedas que se ganan jugando.
   Las monedas no valen dinero real: solo sirven dentro de la app. */
const GAME_IDS = ['memoria', 'reflejos', 'corazones', 'mates', 'estrella', 'ppt']
const SHOP: Record<string, { cost: number }> = {
  gato: { cost: 120 }, rana: { cost: 120 }, pato: { cost: 120 },
  conejo: { cost: 180 }, oso: { cost: 180 }, cerdo: { cost: 180 },
  panda: { cost: 250 }, koala: { cost: 250 },
  fantasma: { cost: 300 }, robot: { cost: 300 }, ovni: { cost: 400 },
}
const PAL_IDS = ['rosa', 'negro', 'rojo', 'morado', 'azul', 'menta', 'atardecer']
const BG_IDS = ['estrellas', 'planetas', 'galaxia']
const ICON_IDS = ['libro', 'manos']

async function authPost(req: Request, action: string | undefined): Promise<NextResponse> {
  const d = await getDriver()

  /* --- Crear cuenta --- */
  if (action === 'register') {
    const b = await req.json().catch(() => null)
    if (!b) return fail('bad request')
    const username = typeof b.username === 'string' ? b.username.trim().toLowerCase() : ''
    const password = typeof b.password === 'string' ? b.password : ''
    const displayName =
      typeof b.displayName === 'string' && b.displayName.trim()
        ? b.displayName.trim().slice(0, 40)
        : username
    const code = normCode(b.inviteCode)
    if (!/^[a-z0-9_.]{3,20}$/.test(username)) return fail('user-invalid')
    if (password.length < 6) return fail('pass-short')
    if (password.length > 200) return fail('pass-short')

    const dup = (await d.all('SELECT id FROM AppUser WHERE username = ?', [username]))[0]
    if (dup) return fail('user-exists', 409)

    /* Qué libro le toca (misma regla para todas las cuentas: con código de
       pareja → ese libro; sin él, la primera reclama el libro que ya
       existía y las demás empiezan uno nuevo) */
    const assigned = await assignBook(d, code)
    if (assigned.err) return fail(assigned.err)
    const bookId = assigned.bookId

    const info = await d.run(
      'INSERT INTO AppUser (username, passHash, displayName, bookId, createdAt) VALUES (?, ?, ?, ?, ?)',
      [username, hashPassword(password), displayName, bookId, Date.now()]
    )
    const userId = Number(info.lastId)
    if (bookId === 1) {
      await d.run('UPDATE Book SET ownerId = ?, inviteCode = COALESCE(inviteCode, ?) WHERE id = 1', [
        userId,
        newInviteCode(),
      ])
    }
    await seedBookContent(d, bookId)
    return createSession(userId, req)
  }

  /* --- Entrar --- */
  if (action === 'login') {
    const b = await req.json().catch(() => null)
    const username = typeof b?.username === 'string' ? b.username.trim().toLowerCase() : ''
    const password = typeof b?.password === 'string' ? b.password : ''
    const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'local'
    const key = `${username}|${ip}`
    if (loginBlocked(key) >= 8) return fail('too-many', 429)

    const u = (await d.all('SELECT id, passHash FROM AppUser WHERE username = ?', [username]))[0]
    if (!u || !verifyPassword(password, str(u.passHash, ''))) {
      registerTry(key)
      return fail('auth-bad', 401)
    }
    return createSession(Number(u.id), req)
  }

  /* --- Salir --- */
  if (action === 'logout') {
    const token = parseCookies(req)[COOKIE]
    if (token) await d.run('DELETE FROM Session WHERE token = ?', [token])
    const res = NextResponse.json({ ok: true })
    res.cookies.set(COOKIE, '', { httpOnly: true, sameSite: 'lax', secure: isHttps(req), path: '/', maxAge: 0 })
    return res
  }

  /* --- Generar otro código de pareja (o abrir el grupo de amigos) --- */
  if (action === 'invite') {
    const user = await getSessionUser(req)
    if (!user) return needAuth()
    const members = await bookMembers(d, user.bookId)
    if (members.length >= 4) return fail('book-full') // pareja + hasta 2 amigos
    const code = newInviteCode()
    /* groupOpen = 1: mientras el grupo no se llene, el código se ve en la app */
    await d.run('UPDATE Book SET inviteCode = ?, groupOpen = 1 WHERE id = ?', [code, user.bookId])
    return NextResponse.json({ inviteCode: code })
  }

  /* --- Cerrar el grupo: el código deja de valer y se esconde --- */
  if (action === 'group-close') {
    const user = await getSessionUser(req)
    if (!user) return needAuth()
    await d.run('UPDATE Book SET groupOpen = 0 WHERE id = ?', [user.bookId])
    return NextResponse.json({ ok: true })
  }

  /* --- Unirse al libro de la pareja o del grupo (después de crear
     las dos cuentas: ya no se pide código al registrarse) --- */
  if (action === 'link') {
    const user = await getSessionUser(req)
    if (!user) return needAuth()
    const b = await req.json().catch(() => null)
    const code = normCode(b?.code)
    if (!code) return fail('code-bad')
    const book = (await d.all('SELECT id FROM Book WHERE inviteCode = ?', [code]))[0]
    if (!book) return fail('code-bad')
    const bookId = Number(book.id)
    const members = await bookMembers(d, bookId)
    if (members.some(m => Number(m.id) === user.id)) return NextResponse.json({ ok: true })
    if (members.length >= 4) return fail('book-full')
    await d.run('UPDATE AppUser SET bookId = ? WHERE id = ?', [bookId, user.id])
    /* Si con este ingreso el libro se llenó, el grupo se cierra solo:
       el código desaparece de la app y deja de aceptar gente */
    if (members.length + 1 >= 4) {
      await d.run('UPDATE Book SET groupOpen = 0 WHERE id = ?', [bookId])
    }
    return NextResponse.json({ ok: true })
  }

  /* --- Borrar mi cuenta (derecho a la eliminación de datos) ---
     La página pública /borrar-datos llama aquí. Quita la cuenta, sus
     sesiones, sus monedas/compras/puntajes y sus mensajes del chat. El
     libro y las fotos quedan para el resto de miembros del libro. */
  if (action === 'delete-account') {
    const user = await getSessionUser(req)
    if (!user) return needAuth()
    await d.run('DELETE FROM Session WHERE userId = ?', [user.id])
    await d.run('DELETE FROM Score WHERE userId = ?', [user.id])
    await d.run('DELETE FROM OwnedItem WHERE userId = ?', [user.id])
    await d.run('DELETE FROM ChatMsg WHERE userId = ?', [user.id])
    await d.run('DELETE FROM AppUser WHERE id = ?', [user.id])
    const res = NextResponse.json({ ok: true })
    res.cookies.set(COOKIE, '', { httpOnly: true, sameSite: 'lax', secure: isHttps(req), path: '/', maxAge: 0 })
    return res
  }

  return fail('not found', 404)
}

/* ---------- GET /api/state · /api/checkpwd · /api/photos/<id> ·
   /api/auth/providers · /api/auth/oauth/<plataforma> ·
   /api/auth/callback/<plataforma> ---------- */
export async function GET(req: Request, ctx: Ctx) {
  const { path: p } = await ctx.params
  const [head, id, sub2] = p ?? []
  try {
    /* ¿El libro pide palabra secreta para editar? El navegador la usa para
       saber si debe preguntar antes de entrar al modo edición */
    if (head === 'checkpwd') {
      return NextResponse.json({ ok: checkEdit(req) })
    }

    /* ¿Qué plataformas de ingreso hay activas? (para pintar los botones) */
    if (head === 'auth' && id === 'providers') {
      return NextResponse.json(providerFlags())
    }

    /* Ingreso con Google / Apple / Facebook: saltar a su página */
    if (head === 'auth' && id === 'oauth' && sub2) {
      return oauthStart(sub2, req)
    }

    /* Regreso de la plataforma (Google y Facebook vuelven con GET) */
    if (head === 'auth' && id === 'callback' && sub2) {
      return oauthCallback(sub2, req, null)
    }

    /* Todo el libro de ESTA cuenta: ajustes + elementos + datos de cuenta */
    if (head === 'state' && !id) {
      const user = await getSessionUser(req)
      if (!user) return needAuth()
      const bookId = user.bookId
      const settings = await prisma.settings.upsert({
        where: { id: bookId },
        create: { id: bookId, startDate: new Date(Date.now() - 152 * 86400000) },
        update: {},
      })
      const entries = await prisma.pageEntry.findMany({ bookId })
      const d = await getDriver()
      const book = (await d.all('SELECT inviteCode, ownerId, groupOpen FROM Book WHERE id = ?', [bookId]))[0]
      const members = await bookMembers(d, bookId)
      const partner = members.find(m => Number(m.id) !== user.id) ?? null
      /* El código se ve mientras la pareja no esté completa; y si el dueño
         abrió el grupo de amigos, también hasta llenarse (4 personas) */
      const groupOpen = Number(book?.groupOpen ?? 0) === 1
      const showCode = members.length < 2 || (groupOpen && members.length < 4)
      const code = showCode ? str(book?.inviteCode ?? '', '') : ''
      const coinsRow = (await d.all('SELECT coins FROM AppUser WHERE id = ?', [user.id]))[0]
      const ownedRows = await d.all('SELECT itemId FROM OwnedItem WHERE userId = ?', [user.id])
      const me = {
        username: user.username,
        displayName: user.displayName,
        bookId,
        partner: partner ? str(partner.displayName, '') : null,
        inviteCode: code || null,
        isOwner: book ? Number(book.ownerId) === user.id : false,
        coins: num(coinsRow?.coins, 0),
        owned: ownedRows.map(r => str(r.itemId, '')),
        members: members.map(m => str(m.displayName, '')),
      }
      return NextResponse.json({ settings, entries, editLocked: Boolean(process.env.EDIT_PASSWORD), me })
    }

    /* Una foto guardada en la base. Solo la pareja dueña puede verla. */
    if (head === 'photos' && id) {
      const user = await getSessionUser(req)
      if (!user) return needAuth()
      const ID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
      if (!ID_RE.test(id)) return fail('bad id')
      const photo = await prisma.photo.get(id, user.bookId)
      if (!photo) return fail('not found', 404)
      return new NextResponse(new Uint8Array(photo.data), {
        headers: {
          'content-type': photo.mime,
          'cache-control': 'private, max-age=31536000, immutable',
        },
      })
    }

    /* Chat del libro (pestaña Personas): últimos 80 mensajes */
    if (head === 'chat' && !id) {
      const user = await getSessionUser(req)
      if (!user) return needAuth()
      const d = await getDriver()
      const rows = await d.all(
        'SELECT id, userId, name, text, createdAt FROM ChatMsg WHERE bookId = ? ORDER BY id DESC LIMIT 80',
        [user.bookId]
      )
      const messages = rows
        .reverse()
        .map(r => ({ id: Number(r.id), name: str(r.name, ''), text: str(r.text, ''), mine: Number(r.userId) === user.id }))
      return NextResponse.json({ messages })
    }

    /* Copia de seguridad: todo el libro (ajustes + páginas + fotos) en un
       archivo JSON que la pareja puede guardar donde quiera */
    if (head === 'backup' && !id) {
      const user = await getSessionUser(req)
      if (!user) return needAuth()
      const d = await getDriver()
      const settings = await prisma.settings.upsert({
        where: { id: user.bookId },
        create: { id: user.bookId },
        update: {},
      })
      const entries = await prisma.pageEntry.findMany({ bookId: user.bookId })
      const photoRows = await d.all(
        'SELECT id, mime, data FROM Photo WHERE bookId = ?',
        [user.bookId]
      )
      const photos: Record<string, string> = {}
      for (const r of photoRows) {
        try {
          const buf = Buffer.isBuffer(r.data) ? r.data : Buffer.from(str(r.data, ''), 'base64')
          photos[str(r.id, '')] = `data:${str(r.mime, 'image/jpeg')};base64,${buf.toString('base64')}`
        } catch {
          /* una foto ilegible no rompe la copia completa */
        }
      }
      const payload = {
        app: 'nuestra-historia',
        version: 1,
        exportedAt: new Date().toISOString(),
        book: settings,
        entries,
        photos,
      }
      const safe = user.username.replace(/[^a-z0-9_.]/gi, '') || 'libro'
      const fecha = new Date().toISOString().slice(0, 10)
      return new NextResponse(JSON.stringify(payload), {
        headers: {
          'content-type': 'application/json',
          'content-disposition': `attachment; filename="libro-${safe}-${fecha}.json"`,
        },
      })
    }

    return fail('not found', 404)
  } catch (e) {
    console.error('[api GET]', e)
    return fail('Error interno', 500)
  }
}

/* ---------- POST /api/auth/<acción> · /api/entries · /api/sheets ·
   /api/upload · /api/auth/callback/apple (vuelve con POST) ---------- */
export async function POST(req: Request, ctx: Ctx) {
  const { path: p } = await ctx.params
  const [head, id, sub2] = p ?? []
  try {
    /* Apple devuelve el código con un POST de formulario */
    if (head === 'auth' && id === 'callback' && sub2 === 'apple') {
      const fp = await req.formData().catch(() => null)
      const form = new URLSearchParams()
      if (fp) for (const [k, v] of fp.entries()) if (typeof v === 'string') form.set(k, v)
      return await oauthCallback('apple', req, form)
    }

    /* Las cuentas van sin sesión (para conseguirla) y sin palabra secreta */
    if (head === 'auth') return await authPost(req, id)

    /* Todo lo demás exige una cuenta con sesión iniciada */
    const user = await getSessionUser(req)
    if (!user) return needAuth()

    /* Monedas y minijuegos: se puede jugar sin la palabra secreta de edición */
    if (head === 'games' && id === 'score') {
      const b = await req.json().catch(() => null)
      const game = typeof b?.game === 'string' ? b.game : ''
      const score = Math.max(0, Math.min(100000, Math.floor(Number(b?.score) || 0)))
      if (!GAME_IDS.includes(game)) return fail('bad request')
      const coins = Math.max(2, Math.min(100, Math.round(score / 10)))
      const d = await getDriver()
      await d.run('INSERT INTO Score (userId, game, score, createdAt) VALUES (?, ?, ?, ?)', [
        user.id, game, score, Date.now(),
      ])
      await d.run('UPDATE AppUser SET coins = coins + ? WHERE id = ?', [coins, user.id])
      const row = (await d.all('SELECT coins FROM AppUser WHERE id = ?', [user.id]))[0]
      return NextResponse.json({ ok: true, coins, total: num(row?.coins, 0) })
    }

    /* Comprar un sticker de la tienda con monedas */
    if (head === 'shop' && id === 'buy') {
      const b = await req.json().catch(() => null)
      const itemId = typeof b?.itemId === 'string' ? b.itemId : ''
      const item = SHOP[itemId]
      if (!item) return fail('bad request')
      const d = await getDriver()
      const already = await d.all('SELECT 1 AS x FROM OwnedItem WHERE userId = ? AND itemId = ?', [user.id, itemId])
      if (already.length) return NextResponse.json({ ok: true, already: true })
      const row = (await d.all('SELECT coins FROM AppUser WHERE id = ?', [user.id]))[0]
      if (num(row?.coins, 0) < item.cost) return fail('no-coins', 402)
      await d.run('UPDATE AppUser SET coins = coins - ? WHERE id = ?', [item.cost, user.id])
      await d.run('INSERT OR IGNORE INTO OwnedItem (userId, itemId, createdAt) VALUES (?, ?, ?)', [user.id, itemId, Date.now()])
      const after = (await d.all('SELECT coins FROM AppUser WHERE id = ?', [user.id]))[0]
      return NextResponse.json({ ok: true, total: num(after?.coins, 0) })
    }

    /* Mensaje al chat del libro (pestaña Personas): no necesita palabra secreta */
    if (head === 'chat' && !id) {
      const b = await req.json().catch(() => null)
      const text = typeof b?.text === 'string' ? b.text.trim().slice(0, 500) : ''
      if (!text) return fail('bad request')
      const d = await getDriver()
      await d.run('INSERT INTO ChatMsg (bookId, userId, name, text, createdAt) VALUES (?, ?, ?, ?, ?)', [
        user.bookId, user.id, user.displayName, text, Date.now(),
      ])
      return NextResponse.json({ ok: true })
    }

    if (!checkEdit(req)) return fail('Se necesita la palabra secreta para editar', 401)
    /* Agregar un elemento (texto, foto ya subida, sticker o fecha) */
    if (head === 'entries') {
      const b = await req.json().catch(() => null)
      const TYPES = ['text', 'photo', 'sticker', 'date']
      if (!b || !TYPES.includes(b.type)) return fail('bad request')
      const clampNum = (v: unknown, min: number, max: number, dflt: number) => {
        const n = typeof v === 'number' && isFinite(v) ? v : dflt
        return Math.min(max, Math.max(min, n))
      }
      const entry = await prisma.pageEntry.create({
        data: {
          pageNum: Math.max(0, Math.floor(b.pageNum ?? 0)),
          type: b.type,
          content: typeof b.content === 'string' ? b.content.slice(0, 2000) : '',
          x: clampNum(b.x, 3, 97, 50),
          y: clampNum(b.y, 4, 96, 50),
          width: clampNum(b.width, 6, 96, 50),
          rotation: clampNum(b.rotation, -180, 180, 0),
          size: clampNum(b.size, 1.4, 9, 4),
          color: typeof b.color === 'string' ? b.color.slice(0, 20) : 'ink',
          font: typeof b.font === 'string' ? b.font.slice(0, 12) : '',
        },
        bookId: user.bookId,
      })
      return NextResponse.json(entry)
    }

    /* Agregar o quitar una hoja (el límite es 40 hojas) */
    if (head === 'sheets') {
      const b = await req.json().catch(() => null)
      const action = b?.action
      const current = await prisma.settings.upsert({
        where: { id: user.bookId },
        create: { id: user.bookId, startDate: new Date(Date.now() - 152 * 86400000) },
        update: {},
      })

      if (action === 'add') {
        const settings = await prisma.settings.update({
          where: { id: user.bookId },
          data: { totalSheets: Math.min(40, current.totalSheets + 1) },
        })
        return NextResponse.json(settings)
      }

      if (action === 'remove') {
        if (current.totalSheets <= 1) {
          return NextResponse.json(current)
        }
        const newTotal = current.totalSheets - 1
        await prisma.pageEntry.deleteMany({ where: { pageNum: { gte: newTotal * 2 } }, bookId: user.bookId })
        const settings = await prisma.settings.update({
          where: { id: user.bookId },
          data: { totalSheets: newTotal },
        })
        return NextResponse.json(settings)
      }

      return NextResponse.json(current)
    }

    /* Recibir una foto (ya comprimida en el navegador) y guardarla en la base */
    if (head === 'upload') {
      const form = await req.formData()
      const f = form.get('file')
      if (!(f instanceof File)) return fail('no file')
      const bytes = new Uint8Array(await f.arrayBuffer())
      if (bytes.length > 10 * 1024 * 1024) return fail('file too large', 413)
      const mime = f.type && /^image\/(jpeg|png|webp)$/.test(f.type) ? f.type : 'image/jpeg'
      const id = randomUUID()
      await prisma.photo.create({ id, mime, data: bytes, bookId: user.bookId })
      return NextResponse.json({ url: `/api/photos/${id}` })
    }

    return fail('not found', 404)
  } catch (e) {
    console.error('[api POST]', e)
    return fail('Error interno', 500)
  }
}

/* ---------- PATCH /api/entries/<id> · /api/settings ---------- */
export async function PATCH(req: Request, ctx: Ctx) {
  const { path: p } = await ctx.params
  const [head, id] = p ?? []
  try {
    const user = await getSessionUser(req)
    if (!user) return needAuth()
    if (!checkEdit(req)) return fail('Se necesita la palabra secreta para editar', 401)

    /* Mover o editar un elemento (solo del libro de esta cuenta) */
    if (head === 'entries' && id) {
      const numId = Number(id)
      if (!Number.isInteger(numId)) return fail('bad id')
      const d = await getDriver()
      const own = (await d.all('SELECT id FROM PageEntry WHERE id = ? AND bookId = ?', [numId, user.bookId]))[0]
      if (!own) return fail('not found', 404)
      const b = await req.json().catch(() => null)
      if (!b) return fail('bad request')

      const data: Record<string, unknown> = {}
      const clampNum = (v: unknown, min: number, max: number) => {
        const n = typeof v === 'number' && isFinite(v) ? v : undefined
        return n === undefined ? undefined : Math.min(max, Math.max(min, n))
      }
      if (typeof b.content === 'string') data.content = b.content.slice(0, 2000)
      const x = clampNum(b.x, 3, 97); if (x !== undefined) data.x = x
      const y = clampNum(b.y, 4, 96); if (y !== undefined) data.y = y
      const width = clampNum(b.width, 6, 96); if (width !== undefined) data.width = width
      const rotation = clampNum(b.rotation, -180, 180); if (rotation !== undefined) data.rotation = rotation
      const size = clampNum(b.size, 1.4, 9); if (size !== undefined) data.size = size
      if (typeof b.color === 'string') data.color = b.color.slice(0, 20)
      if (typeof b.font === 'string') data.font = b.font.slice(0, 12)

      const entry = await prisma.pageEntry.update({ where: { id: numId }, data })
      return NextResponse.json(entry)
    }

    /* Guardar título, nombres y fecha (de este libro) */
    if (head === 'settings') {
      const b = await req.json().catch(() => null)
      if (!b) return fail('bad request')

      const data: Record<string, unknown> = {}
      for (const k of ['title', 'name1', 'name2'] as const) {
        if (typeof b[k] === 'string' && b[k].trim()) data[k] = b[k].slice(0, 80)
      }
      if (typeof b.startDate === 'string') {
        const d = new Date(`${b.startDate}T12:00:00`)
        if (!isNaN(d.getTime())) data.startDate = d
      }
      if (typeof b.palette === 'string' && PAL_IDS.includes(b.palette)) data.palette = b.palette
      if (typeof b.bgStyle === 'string' && BG_IDS.includes(b.bgStyle)) data.bgStyle = b.bgStyle
      if (typeof b.iconTheme === 'string' && ICON_IDS.includes(b.iconTheme)) data.iconTheme = b.iconTheme

      const settings = await prisma.settings.upsert({
        where: { id: user.bookId },
        create: { id: user.bookId, ...data, startDate: (data.startDate as Date) ?? new Date(Date.now() - 152 * 86400000) },
        update: data,
      })
      return NextResponse.json(settings)
    }

    return fail('not found', 404)
  } catch (e) {
    console.error('[api PATCH]', e)
    return fail('Error interno', 500)
  }
}

/* ---------- DELETE /api/entries/<id> ---------- */
export async function DELETE(req: Request, ctx: Ctx) {
  const { path: p } = await ctx.params
  const [head, id] = p ?? []
  try {
    const user = await getSessionUser(req)
    if (!user) return needAuth()
    if (!checkEdit(req)) return fail('Se necesita la palabra secreta para editar', 401)
    if (head === 'entries' && id) {
      const numId = Number(id)
      if (!Number.isInteger(numId)) return fail('bad id')
      const res = await prisma.pageEntry.deleteMany({ where: { id: numId }, bookId: user.bookId })
      if (res.count === 0) return fail('not found', 404)
      return NextResponse.json({ ok: true })
    }
    return fail('not found', 404)
  } catch (e) {
    console.error('[api DELETE]', e)
    return fail('Error interno', 500)
  }
}
