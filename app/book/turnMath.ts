import type { Direction } from './turnPlan'

export const STRIPS = 6
export const clamp01 = (v: number) => Math.min(1, Math.max(0, v))

/** v se mide en giros/s, independientemente del ancho y la tasa de refresco. */
export function snapTarget(p: number, v: number) {
  return p + 0.12 * Math.max(-3, Math.min(3, v)) >= 0.5 ? 1 : 0
}

/** Hermite cúbico con velocidad inicial acotada y velocidad final cero.
 * El límite de tres veces la pendiente media evita sobrepasar el destino. */
export function settle(from: number, to: number, velocity: number, duration: number, elapsed: number) {
  const t = clamp01(elapsed / duration)
  const delta = to - from
  if (!delta || t === 1) return to
  const slope = Math.max(0, Math.min(3, velocity * duration / (1000 * delta)))
  return from + delta * (t * t * (3 - 2 * t) + slope * t * (1 - t) ** 2)
}

export type StripPose = {
  x: number; z: number; angle: number; front: boolean
  fold: number; glint: number
}

/** Reutilizar el mismo búfer durante todo el gesto. */
export function makeFrame(rigid: boolean) {
  return {
    angle: 0, lift: 0, min: 0, max: 0, height: 0,
    strips: Array.from({ length: rigid ? 0 : STRIPS }, (): StripPose =>
      ({ x: 0, z: 0, angle: 0, front: true, fold: 0, glint: 0 })),
  }
}
export type Frame = ReturnType<typeof makeFrame>
const radians = Math.PI / 180
const weights = Array.from({ length: STRIPS }, (_, i) => (i / (STRIPS - 1)) ** 1.35)

/** Coordenadas normalizadas por el ancho de una hoja. El lomo es (0,0).
 * x,z locales encadenan las franjas. X,Z globales proyectan la sombra. */
export function computeTurnFrame(frame: Frame, p: number, dir: Direction) {
  const a = -180 * (dir === 1 ? p : 1 - p)
  const h = p <= 0 || p >= 1 ? 0 : Math.sin(Math.PI * p)
  frame.angle = a
  frame.lift = h
  frame.height = frame.min = frame.max = 0
  const count = frame.strips.length || 1
  let x = 0, z = 0, X = 0, Z = 0
  for (let i = 0; i < count; i++) {
    const theta = Math.max(-180, Math.min(0, a - dir * 46 * h * weights[i]))
    const pose = frame.strips[i]
    if (pose) {
      pose.x = x
      pose.z = z
      pose.angle = theta - a
      pose.front = theta > -90
      pose.fold = h * 0.34
      // El máximo especular se desplaza de una franja a la siguiente.
      pose.glint = h * (0.15 + 0.85 * weights[i]) * Math.exp(-(((theta + 80) / 32) ** 2))
      x += Math.cos(pose.angle * radians) / count
      z -= Math.sin(pose.angle * radians) / count
    }
    X += Math.cos(theta * radians) / count
    Z -= Math.sin(theta * radians) / count
    const s = X - 0.24 * Z
    frame.height = Math.max(frame.height, Z)
    frame.min = Math.max(-1, Math.min(frame.min, s))
    frame.max = Math.min(1, Math.max(frame.max, s))
  }
  return frame
}
