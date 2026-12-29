import { camera, type TurnPlan } from './turnPlan'
import { clamp01, computeTurnFrame, makeFrame } from './turnMath'

/** Una sola búsqueda por giro. Cada receptor recorta la proyección a su
 * mitad de pliego. El dorso se dibuja de derecha a izquierda. */
function receiver(host: HTMLElement | null, left: boolean) {
  const node = host?.querySelector<HTMLElement>(
    left ? ':scope > .back > .under-shadow' : ':scope > .front > .under-shadow, :scope > .under-shadow'
  )
  if (!node) return null
  const hard = node.children[0] as HTMLElement
  const soft = node.children[1] as HTMLElement
  node.style.transformOrigin = left ? 'right center' : 'left center'
  return {
    paint(span: number, h: number, height: number) {
      const size = Math.min(1, span + 0.065 * h)
      node.style.transform = `scaleX(${size})`
      const alpha = h * (0.28 + 0.16 * (1 - height))
      hard.style.opacity = String(alpha * (1 - height))
      soft.style.opacity = String(alpha * height)
    },
    clear() {
      node.style.transform = node.style.transformOrigin = hard.style.opacity = soft.style.opacity = ''
    },
  }
}

/** Enlaza el modelo con un árbol ya montado. Ninguna lectura de geometría
 * ni consulta al DOM dentro de paint(). React conserva la pose de reposo. */
export function bindTurn(root: HTMLElement, plan: TurnPlan) {
  const scene = root.querySelector<HTMLElement>('.scene')!
  const sheet = (n: number) => root.querySelector<HTMLElement>(`[data-sheet="${n}"]`)
  const active = plan.kind === 'turn' ? sheet(plan.sheet) : null
  const left = active && receiver(sheet(plan.sheet - 1), true)
  const right = active && receiver(sheet(plan.sheet + 1) ?? root.querySelector('.back-cover'), false)
  const from = camera(plan.from, plan.single)
  const to = camera(plan.to, plan.single)
  const front = active?.querySelector<HTMLElement>(':scope > .front')
  const back = active?.querySelector<HTMLElement>(':scope > .back')
  const folds = Array.from(active?.querySelectorAll<HTMLElement>(':scope > .face > .fold-shade') ?? [])
  const strips = Array.from(active?.querySelectorAll<HTMLElement>('.strip') ?? [], el => ({
    el, fr: el.querySelector<HTMLElement>('.fr')!, bk: el.querySelector<HTMLElement>('.bk')!,
    shade: el.querySelector<HTMLElement>('.paper-fold')!, glint: el.querySelector<HTMLElement>('.paper-glint')!,
    light: el.querySelector<HTMLElement>('.paper-light')!, visible: null as boolean | null,
  }))
  // Aparecen durante el giro, sin parpadear al desmontar las franjas.
  // Una capa por cara conserva las posiciones y rotaciones de cada recuerdo.
  const reveal: HTMLElement[] = []
  function addFace(k: number, side: 'front' | 'back') {
    const host = sheet(k)
    if (!host) return
    const selector = host === active && strips.length
      ? `.strip-content > .${side} > .page-memories`
      : `:scope > .${side} > .page-memories`
    reveal.push(...host.querySelectorAll<HTMLElement>(selector))
  }
  if (!plan.single || plan.to.side === 'R') addFace(plan.to.f, 'front')
  if (!plan.single || plan.to.side === 'L') addFace(plan.to.f - 1, 'back')
  const frame = makeFrame(!strips.length)
  const scaleHost = scene.parentElement!
  const scaleCover = plan.sheet === 0 && active && matchMedia('(max-width:650px) and (orientation:portrait)').matches
  let showingFront: boolean | null = null

  function paint(p: number) {
    if (from !== to) scene.style.transform = `translate3d(${100 * (from + (to - from) * p)}%,0,0)`
    const fade = clamp01((p - 0.08) / 0.85)
    const opacity = String(0.22 + 0.78 * fade * fade * (3 - 2 * fade))
    for (const layer of reveal) layer.style.opacity = opacity
    if (!active) return
    computeTurnFrame(frame, p, plan.dir)
    if (scaleCover) scaleHost.style.scale = String(0.87 + 0.13 * (plan.dir === 1 ? p : 1 - p))
    active.style.transform = `rotateY(${frame.angle}deg) translateZ(0px)`
    if (!strips.length && front && back) {
      if (showingFront !== (frame.angle > -90)) {
        showingFront = frame.angle > -90
        front.style.visibility = showingFront ? 'visible' : 'hidden'
        back.style.visibility = showingFront ? 'hidden' : 'visible'
      }
      for (const fold of folds) fold.style.opacity = String(frame.lift * 0.55)
    }
    for (let i = 0; i < strips.length; i++) {
      const s = strips[i], v = frame.strips[i]
      s.el.style.transform = `translate3d(${100 * v.x * strips.length}%,0,calc(var(--bw) * ${v.z / 2})) rotateY(${v.angle}deg)`
      if (s.visible !== v.front) {
        s.visible = v.front
        s.fr.style.visibility = v.front ? 'visible' : 'hidden'
        s.bk.style.visibility = v.front ? 'hidden' : 'visible'
        s.light.style.transform = v.front ? 'translateZ(.45px)' : 'translateZ(-.45px)'
      }
      s.shade.style.opacity = String(v.fold)
      s.glint.style.opacity = String(v.glint)
    }
    left?.paint(-frame.min, frame.lift, frame.height)
    right?.paint(frame.max, frame.lift, frame.height)
  }
  return {
    paint,
    clear() {
      for (const layer of reveal) layer.style.opacity = ''
      scene.style.transform = ''
      if (scaleCover) scaleHost.style.scale = ''
      if (active) active.style.transform = ''
      if (front) front.style.visibility = ''
      if (back) back.style.visibility = ''
      for (const fold of folds) fold.style.opacity = ''
      left?.clear()
      right?.clear()
    },
  }
}
