'use client'

import { useCallback, useLayoutEffect, useRef, useState } from 'react'
import type { PointerEvent as Pointer } from 'react'
import { planTurn, type Direction, type TurnPlan, type View } from './turnPlan'
import { clamp01, settle, snapTarget } from './turnMath'
import { bindTurn } from './paintTurn'

type Options = {
  count: number; single: boolean; enabled: boolean; edit: boolean; zoom: number
  identity: string; duration: () => number; onStart: () => void
}
type Press = {
  id: number; host: HTMLElement; x: number; y: number; width: number
  lastX: number; lastTime: number; velocity: number
  zone: boolean; side: Direction; dragging: boolean
}
type Motion = {
  plan: TurnPlan
  target: 0 | 1 | null // null mientras el puntero controla directamente la hoja
  start: number; from: number; velocity: number; ms: number
}

const closed: View = { f: 0, side: 'R' }
const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

export function usePageTurn(options: Options) {
  const { count, single, enabled, edit, zoom, identity } = options
  const [view, setView] = useState<View>(closed)
  const [plan, setPlan] = useState<TurnPlan | null>(null)
  const [metrics, setMetrics] = useState('')
  const meter = useRef<{ last: number; intervals: number[] } | null>(null)
  const stageRef = useRef<HTMLElement>(null)
  const press = useRef<Press | null>(null)
  const progressRef = useRef(0)
  const motion = useRef<Motion | null>(null)
  // Bloquea la ventana entre el último rAF y la confirmación de React.
  const committing = useRef(false)
  useLayoutEffect(() => { if (!plan) committing.current = false }, [view, plan])
  const raf = useRef(0)
  const renderer = useRef<ReturnType<typeof bindTurn> | null>(null)
  const config = useRef(options)
  useLayoutEffect(() => { config.current = options })

  const release = useCallback(() => {
    const ptr = press.current
    press.current = null // lostpointercapture posterior a pointerup es normal
    if (ptr?.host.hasPointerCapture(ptr.id)) ptr.host.releasePointerCapture(ptr.id)
  }, [])

  const cancel = useCallback(() => {
    release()
    cancelAnimationFrame(raf.current)
    raf.current = 0
    motion.current = null
    progressRef.current = 0
    setPlan(null)
  }, [release])

  useLayoutEffect(() => {
    cancel()
    setView(closed)
  }, [identity, cancel])

  useLayoutEffect(() => {
    cancel()
    setView(v => v.f > count + 1 ? closed : v)
  }, [single, count, enabled, edit, zoom, cancel])

  useLayoutEffect(() => {
    const onHidden = () => { if (document.hidden) cancel() }
    let width = window.innerWidth
    const onResize = () => {
      // En móvil la barra de direcciones puede cambiar solo la altura.
      if (window.innerWidth === width) return
      width = window.innerWidth
      if (press.current || motion.current) cancel()
    }
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)')
    preference.addEventListener?.('change', cancel)
    window.addEventListener('resize', onResize)
    window.addEventListener('blur', cancel)
    document.addEventListener('visibilitychange', onHidden)
    return () => {
      preference.removeEventListener?.('change', cancel)
      window.removeEventListener('resize', onResize)
      window.removeEventListener('blur', cancel)
      document.removeEventListener('visibilitychange', onHidden)
      release()
      cancelAnimationFrame(raf.current)
    }
  }, [cancel, release])

  const requestFrame = useCallback(() => {
    if (raf.current || !renderer.current) return
    function frame(now: number) {
      raf.current = 0
      const m = motion.current, painter = renderer.current
      if (!m || !painter) return
      if (m.target !== null) {
        if (meter.current) {
          const stats = meter.current
          if (stats.last) stats.intervals.push(now - stats.last)
          stats.last = now
        }
        if (!m.start) m.start = now
        progressRef.current = settle(m.from, m.target, m.velocity, m.ms, now - m.start)
      }
      painter.paint(progressRef.current)
      if (m.target === null) return // reposo con el dedo inmóvil
      if (now - m.start < m.ms) {
        raf.current = requestAnimationFrame(frame)
        return
      }
      committing.current = true
      if (m.target === 1) setView(m.plan.to)
      // Solo al terminar y bajo ?bookfps=1. No mide las pausas del dedo.
      if (meter.current && now > m.start) {
        const times = meter.current.intervals.sort((a, b) => a - b)
        const fps = Math.round(1000 * times.length / (now - m.start))
        const p95 = times[Math.max(0, Math.ceil(times.length * 0.95) - 1)] ?? 0
        setMetrics(`${fps} FPS · p95 ${p95.toFixed(1)} ms`)
        meter.current = null
      }
      motion.current = null
      setPlan(null)
    }
    raf.current = requestAnimationFrame(frame)
  }, [])

  useLayoutEffect(() => {
    if (!plan || !stageRef.current || motion.current?.plan !== plan || reduced()) return
    const binding = bindTurn(stageRef.current, plan)
    renderer.current = binding
    binding.paint(progressRef.current)
    requestFrame()
    return () => {
      cancelAnimationFrame(raf.current)
      raf.current = 0
      renderer.current = null
      binding.clear()
    }
  }, [plan, requestFrame])

  const begin = useCallback((dir: Direction, drag: boolean) => {
    const cfg = config.current
    if (motion.current || committing.current || !cfg.enabled || !stageRef.current) return false
    const next = planTurn(view, dir, cfg.count, cfg.single)
    if (!next) return false
    cfg.onStart()
    if (!drag && reduced()) {
      committing.current = true
      setView(next.to)
      return true
    }
    progressRef.current = 0
    meter.current = new URLSearchParams(window.location.search).get('bookfps') === '1'
      ? { last: 0, intervals: [] } : null
    motion.current = { plan: next, target: drag ? null : 1, start: 0, from: 0, velocity: 0,
      ms: next.kind === 'pan' ? 900 : cfg.duration() }
    // Con movimiento reducido el gesto resuelve su destino al soltar.
    // Mantener las caras originales montadas hasta ese momento.
    if (!reduced()) setPlan(next)
    return true
  }, [view])

  const flipTo = useCallback((dir: Direction) => {
    if (!press.current) begin(dir, false)
  }, [begin])

  function onPointerDown(ev: Pointer<HTMLElement>) {
    if (!ev.isPrimary) {
      if (press.current && ev.pointerType === 'touch') cancel()
      return
    }
    if (!enabled || (edit && view.f !== 0) || press.current || motion.current || committing.current || ev.button !== 0) return
    const el = ev.target as Element
    const zone = el.closest('.flip-zone')
    if (!zone && (el.closest('.entry,.add-wrap,button,a,input,textarea,select,[contenteditable]') ||
        !el.closest('.face,.back-cover'))) return
    const book = ev.currentTarget.querySelector<HTMLElement>('.book')
    if (!book) return
    // Única medición de layout del gesto, antes de montar franjas o aplicar estilos.
    const measured = book.getBoundingClientRect().width / 2
    const width = Math.min(measured, window.innerWidth / (single ? 1 : 2))
    if (!width) return
    const left = zone ? zone.classList.contains('left') : !!el.closest('.face.back')
    const host = ev.currentTarget
    press.current = { id: ev.pointerId, host, x: ev.clientX, y: ev.clientY, width,
      lastX: ev.clientX, lastTime: ev.timeStamp, velocity: 0, zone: !!zone,
      side: left ? -1 : 1, dragging: false }
    try {
      host.setPointerCapture(ev.pointerId)
    } catch {
      // El sistema puede haber cancelado el contacto antes de la captura.
      press.current = null
    }
  }

  function onPointerMove(ev: Pointer<HTMLElement>) {
    const ptr = press.current
    if (!ptr || ev.pointerId !== ptr.id) return
    const dx = ev.clientX - ptr.x, dy = ev.clientY - ptr.y
    if (!ptr.dragging) {
      if (Math.hypot(dx, dy) < 8) return
      const dir = dx < 0 ? 1 : -1
      if (Math.abs(dx) < 1.15 * Math.abs(dy) || ((!single || ptr.zone) && ptr.side !== dir)
        || !begin(dir, true)) {
        release()
        return
      }
      ptr.dragging = true
    }
    const m = motion.current
    if (!m) return
    const factor = -m.plan.dir / (ptr.width * (single ? 1 : 2))
    const dt = ev.timeStamp - ptr.lastTime
    if (dt >= 4) {
      const speed = (ev.clientX - ptr.lastX) * factor * 1000 / dt
      const weight = 1 - Math.exp(-dt / 32)
      ptr.velocity += weight * (speed - ptr.velocity)
      ptr.lastTime = ev.timeStamp
      ptr.lastX = ev.clientX
    }
    progressRef.current = clamp01(dx * factor)
    requestFrame()
  }

  function onPointerUp(ev: Pointer<HTMLElement>) {
    const ptr = press.current
    if (!ptr || ev.pointerId !== ptr.id) return
    if (ev.clientX !== ptr.lastX || !ptr.dragging) onPointerMove(ev)
    if (press.current !== ptr) return
    release()
    if (!ptr.dragging) {
      flipTo(single && !ptr.zone ? 1 : ptr.side)
      return
    }
    const m = motion.current
    if (!m) return
    const v = ptr.velocity * Math.exp(-Math.max(0, ev.timeStamp - ptr.lastTime - 20) / 40)
    const p = progressRef.current
    const target = snapTarget(p, v)
    if (reduced() || Math.abs(target - p) < 0.001) {
      committing.current = !!target || !!renderer.current
      if (target) setView(m.plan.to)
      cancel()
      return
    }
    m.from = p
    m.target = target
    m.velocity = v
    m.ms = Math.max(140, Math.min(680, m.ms * Math.sqrt(Math.abs(target - p)) * 0.65 / (1 + Math.abs(v) * 0.19)))
    requestFrame()
  }

  function onPointerCancel(ev: Pointer<HTMLElement>) {
    if (ev.type === 'lostpointercapture' && ev.target !== ev.currentTarget) return
    if (press.current?.id === ev.pointerId) cancel()
  }

  return {
    f: view.f, spSide: view.side, busy: !!plan, metrics,
    flipping: plan?.kind === 'turn' ? plan : null, flipTo,
    stageProps: { ref: stageRef, onPointerDown, onPointerMove, onPointerUp,
      onPointerCancel, onLostPointerCapture: onPointerCancel },
  }
}
