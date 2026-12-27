'use client'
import { useMemo, useRef, useState, useEffect, type ReactNode } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import * as THREE from 'three'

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
export default function SpaceBackground() {
  const [active, setActive] = useState(true)
  useEffect(() => {
    const sync = () => setActive(!document.hidden)
    sync()
    document.addEventListener('visibilitychange', sync)
    return () => document.removeEventListener('visibilitychange', sync)
  }, [])

  return (
    <div className="space-canvas" aria-hidden>
      <Canvas
        frameloop={active ? 'always' : 'never'}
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

