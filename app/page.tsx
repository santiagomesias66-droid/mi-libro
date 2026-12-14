'use client'

/* ═══════════════════════════════════════════════════════════════════════════
   EL LIBRO COMPLETO — TODO EN UN ARCHIVO (app/page.tsx)

   Este es el ÚNICO archivo donde vive todo lo que se ve:
   el fondo espacial, el libro 3D, el volteo suave de páginas, los stickers,
   los iconos y el editor de fotos/textos.

   Mapa para editarlo (busca cada título con Ctrl+F):

     1. TIPOS             — la forma de los datos (texto, foto, sticker, fecha)
     2. ICONOS            — los dibujos SVG de los botones
     3. STICKERS          — los stickers decorativos (agrega los tuyos aquí)
     4. FONDO ESPACIAL    — estrellas, nebulosas y estrellas fugaces (three.js)
     5. VOLTEO SUAVE      — la animación de páginas (estilo PageFlip)
     6. EL LIBRO          — portada, hojas, páginas y contraportada
     7. LA APP            — la pantalla completa: HUD, editor, ajustes, modales

   Los COLORES están aparte, en app/globals.css (primeras líneas, --pink…).
   El SERVIDOR (donde se guardan datos y fotos) está en app/api/[...path]/route.ts.
   ═══════════════════════════════════════════════════════════════════════════ */

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import * as THREE from 'three'

/* ═══════════════════════════════════════════════════════════════════════════
   1. TIPOS
   ═══════════════════════════════════════════════════════════════════════════ */

/* Un elemento colocado en una página: puede ser texto, foto, sticker o fecha */
export interface PageEntry {
  id: number
  pageNum: number
  type: string // 'text' | 'photo' | 'sticker' | 'date'
  content: string // el texto, la URL de la foto o el id del sticker
  x: number // posición horizontal en % de la página
  y: number // posición vertical en % de la página
  width: number // ancho en % de la página
  rotation: number // giro en grados
  size: number // tamaño de letra (texto/fecha)
  color: string // 'ink' | 'pink' | 'gold' | 'default'
  createdAt?: string
}

/* Los datos globales del libro: título, nombres y fecha de la pareja */
export interface Settings {
  id: number
  title: string
  name1: string
  name2: string
  startDate: string
  totalSheets: number
}

/* Utilidad compartida: mantiene un número entre un mínimo y un máximo */
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))

/* ═══════════════════════════════════════════════════════════════════════════
   2. ICONOS (SVG de los botones)
   ═══════════════════════════════════════════════════════════════════════════ */

export const Heart = (p: React.SVGProps<SVGSVGElement>) => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden {...p}>
    <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
  </svg>
)

const ChevronLeft = (p: React.SVGProps<SVGSVGElement>) => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden {...p}>
    <path d="M15.41 7.41L14 6l-6 6 6 6 1.41-1.41L10.83 12z" />
  </svg>
)

const ChevronRight = (p: React.SVGProps<SVGSVGElement>) => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden {...p}>
    <path d="M8.59 16.59L10 18l6-6-6-6-1.41 1.41L13.17 12z" />
  </svg>
)

const Pencil = (p: React.SVGProps<SVGSVGElement>) => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden {...p}>
    <path d="M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zM20.71 7.04a1 1 0 000-1.41l-2.34-2.34a1 1 0 00-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z" />
  </svg>
)

const Plus = (p: React.SVGProps<SVGSVGElement>) => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden {...p}>
    <path d="M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z" />
  </svg>
)

const Gear = (p: React.SVGProps<SVGSVGElement>) => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden {...p}>
    <path d="M19.14 12.94a7.07 7.07 0 000-1.88l2.03-1.58a.5.5 0 00.12-.64l-1.92-3.32a.5.5 0 00-.61-.22l-2.39.96a7.03 7.03 0 00-1.62-.94l-.36-2.54a.5.5 0 00-.5-.42h-3.84a.5.5 0 00-.5.42l-.36 2.54c-.59.24-1.13.56-1.62.94l-2.39-.96a.5.5 0 00-.61.22L2.65 8.84a.5.5 0 00.12.64l2.03 1.58a7.07 7.07 0 000 1.88L2.77 14.52a.5.5 0 00-.12.64l1.92 3.32c.13.23.41.32.61.22l2.39-.96c.49.38 1.03.7 1.62.94l.36 2.54c.05.24.26.42.5.42h3.84c.24 0 .45-.18.5-.42l.36-2.54c.59-.24 1.13-.56 1.62-.94l2.39.96c.2.1.48.01.61-.22l1.92-3.32a.5.5 0 00-.12-.64l-2.03-1.58zM12 15.6A3.6 3.6 0 1112 8.4a3.6 3.6 0 010 7.2z" />
  </svg>
)

const ZoomOut = (p: React.SVGProps<SVGSVGElement>) => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden {...p}>
    <path d="M15.5 14h-.79l-.28-.27A6.47 6.47 0 0016 9.5 6.5 6.5 0 109.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14zM7 9h5v1H7z" />
  </svg>
)

const ZoomIn = (p: React.SVGProps<SVGSVGElement>) => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden {...p}>
    <path d="M15.5 14h-.79l-.28-.27A6.47 6.47 0 0016 9.5 6.5 6.5 0 109.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14zm.5-7H9v2H7v1h2v2h1v-2h2V9h-2V7z" />
  </svg>
)

const Trash = (p: React.SVGProps<SVGSVGElement>) => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden {...p}>
    <path d="M6 19c0 1.1.9 2 2 2h8a2 2 0 002-2V7H6v12zM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4z" />
  </svg>
)

const Close = (p: React.SVGProps<SVGSVGElement>) => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden {...p}>
    <path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z" />
  </svg>
)

const ImageIcon = (p: React.SVGProps<SVGSVGElement>) => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden {...p}>
    <path d="M21 19V5c0-1.1-.9-2-2-2H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2zM8.5 13.5l2.5 3.01L14.5 12l4.5 6H5l3.5-4.5z" />
  </svg>
)

const Calendar = (p: React.SVGProps<SVGSVGElement>) => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden {...p}>
    <path d="M19 4h-1V2h-2v2H8V2H6v2H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2zm0 16H5V10h14v10zM5 8V6h14v2H5z" />
  </svg>
)

/* ═══════════════════════════════════════════════════════════════════════════
   3. STICKERS — los dibujos que puedes pegar en las páginas.
   Para agregar uno nuevo: crea una función svg() aquí y añade una línea
   al objeto STICKERS con su nombre; aparecerá solo en el selector.
   ═══════════════════════════════════════════════════════════════════════════ */

const HEART_PATH =
  'M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z'

function heart(fill: string, key?: string) {
  return (
    <svg key={key} viewBox="0 0 24 24" fill={fill}>
      <path d={HEART_PATH} />
    </svg>
  )
}

function outlineHeart() {
  return (
    <svg viewBox="0 0 24 24" fill="none">
      <path d={HEART_PATH} stroke="#ff4f8b" strokeWidth={1.6} />
      <path d={HEART_PATH} stroke="#ffd166" strokeWidth={0.9} fill="none" transform="translate(9.5 7.5) scale(0.42)" />
    </svg>
  )
}

function duo() {
  return (
    <svg viewBox="0 0 24 24">
      {heart('#ff4f8b', 'a')}
      <g transform="translate(8.6 6.4) scale(0.55)">{heart('#ffd166', 'b')}</g>
    </svg>
  )
}

function star(fill: string) {
  return (
    <svg viewBox="0 0 24 24" fill={fill}>
      <path d="M12 17.27L18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z" />
    </svg>
  )
}

function sparkle(fill: string) {
  return (
    <svg viewBox="0 0 24 24" fill={fill}>
      <path d="M12 2l2.4 7.6L22 12l-7.6 2.4L12 22l-2.4-7.6L2 12l7.6-2.4z" />
      <circle cx="19" cy="5" r="1.4" />
      <circle cx="5" cy="19" r="1.1" />
    </svg>
  )
}

const STICKERS: Record<string, { label: string; node: React.ReactNode }> = {
  'heart-pink': { label: 'Corazón rosa', node: heart('#ff4f8b') },
  'heart-deep': { label: 'Corazón vino', node: heart('#c22b62') },
  'heart-black': { label: 'Corazón negro', node: heart('#1c0a12') },
  'heart-gold': { label: 'Corazón dorado', node: heart('#ffd166') },
  'heart-white': { label: 'Corazón blanco', node: heart('#fff5f8') },
  'heart-outline': { label: 'Corazones', node: outlineHeart() },
  'heart-duo': { label: 'Dúo', node: duo() },
  'star-gold': { label: 'Estrella', node: star('#ffd166') },
  'sparkle-pink': { label: 'Destello rosa', node: sparkle('#ff87b0') },
  'sparkle-gold': { label: 'Destello dorado', node: sparkle('#ffd166') },
}

function StickerArt({ id }: { id: string }) {
  const s = STICKERS[id] ?? STICKERS['heart-pink']
  return <div className="sticker-art">{s.node}</div>
}

function StickerGrid({ onPick }: { onPick: (id: string) => void }) {
  return (
    <div className="sticker-grid">
      {Object.entries(STICKERS).map(([id, s]) => (
        <button key={id} type="button" title={s.label} onClick={() => onPick(id)}>
          {s.node}
        </button>
      ))}
    </div>
  )
}

/* ═══════════════════════════════════════════════════════════════════════════
   4. FONDO ESPACIAL — estrellas, nebulosas de colores y estrellas fugaces.
   PARA EDITAR: cambia «count» en las líneas StarLayer (1700 / 520 / 240)
   para tener más o menos estrellas, o los «color» de las Nebula.
   ═══════════════════════════════════════════════════════════════════════════ */

function glowTexture(color: string) {
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const ctx = c.getContext('2d')!
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
  g.addColorStop(0, color)
  g.addColorStop(1, 'rgba(0,0,0,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 128, 128)
  return new THREE.CanvasTexture(c)
}

function streakTexture() {
  const c = document.createElement('canvas')
  c.width = 256
  c.height = 32
  const g2d = c.getContext('2d')!
  const grad = g2d.createLinearGradient(0, 0, 256, 0)
  grad.addColorStop(0, 'rgba(255,255,255,0)')
  grad.addColorStop(0.6, 'rgba(255,205,235,0.55)')
  grad.addColorStop(0.92, 'rgba(255,255,255,1)')
  grad.addColorStop(1, 'rgba(255,255,255,0)')
  g2d.fillStyle = grad
  g2d.fillRect(0, 0, 256, 32)
  return new THREE.CanvasTexture(c)
}

function StarLayer({
  count,
  color,
  size,
  opacity = 0.9,
  rMin,
  rMax,
  speed = 0.004,
}: {
  count: number
  color: string
  size: number
  opacity?: number
  rMin: number
  rMax: number
  speed?: number
}) {
  const ref = useRef<THREE.Points>(null!)
  const geo = useMemo(() => {
    const pos = new Float32Array(count * 3)
    for (let i = 0; i < count; i++) {
      let x = 0, y = 0, z = 0
      do {
        const r = rMin + Math.random() * (rMax - rMin)
        const th = Math.random() * Math.PI * 2
        const ph = Math.acos(2 * Math.random() - 1)
        x = r * Math.sin(ph) * Math.cos(th)
        y = r * Math.sin(ph) * Math.sin(th) * 0.62
        z = r * Math.cos(ph) - 30
      } while (z > 8) // evita estrellas demasiado cerca de la cámara
      pos[i * 3] = x
      pos[i * 3 + 1] = y
      pos[i * 3 + 2] = z
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    return g
  }, [count, rMin, rMax])

  useFrame((_, dt) => {
    ref.current.rotation.y += dt * speed
  })

  return (
    <points ref={ref} geometry={geo} frustumCulled={false}>
      <pointsMaterial
        color={color}
        size={size}
        sizeAttenuation
        transparent
        opacity={opacity}
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </points>
  )
}

function Nebula({
  position,
  scale,
  color,
  opacity,
}: {
  position: [number, number, number]
  scale: number
  color: string
  opacity: number
}) {
  const ref = useRef<THREE.Sprite>(null!)
  const tex = useMemo(() => glowTexture(color), [color])
  useFrame((_, dt) => {
    ref.current.material.rotation += dt * 0.02
  })
  return (
    <sprite ref={ref} position={position} scale={[scale, scale, 1]}>
      <spriteMaterial
        map={tex}
        transparent
        opacity={opacity}
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </sprite>
  )
}

function ShootingStar() {
  const ref = useRef<THREE.Mesh>(null!)
  const tex = useMemo(() => streakTexture(), [])
  const st = useRef({
    t: 2,
    wait: 1.5,
    dur: 1.2,
    from: new THREE.Vector3(),
    to: new THREE.Vector3(),
  })
  const dir = useMemo(() => new THREE.Vector3(), [])
  const xAxis = useMemo(() => new THREE.Vector3(1, 0, 0), [])

  useFrame((_, dt) => {
    const s = st.current
    const mat = ref.current.material as THREE.MeshBasicMaterial
    if (s.wait > 0) {
      s.wait -= dt
      mat.opacity = 0
      return
    }
    if (s.t >= 1) {
      s.t = 0
      s.dur = 0.9 + Math.random() * 0.9
      const slope = 0.55 + Math.random() * 0.5 // pendiente descendente
      s.from.set((Math.random() * 2 - 1) * 34, 10 + Math.random() * 14, -48 - Math.random() * 22)
      const len = 24 + Math.random() * 14
      s.to.set(s.from.x - len, s.from.y - len * slope, s.from.z)
      dir.copy(s.to).sub(s.from).normalize()
    }
    s.t += dt / s.dur
    const p = Math.min(1, s.t)
    mat.opacity = Math.sin(p * Math.PI) * 0.95
    ref.current.position.lerpVectors(s.from, s.to, p)
    ref.current.quaternion.setFromUnitVectors(xAxis, dir)
    if (s.t >= 1) s.wait = 3 + Math.random() * 6
  })

  return (
    <mesh ref={ref} frustumCulled={false}>
      <planeGeometry args={[9, 0.55]} />
      <meshBasicMaterial
        map={tex}
        transparent
        opacity={0}
        depthWrite={false}
        blending={THREE.AdditiveBlending}
        side={THREE.DoubleSide}
      />
    </mesh>
  )
}

function Rig({ children }: { children: ReactNode }) {
  const ref = useRef<THREE.Group>(null!)
  useFrame((state, dt) => {
    const k = Math.min(1, dt * 3)
    ref.current.rotation.y = THREE.MathUtils.lerp(ref.current.rotation.y, state.pointer.x * 0.12, k)
    ref.current.rotation.x = THREE.MathUtils.lerp(ref.current.rotation.x, -state.pointer.y * 0.07, k)
  })
  return <group ref={ref}>{children}</group>
}

/* El canvas 3D se monta solo en el navegador (nunca en el servidor) */
function SpaceBackground() {
  const [mounted, setMounted] = useState(false)
  useEffect(() => {
    setMounted(true)
  }, [])
  if (!mounted) return null
  return (
    <div className="space-canvas" aria-hidden>
      <Canvas
        dpr={[1, 2]}
        camera={{ position: [0, 0, 16], fov: 55 }}
        gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
      >
        <Rig>
          <Nebula position={[-20, 9, -62]} scale={58} color="rgba(255,79,139,0.5)" opacity={0.17} />
          <Nebula position={[22, -7, -72]} scale={64} color="rgba(122,43,255,0.45)" opacity={0.14} />
          <Nebula position={[2, 20, -82]} scale={74} color="rgba(64,110,255,0.4)" opacity={0.11} />
          <Nebula position={[-32, -16, -66]} scale={48} color="rgba(255,143,183,0.45)" opacity={0.13} />
          <Nebula position={[30, 16, -70]} scale={40} color="rgba(255,209,102,0.35)" opacity={0.09} />
          <StarLayer count={1700} color="#ffffff" size={0.42} rMin={40} rMax={95} speed={0.0045} />
          <StarLayer count={520} color="#ffc7e0" size={0.72} opacity={0.85} rMin={45} rMax={90} speed={0.006} />
          <StarLayer count={240} color="#ffe9b8" size={0.9} opacity={0.8} rMin={48} rMax={88} speed={0.008} />
          <ShootingStar />
        </Rig>
      </Canvas>
    </div>
  )
}

/* ═══════════════════════════════════════════════════════════════════════════
   5. VOLTEO SUAVE DE PÁGINAS (estilo PageFlip).
   La hoja se divide en N franjas articuladas: cada franja rota un poco más
   que la anterior, así el papel se dobla como papel real en vez de girar
   rígido. Todo se calcula por requestAnimationFrame a 60 fps.

   PARA EDITAR: N = número de franjas (más = curva más suave, más trabajo
   para el móvil). BMAX = curvatura máxima en grados.
   ═══════════════════════════════════════════════════════════════════════════ */

const N = 6 // franjas por hoja
const BMAX = 46 // curvatura máxima en grados

function FlipStrips({
  dir,
  flipMs,
  front,
  back,
}: {
  dir: 1 | -1
  flipMs: number
  front: ReactNode
  back: ReactNode
}) {
  const hostRef = useRef<HTMLDivElement>(null)
  const strips = useRef<(HTMLDivElement | null)[]>([])
  const shades = useRef<(HTMLDivElement | null)[]>([])
  const [w, setW] = useState(0)

  // Medir el ancho real de la hoja antes del primer paint
  useLayoutEffect(() => {
    const el = hostRef.current
    if (!el) return
    const r = el.getBoundingClientRect()
    setW(Math.max(60, r.width))
  }, [])

  useEffect(() => {
    if (!w) return
    let raf = 0
    const t0 = performance.now()
    const DUR = Math.max(240, flipMs - 80) // termina un pelito antes de desmontar
    const sw = w / N
    // El contenedor de las franjas es la propia hoja (.sheet): ahí se aplica
    // el ángulo global A; las franjas solo añaden la curvatura local.
    const sheetEl = hostRef.current?.parentElement ?? null
    const ease = (p: number) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2)

    function frame(now: number) {
      const p = clamp((now - t0) / DUR, 0, 1)
      const e = ease(p)
      // Ángulo global de la hoja: 0 → -180 (adelante) o -180 → 0 (atrás)
      const A = dir === 1 ? -180 * e : -180 * (1 - e)
      if (sheetEl) sheetEl.style.transform = `rotateY(${A.toFixed(2)}deg) translateZ(0px)`
      // Curvatura: nace rápido (la hoja «se levanta») y se disuelve al aterrizar
      const bend = BMAX * Math.sin(Math.PI * Math.pow(p, 0.85))
      const fold = Math.sin(Math.PI * p) // intensidad de la sombra del pliegue

      let x = 0
      let z = 0
      for (let i = 0; i < N; i++) {
        const u = Math.pow(i / (N - 1), 1.35)
        const u2 = Math.pow((i + 1) / (N - 1), 1.35)
        // Ángulo MUNDIAL deseado de la franja (el borde libre se adelanta;
        // al llegar al plano se «apoya», clamp entre 0 y -180)
        const worldTh = clamp(A - dir * bend * u, -180, 0)
        // La franja vive DENTRO del contenedor (que ya rota A): su ángulo local
        // es la diferencia. La cadena se encadena con ángulos locales.
        const th = worldTh - A
        const el = strips.current[i]
        if (el) el.style.transform = `translate3d(${x.toFixed(2)}px,0,${z.toFixed(2)}px) rotateY(${th.toFixed(2)}deg)`
        const sh = shades.current[i]
        if (sh) {
          const a1 = 0.34 * fold * Math.pow(1 - u, 1.6)
          const a2 = 0.34 * fold * Math.pow(1 - u2, 1.6)
          sh.style.background = `linear-gradient(90deg, rgba(28,10,18,${a1.toFixed(3)}), rgba(28,10,18,${a2.toFixed(3)}))`
        }
        // Avanzar al origen de la siguiente franja (cadena articulada, marco local)
        x += sw * Math.cos((th * Math.PI) / 180)
        z -= sw * Math.sin((th * Math.PI) / 180)
      }
      if (p < 1) raf = requestAnimationFrame(frame)
    }
    raf = requestAnimationFrame(frame)
    return () => cancelAnimationFrame(raf)
  }, [w, dir, flipMs])

  const sw = w / N

  return (
    <div
      ref={hostRef}
      className="flip-strips"
      style={{ ['--sw' as string]: `${sw.toFixed(2)}px` } as CSSProperties}
      aria-hidden
    >
      {Array.from({ length: N }, (_, i) => (
        <div
          key={i}
          ref={el => {
            strips.current[i] = el
          }}
          className="strip"
        >
          <div className="strip-win fr">
            <div className="strip-content" style={{ left: `${(-i * sw).toFixed(2)}px` }}>
              {front}
            </div>
          </div>
          <div className="strip-win bk">
            <div className="strip-content" style={{ left: `${(-(N - 1 - i) * sw).toFixed(2)}px` }}>
              {back}
            </div>
          </div>
          <div
            ref={el => {
              shades.current[i] = el
            }}
            className="strip-shade"
          />
        </div>
      ))}
    </div>
  )
}

/* ═══════════════════════════════════════════════════════════════════════════
   6. EL LIBRO — portada, hojas, páginas y contraportada.

   PARA EDITAR:
   - FLIP_MS: duración del volteo en milisegundos (1250 = suave y natural).
     También puedes probar en el navegador con ?flipms=2500 en la URL.
   - TH: grosor visual de cada hoja (efecto de pila de papel).
   - Textos de la portada: se cambian desde la web (botón del engranaje),
     no en el código.
   ═══════════════════════════════════════════════════════════════════════════ */

/* DURACIÓN DEL VOLTEO (ms). Súbelo a 2000 si lo quieres más pausado */
const FLIP_MS = 1250

function flipDuration(): number {
  if (typeof window === 'undefined') return FLIP_MS
  const q = new URLSearchParams(window.location.search).get('flipms')
  const v = q ? Number(q) : NaN
  return Number.isFinite(v) && v >= 300 ? Math.min(8000, v) : FLIP_MS
}

const TH = 1.15 // grosor de cada hoja (px)

type FlipState = { sheet: number; dir: 1 | -1 } | null

interface BookProps {
  settings: Settings
  entries: PageEntry[]
  f: number
  flipping: FlipState
  editMode: boolean
  selectedId: number | null
  openAddFor: number | null
  onOpenAdd: (pageNum: number, rect: DOMRect) => void
  onSelect: (id: number | null) => void
  onPatchLocal: (id: number, patch: Partial<PageEntry>) => void
  onSaveEntry: (id: number) => void
  onAddEntry: (pageNum: number, type: string) => void
  onPhotoPick: (pageNum: number) => void
  onOpenTextEditor: (id: number) => void
  onOpenPhoto: (url: string) => void
  onCoverClick: () => void
}

function fmtDate(iso: string) {
  const d = new Date(`${iso.slice(0, 10)}T12:00:00`)
  if (isNaN(d.getTime())) return iso
  return d.toLocaleDateString('es-CO', { day: 'numeric', month: 'long', year: 'numeric' })
}

/* ---------- Un elemento dentro de la página (texto/foto/sticker/fecha) ---------- */
function EntryView({
  e,
  editMode,
  selected,
  onSelect,
  onPatchLocal,
  onSaveEntry,
  onOpenTextEditor,
  onOpenPhoto,
}: {
  e: PageEntry
  editMode: boolean
  selected: boolean
  onSelect: (id: number | null) => void
  onPatchLocal: (id: number, patch: Partial<PageEntry>) => void
  onSaveEntry: (id: number) => void
  onOpenTextEditor: (id: number) => void
  onOpenPhoto: (url: string) => void
}) {
  const ref = useRef<HTMLDivElement>(null)
  const drag = useRef<{ sx: number; sy: number; ox: number; oy: number; moved: boolean; w: number; h: number } | null>(null)

  function down(ev: React.PointerEvent) {
    if (ev.button !== 0) return
    if (!editMode) {
      if (e.type === 'photo') onOpenPhoto(e.content)
      else onSelect(e.id)
      return
    }
    ev.stopPropagation()
    onSelect(e.id)
    const face = ref.current?.parentElement
    if (!face) return
    const rect = face.getBoundingClientRect()
    drag.current = { sx: ev.clientX, sy: ev.clientY, ox: e.x, oy: e.y, moved: false, w: rect.width, h: rect.height }
    ref.current!.setPointerCapture(ev.pointerId)
  }

  function move(ev: React.PointerEvent) {
    const d = drag.current
    if (!d) return
    const dx = ev.clientX - d.sx
    const dy = ev.clientY - d.sy
    if (!d.moved && Math.hypot(dx, dy) < 4) return
    d.moved = true
    onPatchLocal(e.id, {
      x: clamp(d.ox + (dx / d.w) * 100, 3, 97),
      y: clamp(d.oy + (dy / d.h) * 100, 4, 96),
    })
  }

  function up() {
    const d = drag.current
    drag.current = null
    if (!d) return
    if (d.moved) onSaveEntry(e.id)
    else if (editMode && (e.type === 'text' || e.type === 'date')) onOpenTextEditor(e.id)
  }

  return (
    <div
      ref={ref}
      className={`entry entry-${e.type} color-${e.color} ${editMode ? 'editing' : ''} ${selected ? 'selected' : ''}`}
      style={{
        left: `${e.x}%`,
        top: `${e.y}%`,
        width: `${e.width}%`,
        transform: `translate(-50%, -50%) rotate(${e.rotation}deg)`,
        /* El tamaño de letra viaja como variable: el CSS la aplica con cqw
           y, si el navegador es viejo (sin container queries), con un
           respaldo en px calculado con --bw. Así las letras nunca se rompen. */
        ['--efs' as string]: String(e.size),
      }}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
    >
      {e.type === 'text' && <div className="entry-text">{e.content}</div>}
      {e.type === 'photo' && (
        <div className="entry-photo">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={e.content} alt="Recuerdo" draggable={false} />
        </div>
      )}
      {e.type === 'sticker' && <StickerArt id={e.content} />}
      {e.type === 'date' && (
        <span className="entry-date">
          <Heart className="ed-heart" /> {fmtDate(e.content)}
        </span>
      )}
    </div>
  )
}

/* ---------- Una cara de página ---------- */
function PageFace(props: {
  pageNum: number
  side: 'front' | 'back'
  interactive: boolean
  pageEntries: PageEntry[]
  editMode: boolean
  selectedId: number | null
  openAddFor: number | null
  onOpenAdd: (pageNum: number, rect: DOMRect) => void
  onSelect: (id: number | null) => void
  onPatchLocal: (id: number, patch: Partial<PageEntry>) => void
  onSaveEntry: (id: number) => void
  onAddEntry: (pageNum: number, type: string) => void
  onPhotoPick: (pageNum: number) => void
  onOpenTextEditor: (id: number) => void
  onOpenPhoto: (url: string) => void
}) {
  const { pageNum, side, pageEntries, editMode, interactive } = props
  return (
    <div
      className={`face ${side}`}
      /* Las caras que no miran al espectador (espalda de hojas apiladas)
         no reciben clics: sin esto, Chrome deja "tocar" botones invisibles
         proyectados sobre la página visible */
      style={interactive ? undefined : { pointerEvents: 'none' }}
    >
      {pageEntries.map(e => (
        <EntryView
          key={e.id}
          e={e}
          editMode={editMode}
          selected={props.selectedId === e.id}
          onSelect={props.onSelect}
          onPatchLocal={props.onPatchLocal}
          onSaveEntry={props.onSaveEntry}
          onOpenTextEditor={props.onOpenTextEditor}
          onOpenPhoto={props.onOpenPhoto}
        />
      ))}

      {editMode && pageEntries.length === 0 && (
        <div className="empty-hint">
          <Heart className="eh-icon" />
          <span>Página en blanco: toca «+» para agregar recuerdos</span>
        </div>
      )}

      {editMode && (
        <div className="add-wrap" onClick={ev => ev.stopPropagation()}>
          <button
            className={`add-btn ${props.openAddFor === pageNum ? 'open' : ''}`}
            title="Agregar a esta página: texto, foto, sticker o fecha"
            onClick={ev => props.onOpenAdd(pageNum, ev.currentTarget.getBoundingClientRect())}
          >
            <Plus />
          </button>
        </div>
      )}

      <span className="page-num">{pageNum + 1}</span>
      <div className="under-shadow" aria-hidden />
    </div>
  )
}

/* ---------- El libro ---------- */
function Book(props: BookProps) {
  const { settings, entries, f, flipping, editMode } = props
  const S = settings.totalSheets
  const sheets: number[] = []
  for (let k = 0; k <= S; k++) sheets.push(k) // k = 0 es la portada

  // Respeto a usuarios con movimiento reducido: volteo simple sin doblar
  const reduced = useRef(
    typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
  ).current

  /* Sombras proyectadas por la hoja que vuela: la hoja de donde despega
     (cast-src) y la hoja sobre la que aterriza (cast-dst). */
  let castSrc: number | 'back' | null = null
  let castDst: number | 'back' | null = null
  if (flipping) {
    const k = flipping.sheet
    castSrc = flipping.dir === 1 ? (k + 1 <= S ? k + 1 : 'back') : k - 1 >= 0 ? k - 1 : null
    castDst = flipping.dir === 1 ? (k - 1 >= 0 ? k - 1 : null) : k + 1 <= S ? k + 1 : 'back'
  }

  function sheetTransform(k: number): string {
    const isFlippingNow = flipping !== null && flipping.sheet === k
    const rot = isFlippingNow ? (flipping!.dir === 1 ? -180 : 0) : k < f ? -180 : 0
    // Profundidad: las hojas sin voltear se apilan hacia atrás a la derecha;
    // las volteadas a la izquierda (el eje Z local se invierte al girar 180°,
    // por eso el signo positivo apila hacia el fondo en el mundo).
    let t: number
    if (k >= f) t = -(k - f) * TH
    else t = (f - k - 1) * TH
    return `rotateY(${rot}deg) translateZ(${t.toFixed(2)}px)`
  }

  const startISO = typeof settings.startDate === 'string' ? settings.startDate.slice(0, 10) : ''
  const days = startISO ? Math.max(1, Math.floor((Date.now() - new Date(`${startISO}T12:00:00`).getTime()) / 86400000)) : 1
  const months = Math.max(1, Math.round(days / 30.44))

  return (
    <div className={`book ${f === 0 ? 'closed' : ''}`}>
      {/* Contraportada (se ve al pasar la última hoja) */}
      <div
        className={`back-cover ${castSrc === 'back' ? 'cast-src' : ''} ${castDst === 'back' ? 'cast-dst' : ''}`}
        style={{ transform: `translateZ(${(-(S + 1) * TH - 0.6).toFixed(2)}px)` }}
      >
        <div className="under-shadow" aria-hidden />
        <div className="bc-inner">
          <Heart className="bc-heart" />
          <span className="cursive">{settings.title}</span>
        </div>
      </div>

      {sheets.map(k => {
        const isCover = k === 0
        const flippingNow = flipping !== null && flipping.sheet === k
        // Solo las hojas de contenido se doblan; la portada es rígida (tapa dura)
        const bending = flippingNow && !isCover && !reduced
        const frontFace = (
          <PageFace side="front" pageNum={2 * (k - 1)} interactive={k >= f} pageEntries={entries.filter(e => e.pageNum === 2 * (k - 1))} {...props} />
        )
        const backFace = (
          <PageFace side="back" pageNum={2 * (k - 1) + 1} interactive={k < f} pageEntries={entries.filter(e => e.pageNum === 2 * (k - 1) + 1)} {...props} />
        )
        return (
          <div
            key={k}
            className={`sheet ${isCover ? 'sheet-cover' : ''} ${
              flippingNow ? (bending ? 'bending' : 'flipping') : ''
            } ${castSrc === k ? 'cast-src' : ''} ${castDst === k ? 'cast-dst' : ''}`}
            style={{
              // Mientras dobla, el transform lo maneja el rAF; partimos de la pose inicial
              transform: bending && flipping ? `rotateY(${flipping.dir === 1 ? 0 : -180}deg) translateZ(0px)` : sheetTransform(k),
            }}
          >
            {isCover ? (
              <>
                <div
                  className="face front cover-front"
                  onClick={f === 0 && !flipping ? props.onCoverClick : undefined}
                >
                  <div className="cover-inner">
                    <Heart className="cover-heart" />
                    <h2 className="cover-title cursive">{settings.title}</h2>
                    <div className="cover-names">
                      {settings.name1} <span className="amp">&</span> {settings.name2}
                    </div>
                    <div className="cover-badge">{months} meses juntos</div>
                    <div className="cover-since">desde el {fmtDate(startISO)}</div>
                  </div>
                  <div className="fold-shade" aria-hidden />
                </div>
                <div className="face back cover-back">
                  <div className="inside-cover">
                    <span className="ic-label">Este libro pertenece a</span>
                    <span className="ic-names cursive">
                      {settings.name1} & {settings.name2}
                    </span>
                    <Heart className="ic-heart" />
                  </div>
                  <div className="fold-shade" aria-hidden />
                </div>
              </>
            ) : (
              <>
                {frontFace}
                {backFace}
                {bending && flipping && (
                  <FlipStrips dir={flipping.dir} flipMs={flipDuration()} front={frontFace} back={backFace} />
                )}
              </>
            )}
          </div>
        )
      })}
    </div>
  )
}

/* ═══════════════════════════════════════════════════════════════════════════
   7. LA APP — la pantalla completa: carga de datos, HUD, navegación,
   modo edición, modales de texto/stickers/ajustes y subida de fotos.
   ═══════════════════════════════════════════════════════════════════════════ */

function todayISO() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

/* Reduce y comprime la foto en el propio móvil/PC antes de enviarla
   (máximo 1200 px, JPEG calidad 0.85) para que suba rápido y ocupe poco */
function resizeImage(file: File, max = 1200, q = 0.85): Promise<Blob> {
  return new Promise((res, rej) => {
    const img = new Image()
    const url = URL.createObjectURL(file)
    img.onload = () => {
      const scale = Math.min(1, max / Math.max(img.width, img.height))
      const c = document.createElement('canvas')
      c.width = Math.max(1, Math.round(img.width * scale))
      c.height = Math.max(1, Math.round(img.height * scale))
      c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height)
      URL.revokeObjectURL(url)
      c.toBlob(b => (b ? res(b) : rej(new Error('toBlob failed'))), 'image/jpeg', q)
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      rej(new Error('image load failed'))
    }
    img.src = url
  })
}

export default function Home() {
  const [settings, setSettings] = useState<Settings | null>(null)
  const [entries, setEntries] = useState<PageEntry[]>([])
  const [error, setError] = useState(false)
  const [bootKey, setBootKey] = useState(0)
  const [f, setF] = useState(0)
  const [flipping, setFlipping] = useState<FlipState>(null)
  const [editMode, setEditMode] = useState(false)
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [openAddFor, setOpenAddFor] = useState<{ pageNum: number; x: number; y: number } | null>(null)
  const [textEdit, setTextEdit] = useState<{ id: number; content: string; size: number; color: string } | null>(null)
  const [stickerFor, setStickerFor] = useState<number | null>(null)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [settingsDraft, setSettingsDraft] = useState<{ title: string; name1: string; name2: string; startDate: string } | null>(null)
  const [lightbox, setLightbox] = useState<string | null>(null)
  const [uploading, setUploading] = useState(false)
  const [toast, setToast] = useState<string | null>(null)
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  /* Aviso flotante corto (p. ej. «hoja nueva agregada») */
  function showToast(msg: string) {
    setToast(msg)
    if (toastTimer.current) clearTimeout(toastTimer.current)
    toastTimer.current = setTimeout(() => setToast(null), 2600)
  }

  /* El menú «+» abre como ventana FIJA sobre el libro, nunca dentro del
     contexto 3D ni debajo de las zonas de volteo: así los clics siempre
     le llegan al menú (Chrome, Safari y celular) */
  function openAddMenu(pageNum: number, rect: DOMRect) {
    if (openAddFor && openAddFor.pageNum === pageNum) {
      setOpenAddFor(null)
      return
    }
    const mw = 148
    const mh = 168
    const vw = window.innerWidth
    const vh = window.innerHeight
    let x = rect.left + rect.width / 2 - mw / 2
    x = Math.min(Math.max(8, x), vw - mw - 8)
    let y = rect.bottom + 8
    if (y + mh > vh - 76) y = Math.max(76, rect.top - mh - 8)
    setOpenAddFor({ pageNum, x, y })
  }

  /* ---- Tamaño del libro (zoom) ----
     Los botones de lupa del pie agrandan o achican el libro (70%…200%),
     y también funcionan las teclas «+» y «-». Tu tamaño preferido se
     recuerda en este navegador, así no lo tocas cada vez. */
  const [zoom, setZoom] = useState(1)
  useEffect(() => {
    const z = Number(localStorage.getItem('libro-zoom'))
    if (Number.isFinite(z) && z >= 0.7 && z <= 2) setZoom(z)
  }, [])
  useEffect(() => {
    document.documentElement.style.setProperty('--zoom', zoom.toFixed(2))
    try {
      localStorage.setItem('libro-zoom', zoom.toFixed(2))
    } catch {
      /* sin espacio o sin permiso: no pasa nada, el zoom solo no se recuerda */
    }
  }, [zoom])
  const setZoomClamped = (v: number) => setZoom(Math.min(2, Math.max(0.7, Math.round(v * 10) / 10)))

  /* ---- Palabra secreta para editar ----
     Si el dueño del libro definió EDIT_PASSWORD, el modo edición pide una
     palabra secreta. Se guarda en este navegador (libro-clave) para no
     preguntar cada vez. Quien no la sepa puede VER el libro, pero no editar. */
  const [editLocked, setEditLocked] = useState(false)
  const [pwdAsk, setPwdAsk] = useState<{ intent: 'edit' | 'settings' | 'sheet'; error?: string } | null>(null)
  const [pwdValue, setPwdValue] = useState('')

  function savedClave(): string {
    try {
      return localStorage.getItem('libro-clave') ?? ''
    } catch {
      return ''
    }
  }

  /* Todas las acciones que MODIFICAN el libro pasan por aquí: agregan la
     palabra secreta a la petición y, si el servidor la rechaza, la vuelve
     a preguntar. Ver el libro no necesita palabra. */
  async function apiFetch(url: string, opts: RequestInit = {}): Promise<Response> {
    const r = await fetch(url, {
      ...opts,
      headers: { ...(opts.headers ?? {}), 'x-edit-password': savedClave() },
    })
    if (r.status === 401) {
      try {
        localStorage.removeItem('libro-clave')
      } catch {}
      setEditMode(false)
      setSelectedId(null)
      setOpenAddFor(null)
      setPwdAsk({ intent: 'edit', error: 'La palabra no es correcta (o cambió). Escríbela de nuevo.' })
    }
    return r
  }

  function runIntent(intent: 'edit' | 'settings' | 'sheet') {
    if (intent === 'edit') {
      setEditMode(v => !v)
      setSelectedId(null)
      setOpenAddFor(null)
    } else if (intent === 'settings') {
      openSettings()
    } else {
      addSheet()
    }
  }

  /* Puerta con cerradura: si el libro no pide palabra, entra directo;
     si la pide y ya está guardada en este navegador, la valida en silencio;
     si no, muestra la ventana de la palabra secreta */
  async function guardAndDo(intent: 'edit' | 'settings' | 'sheet') {
    if (intent === 'edit' && editMode) {
      setEditMode(false)
      setSelectedId(null)
      setOpenAddFor(null)
      return
    }
    if (!editLocked) return runIntent(intent)
    const saved = savedClave()
    if (!saved) {
      setPwdAsk({ intent })
      return
    }
    try {
      const r = await fetch('/api/checkpwd', { headers: { 'x-edit-password': saved } })
      const d = await r.json()
      if (d.ok) return runIntent(intent)
    } catch {}
    try {
      localStorage.removeItem('libro-clave')
    } catch {}
    setPwdAsk({ intent })
  }

  async function submitPwd() {
    if (!pwdAsk) return
    const intent = pwdAsk.intent
    const v = pwdValue
    if (!v) return
    try {
      const r = await fetch('/api/checkpwd', { headers: { 'x-edit-password': v } })
      const d = await r.json()
      if (!d.ok) {
        setPwdAsk({ intent, error: 'Esa no es la palabra secreta. Intenta otra vez.' })
        return
      }
      try {
        localStorage.setItem('libro-clave', v)
      } catch {}
      setPwdAsk(null)
      setPwdValue('')
      runIntent(intent)
    } catch {
      setPwdAsk({ intent, error: 'No hay conexión. Intenta de nuevo.' })
    }
  }

  // El ref es la fuente de verdad sincrónica: los eventos pointer (drag) pueden
  // llegar antes de que React haga flush del render, así que guardamos aquí
  // siempre primero y derivamos el estado.
  const entriesRef = useRef(entries)
  function updateEntries(fn: (v: PageEntry[]) => PageEntry[]) {
    entriesRef.current = fn(entriesRef.current)
    setEntries(entriesRef.current)
  }
  const flipTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const pendingPage = useRef<number | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  const S = settings?.totalSheets ?? 3

  /* ---- Paso de páginas ---- */
  const flipTo = useCallback(
    (dir: 1 | -1) => {
      if (flipping) return
      if (dir === 1 && f > S) return
      if (dir === -1 && f === 0) return
      /* Al pasar de página, el menú «+» y el panel del elemento seleccionado
         se cierran: antes quedaban flotando sobre la página nueva y podían
         confundir (agregaban o editaban en la página anterior) */
      setOpenAddFor(null)
      setSelectedId(null)
      setFlipping({ sheet: dir === 1 ? f : f - 1, dir })
      setF(v => v + dir)
      if (flipTimer.current) clearTimeout(flipTimer.current)
      flipTimer.current = setTimeout(() => setFlipping(null), flipDuration())
    },
    [f, flipping, S]
  )

  useEffect(() => {
    return () => {
      if (flipTimer.current) clearTimeout(flipTimer.current)
    }
  }, [])

  /* ---- Carga inicial ---- */
  useEffect(() => {
    setError(false)
    fetch('/api/state')
      .then(r => r.json())
      .then(d => {
        setSettings(d.settings)
        entriesRef.current = d.entries
        setEntries(d.entries)
        setEditLocked(Boolean(d.editLocked))
      })
      .catch(() => setError(true))
  }, [bootKey])

  /* ---- Teclado ---- */
  useEffect(() => {
    function onKey(ev: KeyboardEvent) {
      const tag = (document.activeElement?.tagName ?? '').toLowerCase()
      if (tag === 'input' || tag === 'textarea') return
      if (textEdit || stickerFor !== null || settingsOpen || lightbox) return
      if (ev.key === 'ArrowRight') flipTo(1)
      if (ev.key === 'ArrowLeft') flipTo(-1)
      if (ev.key === '+' || ev.key === '=') setZoomClamped(zoom + 0.1)
      if (ev.key === '-' || ev.key === '_') setZoomClamped(zoom - 0.1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [flipTo, textEdit, stickerFor, settingsOpen, lightbox, zoom])

  /* ---- Cerrar menú «+» al hacer clic afuera ---- */
  useEffect(() => {
    if (openAddFor === null) return
    function onDoc(ev: MouseEvent) {
      const t = ev.target as Element | null
      if (t && t.closest && t.closest('.add-btn, .add-menu')) return
      setOpenAddFor(null)
    }
    document.addEventListener('click', onDoc)
    return () => document.removeEventListener('click', onDoc)
  }, [openAddFor])

  /* ---- CRUD de elementos ---- */
  function patchLocal(id: number, patch: Partial<PageEntry>) {
    updateEntries(v => v.map(e => (e.id === id ? { ...e, ...patch } : e)))
  }

  async function saveEntry(id: number) {
    const e = entriesRef.current.find(x => x.id === id)
    if (!e) return
    await apiFetch(`/api/entries/${id}`, {
      method: 'PATCH',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ content: e.content, x: e.x, y: e.y, width: e.width, rotation: e.rotation, size: e.size, color: e.color }),
    })
  }

  async function addEntry(pageNum: number, type: string) {
    setOpenAddFor(null)
    if (type === 'sticker') {
      setStickerFor(pageNum)
      return
    }
    const body = {
      pageNum,
      type,
      content: type === 'text' ? 'Escribe aquí tu recuerdo…' : type === 'date' ? todayISO() : '',
      x: 50,
      y: 50,
      width: type === 'text' ? 64 : type === 'photo' ? 55 : 44,
      rotation: 0,
      size: type === 'text' ? 4 : 2.8,
      color: type === 'text' ? 'ink' : 'default',
    }
    const r = await apiFetch('/api/entries', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
    const e: PageEntry = await r.json()
    updateEntries(v => [...v, e])
    setSelectedId(e.id)
    if (type === 'text') setTextEdit({ id: e.id, content: e.content, size: e.size, color: e.color })
  }

  async function pickSticker(id: string) {
    const pageNum = stickerFor
    setStickerFor(null)
    if (pageNum === null) return
    const r = await apiFetch('/api/entries', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ pageNum, type: 'sticker', content: id, x: 50, y: 50, width: 16, rotation: 0, size: 1, color: 'default' }),
    })
    const e: PageEntry = await r.json()
    updateEntries(v => [...v, e])
    setSelectedId(e.id)
  }

  async function deleteEntry(id: number) {
    updateEntries(v => v.filter(e => e.id !== id))
    setSelectedId(null)
    setTextEdit(null)
    await apiFetch(`/api/entries/${id}`, { method: 'DELETE' })
  }

  function onPhotoPick(pageNum: number) {
    setOpenAddFor(null)
    pendingPage.current = pageNum
    fileRef.current?.click()
  }

  async function onPhotoFile(ev: React.ChangeEvent<HTMLInputElement>) {
    const file = ev.target.files?.[0]
    ev.target.value = ''
    const pageNum = pendingPage.current
    if (!file || pageNum === null) return
    setUploading(true)
    try {
      const blob = await resizeImage(file)
      const fd = new FormData()
      fd.append('file', new File([blob], 'foto.jpg', { type: 'image/jpeg' }))
      const up = await apiFetch('/api/upload', { method: 'POST', body: fd })
      const { url } = await up.json()
      const r = await apiFetch('/api/entries', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ pageNum, type: 'photo', content: url, x: 50, y: 45, width: 55, rotation: 0, size: 1, color: 'default' }),
      })
      const e: PageEntry = await r.json()
      updateEntries(v => [...v, e])
      setSelectedId(e.id)
    } catch {
      alert('No se pudo subir la foto, intenta de nuevo.')
    } finally {
      setUploading(false)
    }
  }

  function openTextEditor(id: number) {
    const e = entriesRef.current.find(x => x.id === id)
    if (!e) return
    setTextEdit({ id, content: e.content, size: e.size, color: e.color })
  }

  async function saveTextEdit() {
    if (!textEdit) return
    const { id, content, size, color } = textEdit
    patchLocal(id, { content, size, color })
    await apiFetch(`/api/entries/${id}`, {
      method: 'PATCH',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ content, size, color }),
    })
    setTextEdit(null)
  }

  async function addSheet() {
    if (!settings) return
    const r = await apiFetch('/api/sheets', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ action: 'add' }),
    })
    const s: Settings = await r.json()
    setSettings(s)
    setSelectedId(null)
    /* Nos quedamos en la página actual: antes saltaba al final y parecía
       que «la página se cambia sola» */
    showToast('Hoja nueva agregada al final del libro')
  }

  function openSettings() {
    if (!settings) return
    setSettingsDraft({
      title: settings.title,
      name1: settings.name1,
      name2: settings.name2,
      startDate: typeof settings.startDate === 'string' ? settings.startDate.slice(0, 10) : '',
    })
    setSettingsOpen(true)
  }

  async function saveSettings() {
    if (!settingsDraft) return
    const r = await apiFetch('/api/settings', {
      method: 'PATCH',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(settingsDraft),
    })
    const s: Settings = await r.json()
    setSettings(s)
    setSettingsOpen(false)
  }

  /* ---- Corazones flotantes decorativos ---- */
  const hearts = useMemo(
    () =>
      Array.from({ length: 14 }, () => ({
        left: Math.random() * 100,
        size: 10 + Math.random() * 14,
        dur: 12 + Math.random() * 10,
        delay: -Math.random() * 20,
        op: 0.2 + Math.random() * 0.35,
      })),
    []
  )

  if (error) {
    return (
      <div className="boot">
        <div className="boot-inner">
          <div className="boot-heart">
            <Heart />
          </div>
          <p className="cursive">Ups… las estrellas se apagaron</p>
          <p className="err">No pudimos cargar el libro. Revisa tu conexión e intenta de nuevo.</p>
          <button className="btn-primary" onClick={() => setBootKey(k => k + 1)}>
            Reintentar
          </button>
        </div>
      </div>
    )
  }

  if (!settings) {
    return (
      <div className="boot">
        <div className="boot-inner">
          <div className="boot-heart">
            <Heart />
          </div>
          <p className="cursive">Preparando las estrellas…</p>
        </div>
      </div>
    )
  }

  const days = Math.max(1, Math.floor((Date.now() - new Date(settings.startDate).getTime()) / 86400000))
  const selected = entries.find(e => e.id === selectedId) ?? null

  return (
    <div className="app-root">
      <SpaceBackground />
      <div className="hearts-layer" aria-hidden>
        {hearts.map((h, i) => (
          <div
            key={i}
            className="float-heart"
            style={{
              left: `${h.left}%`,
              width: h.size,
              height: h.size,
              animationDuration: `${h.dur}s`,
              animationDelay: `${h.delay}s`,
              ['--op' as string]: h.op,
            }}
          >
            <Heart />
          </div>
        ))}
      </div>

      <header className="hud hud-top">
        <h1 className="hud-title cursive">{settings.title}</h1>
        <div className="hud-names">
          {settings.name1} &nbsp;&amp;&nbsp; {settings.name2}
        </div>
        <div className="day-pill">
          <Heart className="dp-heart" /> {days} días juntos
        </div>
        {editMode && <div className="edit-banner">Modo edición: toca un elemento para inclinarlo (Giro), cambiar su ancho o borrarlo · el «+» de cada página agrega fotos y textos</div>}
      </header>

      <main className="stage">
        {/* Envoltura del vaivén: la animación vive FUERA del mundo 3D.
          En el iPad (Safari) una animación de transform sobre la cadena
          preserve-3d aplasta el orden de profundidad y las letras de las
          páginas escondidas se "saltan" encima de la página visible. */}
        <div className="scene-float">
        <div className={`scene ${f === 0 ? 'scene-closed' : ''}`}>
          <div className="book-glow" aria-hidden />
          <div className="book-float">
            <Book
              settings={settings}
              entries={entries}
              f={f}
              flipping={flipping}
              editMode={editMode}
              selectedId={selectedId}
              openAddFor={openAddFor ? openAddFor.pageNum : null}
              onOpenAdd={openAddMenu}
              onSelect={setSelectedId}
              onPatchLocal={patchLocal}
              onSaveEntry={saveEntry}
              onAddEntry={addEntry}
              onPhotoPick={onPhotoPick}
              onOpenTextEditor={openTextEditor}
              onOpenPhoto={setLightbox}
              onCoverClick={() => flipTo(1)}
            />
          </div>
          <div className="book-shadow" aria-hidden />
        </div>
        </div>
        {f > 0 && (
          <>
            <button
              className={`flip-zone left ${f === 0 || flipping ? 'off' : ''}`}
              onClick={() => flipTo(-1)}
              aria-label="Página anterior"
            >
              <ChevronLeft />
            </button>
            <button
              className={`flip-zone right ${f > S || flipping ? 'off' : ''}`}
              onClick={() => flipTo(1)}
              aria-label="Página siguiente"
            >
              <ChevronRight />
            </button>
          </>
        )}
      </main>

      {f === 0 && !flipping && <div className="open-hint cursive">Toca el libro para abrirlo</div>}

      {f > 0 && (
        <footer className="hud hud-bottom">
          <button className="tb-btn" disabled={f === 0 || !!flipping} onClick={() => flipTo(-1)} title="Anterior">
            <ChevronLeft />
          </button>
          <span className="page-ind">{f === 0 ? 'Portada' : f === S + 1 ? 'Contraportada' : `Hoja ${f} de ${S + 1}`}</span>
          <button className="tb-btn" disabled={f > S || !!flipping} onClick={() => flipTo(1)} title="Siguiente">
            <ChevronRight />
          </button>
          <span className="tb-sep" />
          <button className="tb-btn" onClick={() => setZoomClamped(zoom - 0.1)} title="Libro más pequeño">
            <ZoomOut />
          </button>
          <span className="zoom-val">{Math.round(zoom * 100)}%</span>
          <button className="tb-btn" onClick={() => setZoomClamped(zoom + 0.1)} title="Libro más grande">
            <ZoomIn />
          </button>
          <span className="tb-sep" />
          <button
            className={`tb-btn ${editMode ? 'active' : ''}`}
            onClick={() => guardAndDo('edit')}
            title="Modo edición"
          >
            <Pencil />
          </button>
          <button className="tb-btn" onClick={() => guardAndDo('sheet')} title="Nueva hoja (se agrega al final)">
            <Plus />
          </button>
          <button className="tb-btn" onClick={() => guardAndDo('settings')} title="Ajustes">
            <Gear />
          </button>
        </footer>
      )}

      {selected && editMode && (
        <div className="sel-panel">
          <span className="sel-label">
            {selected.type === 'text' ? 'Texto' : selected.type === 'photo' ? 'Foto' : selected.type === 'sticker' ? 'Sticker' : 'Fecha'}
          </span>
          {selected.type === 'text' && (
            <button className="tb-btn small" onClick={() => openTextEditor(selected.id)} title="Editar texto">
              <Pencil />
            </button>
          )}
          <label className="sel-slider">
            Ancho
            <input
              type="range"
              min={8}
              max={95}
              value={selected.width}
              onChange={ev => patchLocal(selected.id, { width: Number(ev.target.value) })}
              onPointerUp={() => saveEntry(selected.id)}
              onBlur={() => saveEntry(selected.id)}
            />
          </label>
          <label className="sel-slider">
            Giro
            <input
              type="range"
              min={-45}
              max={45}
              value={selected.rotation}
              onChange={ev => patchLocal(selected.id, { rotation: Number(ev.target.value) })}
              onPointerUp={() => saveEntry(selected.id)}
              onBlur={() => saveEntry(selected.id)}
            />
          </label>
          {(selected.type === 'text' || selected.type === 'date') && (
            <label className="sel-slider">
              Tamaño
              <input
                type="range"
                min={2}
                max={8}
                step={0.2}
                value={selected.size}
                onChange={ev => patchLocal(selected.id, { size: Number(ev.target.value) })}
                onPointerUp={() => saveEntry(selected.id)}
                onBlur={() => saveEntry(selected.id)}
              />
            </label>
          )}
          <button className="tb-btn danger" onClick={() => deleteEntry(selected.id)} title="Eliminar">
            <Trash />
          </button>
          <button className="tb-btn" onClick={() => setSelectedId(null)} title="Listo">
            <Close />
          </button>
        </div>
      )}

      {openAddFor && (
        <div
          className="add-menu"
          style={{ left: openAddFor.x, top: openAddFor.y }}
          onClick={ev => ev.stopPropagation()}
        >
          <button onClick={() => addEntry(openAddFor.pageNum, 'text')}>
            <Pencil /> Texto
          </button>
          <button onClick={() => onPhotoPick(openAddFor.pageNum)}>
            <ImageIcon /> Foto
          </button>
          <button onClick={() => addEntry(openAddFor.pageNum, 'sticker')}>
            <Heart /> Sticker
          </button>
          <button onClick={() => addEntry(openAddFor.pageNum, 'date')}>
            <Calendar /> Fecha
          </button>
        </div>
      )}

      <input ref={fileRef} type="file" accept="image/*" style={{ display: 'none' }} onChange={onPhotoFile} />
      {uploading && <div className="uploading-pill">Subiendo foto…</div>}
      {toast && <div className="uploading-pill">{toast}</div>}

      {textEdit && (
        <div className="modal-overlay" onMouseDown={ev => { if (ev.target === ev.currentTarget) setTextEdit(null) }}>
          <div className="modal">
            <h3 className="cursive">Escribe en la página</h3>
            <textarea
              rows={5}
              value={textEdit.content}
              onChange={ev => setTextEdit({ ...textEdit, content: ev.target.value })}
              placeholder="Un momento, una promesa, un te quiero…"
            />
            <label className="sel-slider" style={{ marginTop: 12 }}>
              Tamaño
              <input
                type="range"
                min={2}
                max={8}
                step={0.2}
                value={textEdit.size}
                onChange={ev => setTextEdit({ ...textEdit, size: Number(ev.target.value) })}
              />
            </label>
            <div className="style-row">
              {[
                ['ink', 'Tinta'],
                ['pink', 'Rosa'],
                ['gold', 'Dorado'],
              ].map(([c, label]) => (
                <button key={c} className={`style-chip ${textEdit.color === c ? 'on' : ''}`} onClick={() => setTextEdit({ ...textEdit, color: c })}>
                  {label}
                </button>
              ))}
            </div>
            <div className="modal-actions">
              <button className="btn-ghost" onClick={() => setTextEdit(null)}>
                Cancelar
              </button>
              <button className="btn-primary" onClick={saveTextEdit}>
                Guardar
              </button>
            </div>
          </div>
        </div>
      )}

      {stickerFor !== null && (
        <div className="modal-overlay" onMouseDown={ev => { if (ev.target === ev.currentTarget) setStickerFor(null) }}>
          <div className="modal">
            <h3 className="cursive">Elige un sticker</h3>
            <StickerGrid onPick={pickSticker} />
          </div>
        </div>
      )}

      {settingsOpen && settingsDraft && (
        <div className="modal-overlay" onMouseDown={ev => { if (ev.target === ev.currentTarget) setSettingsOpen(false) }}>
          <div className="modal">
            <h3 className="cursive">Ajustes del libro</h3>
            <label className="field">
              Título
              <input value={settingsDraft.title} onChange={ev => setSettingsDraft({ ...settingsDraft, title: ev.target.value })} />
            </label>
            <div className="field-row">
              <label className="field">
                Nombre 1
                <input value={settingsDraft.name1} onChange={ev => setSettingsDraft({ ...settingsDraft, name1: ev.target.value })} />
              </label>
              <label className="field">
                Nombre 2
                <input value={settingsDraft.name2} onChange={ev => setSettingsDraft({ ...settingsDraft, name2: ev.target.value })} />
              </label>
            </div>
            <label className="field">
              Fecha en que empezó todo
              <input type="date" value={settingsDraft.startDate} onChange={ev => setSettingsDraft({ ...settingsDraft, startDate: ev.target.value })} />
            </label>
            <div className="modal-actions">
              <button className="btn-ghost" onClick={() => setSettingsOpen(false)}>
                Cancelar
              </button>
              <button className="btn-primary" onClick={saveSettings}>
                Guardar
              </button>
            </div>
          </div>
        </div>
      )}

      {pwdAsk && (
        <div
          className="modal-overlay"
          onMouseDown={ev => {
            if (ev.target === ev.currentTarget) {
              setPwdAsk(null)
              setPwdValue('')
            }
          }}
        >
          <div className="modal">
            <h3 className="cursive">Palabra secreta</h3>
            <p className="pwd-hint">Este libro solo lo editan quienes saben la palabra secreta. Todos los demás pueden verlo.</p>
            <input
              type="password"
              value={pwdValue}
              autoFocus
              placeholder="Escribe la palabra secreta…"
              onChange={ev => setPwdValue(ev.target.value)}
              onKeyDown={ev => {
                if (ev.key === 'Enter') submitPwd()
              }}
            />
            {pwdAsk.error && <p className="pwd-error">{pwdAsk.error}</p>}
            <div className="modal-actions">
              <button
                className="btn-ghost"
                onClick={() => {
                  setPwdAsk(null)
                  setPwdValue('')
                }}
              >
                Cancelar
              </button>
              <button className="btn-primary" onClick={submitPwd}>
                Entrar
              </button>
            </div>
          </div>
        </div>
      )}

      {lightbox && (
        <div className="modal-overlay lightbox" onClick={() => setLightbox(null)}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={lightbox} alt="Recuerdo" />
        </div>
      )}
    </div>
  )
}
