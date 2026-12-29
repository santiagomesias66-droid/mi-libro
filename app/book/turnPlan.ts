// Una hoja física tiene dos caras. f es el número de hojas ya giradas,
// incluida la tapa. Las coordenadas de los recuerdos nunca intervienen aquí.
export type Direction = 1 | -1
export type View = { f: number; side: 'L' | 'R' }
export type TurnPlan = {
  kind: 'turn' | 'pan'
  from: View
  to: View
  sheet: number
  dir: Direction
  single: boolean
}

export function planTurn(from: View, dir: Direction, count: number, single: boolean): TurnPlan | null {
  const { f, side } = from
  if (dir > 0 ? f > count : f <= 0) return null
  const pan = single && f > 0 && (dir === 1 ? side === 'L' : side === 'R')
  const next = pan ? f : f + dir
  const nextSide = pan ? (dir === 1 ? 'R' : 'L')
    : dir === 1 && f > 0 ? 'L' : 'R'
  return {
    kind: pan ? 'pan' : 'turn', dir, single, from,
    to: { f: next, side: nextSide },
    sheet: dir === 1 ? f : f - 1,
  }
}

// Desplazamiento de la cámara en fracciones del ancho del pliego.
export function camera(view: View, single: boolean) {
  return view.f === 0 ? -0.25 : !single ? 0 : view.side === 'L' ? 0.25 : -0.25
}
