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
import { randomUUID } from 'crypto'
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
  return d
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
    'INSERT INTO Settings (id, title, name1, name2, startDate, totalSheets) VALUES (?, ?, ?, ?, ?, ?)',
    [
      id,
      str(c.title, 'Nuestra Historia'),
      str(c.name1, 'Mi amor'),
      str(c.name2, 'Yo'),
      num(c.startDate, Date.now()),
      num(c.totalSheets, 3),
    ]
  )
}

const SETTINGS_COLS = 'id, title, name1, name2, startDate, totalSheets'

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
            'UPDATE Settings SET title = ?, name1 = ?, name2 = ?, startDate = ?, totalSheets = ? WHERE id = ?',
            [
              str(next.title, 'Nuestra Historia'),
              str(next.name1, 'Mi amor'),
              str(next.name2, 'Yo'),
              num(next.startDate, Date.now()),
              num(next.totalSheets, 3),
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
        'UPDATE Settings SET title = ?, name1 = ?, name2 = ?, startDate = ?, totalSheets = ? WHERE id = ?',
        [
          str(next.title, 'Nuestra Historia'),
          str(next.name1, 'Mi amor'),
          str(next.name2, 'Yo'),
          num(next.startDate, Date.now()),
          num(next.totalSheets, 3),
          id,
        ]
      )
      const row = (await d.all(`SELECT ${SETTINGS_COLS} FROM Settings WHERE id = ?`, [id]))[0]
      return rowToSettings(toJs(row) as Row)
    },
  },

  pageEntry: {
    async findMany(_opts?: { orderBy?: { id?: string } }): Promise<Row[]> {
      const d = await getDriver()
      const rows = await d.all('SELECT * FROM PageEntry ORDER BY id ASC')
      return rows.map(r => toJs(r) as Row)
    },

    async count(): Promise<number> {
      const d = await getDriver()
      const r = (await d.all('SELECT COUNT(*) AS n FROM PageEntry'))[0]
      return Number(r?.n ?? 0)
    },

    async create(args: { data: Row }): Promise<Row> {
      const d = await getDriver()
      const c = toStore(args.data)
      const info = await d.run(
        'INSERT INTO PageEntry (pageNum, type, content, x, y, width, rotation, size, color, createdAt) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
        [
          num(c.pageNum, 0), str(c.type, 'text'), str(c.content, ''),
          num(c.x, 50), num(c.y, 50), num(c.width, 50), num(c.rotation, 0), num(c.size, 4),
          str(c.color, 'ink'), num(c.createdAt, Date.now()),
        ]
      )
      const row = (await d.all('SELECT * FROM PageEntry WHERE id = ?', [info.lastId]))[0]
      return toJs(row) as Row
    },

    async update(args: { where: { id: number }; data: Row }): Promise<Row> {
      const d = await getDriver()
      const id = args.where.id
      const cur = (await d.all('SELECT * FROM PageEntry WHERE id = ?', [id]))[0]
      if (!cur) throw new Error(`PageEntry ${id} no existe`)
      const next = { ...cur, ...toStore(args.data) }
      await d.run(
        'UPDATE PageEntry SET pageNum = ?, type = ?, content = ?, x = ?, y = ?, width = ?, rotation = ?, size = ?, color = ? WHERE id = ?',
        [
          num(next.pageNum, 0), str(next.type, 'text'), str(next.content, ''),
          num(next.x, 50), num(next.y, 50), num(next.width, 50), num(next.rotation, 0), num(next.size, 4),
          str(next.color, 'ink'), id,
        ]
      )
      const row = (await d.all('SELECT * FROM PageEntry WHERE id = ?', [id]))[0]
      return toJs(row) as Row
    },

    async deleteMany(args: { where: { id?: number; pageNum?: { gte: number } } }): Promise<{ count: number }> {
      const d = await getDriver()
      if (typeof args.where.id === 'number') {
        const info = await d.run('DELETE FROM PageEntry WHERE id = ?', [args.where.id])
        return { count: info.changes }
      }
      if (args.where.pageNum && typeof args.where.pageNum.gte === 'number') {
        const info = await d.run('DELETE FROM PageEntry WHERE pageNum >= ?', [args.where.pageNum.gte])
        return { count: info.changes }
      }
      return { count: 0 }
    },
  },

  photo: {
    /* Guarda la foto como BLOB en la base de datos (Turso o SQLite local) */
    async create(args: { id: string; mime: string; data: Uint8Array }): Promise<void> {
      const d = await getDriver()
      await d.run('INSERT OR REPLACE INTO Photo (id, mime, data, createdAt) VALUES (?, ?, ?, ?)', [
        args.id,
        args.mime,
        args.data,
        Date.now(),
      ])
    },

    async get(id: string): Promise<{ id: string; mime: string; data: Uint8Array } | null> {
      const d = await getDriver()
      const r = (await d.all('SELECT id, mime, data FROM Photo WHERE id = ?', [id]))[0]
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

/* ---------- GET /api/state · /api/checkpwd · /api/photos/<id> ---------- */
export async function GET(req: Request, ctx: Ctx) {
  const { path: p } = await ctx.params
  const [head, id] = p ?? []
  try {
    /* ¿El libro pide palabra secreta para editar? El navegador la usa para
       saber si debe preguntar antes de entrar al modo edición */
    if (head === 'checkpwd') {
      return NextResponse.json({ ok: checkEdit(req) })
    }

    /* Todo el libro: ajustes + elementos de todas las páginas */
    if (head === 'state' && !id) {
      const settings = await prisma.settings.upsert({
        where: { id: 1 },
        create: { id: 1, startDate: new Date(Date.now() - 152 * 86400000) },
        update: {},
      })
      const entries = await prisma.pageEntry.findMany({ orderBy: { id: 'asc' } })
      return NextResponse.json({ settings, entries, editLocked: Boolean(process.env.EDIT_PASSWORD) })
    }

    /* Una foto guardada en la base. Los ids son UUID generados por /api/upload */
    if (head === 'photos' && id) {
      const ID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
      if (!ID_RE.test(id)) return fail('bad id')
      const photo = await prisma.photo.get(id)
      if (!photo) return fail('not found', 404)
      return new NextResponse(new Uint8Array(photo.data), {
        headers: {
          'content-type': photo.mime,
          'cache-control': 'public, max-age=31536000, immutable',
        },
      })
    }

    return fail('not found', 404)
  } catch (e) {
    console.error('[api GET]', e)
    return fail('Error interno', 500)
  }
}

/* ---------- POST /api/entries · /api/sheets · /api/upload ---------- */
export async function POST(req: Request, ctx: Ctx) {
  if (!checkEdit(req)) return fail('Se necesita la palabra secreta para editar', 401)
  const { path: p } = await ctx.params
  const [head] = p ?? []
  try {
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
        },
      })
      return NextResponse.json(entry)
    }

    /* Agregar o quitar una hoja (el límite es 40 hojas) */
    if (head === 'sheets') {
      const b = await req.json().catch(() => null)
      const action = b?.action
      const current = await prisma.settings.upsert({
        where: { id: 1 },
        create: { id: 1, startDate: new Date(Date.now() - 152 * 86400000) },
        update: {},
      })

      if (action === 'add') {
        const settings = await prisma.settings.update({
          where: { id: 1 },
          data: { totalSheets: Math.min(40, current.totalSheets + 1) },
        })
        return NextResponse.json(settings)
      }

      if (action === 'remove') {
        if (current.totalSheets <= 1) {
          return NextResponse.json(current)
        }
        const newTotal = current.totalSheets - 1
        await prisma.pageEntry.deleteMany({ where: { pageNum: { gte: newTotal * 2 } } })
        const settings = await prisma.settings.update({
          where: { id: 1 },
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
      await prisma.photo.create({ id, mime, data: bytes })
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
  if (!checkEdit(req)) return fail('Se necesita la palabra secreta para editar', 401)
  const { path: p } = await ctx.params
  const [head, id] = p ?? []
  try {
    /* Mover o editar un elemento */
    if (head === 'entries' && id) {
      const numId = Number(id)
      if (!Number.isInteger(numId)) return fail('bad id')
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

      const entry = await prisma.pageEntry.update({ where: { id: numId }, data })
      return NextResponse.json(entry)
    }

    /* Guardar título, nombres y fecha */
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

      const settings = await prisma.settings.upsert({
        where: { id: 1 },
        create: { id: 1, ...data, startDate: (data.startDate as Date) ?? new Date(Date.now() - 152 * 86400000) },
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
  if (!checkEdit(req)) return fail('Se necesita la palabra secreta para editar', 401)
  const { path: p } = await ctx.params
  const [head, id] = p ?? []
  try {
    if (head === 'entries' && id) {
      const numId = Number(id)
      if (!Number.isInteger(numId)) return fail('bad id')
      await prisma.pageEntry.deleteMany({ where: { id: numId } })
      return NextResponse.json({ ok: true })
    }
    return fail('not found', 404)
  } catch (e) {
    console.error('[api DELETE]', e)
    return fail('Error interno', 500)
  }
}
