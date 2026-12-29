import type { CSSProperties, ReactNode } from 'react'
import { STRIPS } from './turnMath'

/** Solo se monta para la hoja móvil. Los dos recortes siguen el mismo
 * sistema de coordenadas que PageFace y el reverso invierte el orden. */
export function FlipStrips({ front, back }: { front: ReactNode; back: ReactNode }) {
  return (
    <div className="flip-strips" aria-hidden="true" inert
      style={{ '--slices': STRIPS } as CSSProperties}>
      {Array.from({ length: STRIPS }, (_, i) => {
        const a = (1 - i / STRIPS) ** 1.6
        const b = (1 - (i + 1) / STRIPS) ** 1.6
        const gradient = `linear-gradient(to right,rgba(48,19,27,${a}),rgba(48,19,27,${b}))`
        return (
          <div key={i} className="strip">
            <div className="strip-win fr">
              <div className="strip-content" style={{ left: `calc(-1 * ${i} * var(--sw))` }}>{front}</div>
            </div>
            <div className="strip-win bk">
              <div className="strip-content" style={{ left: `calc(-1 * ${STRIPS - i - 1} * var(--sw))` }}>{back}</div>
            </div>
            <div className="paper-light">
              <div className="paper-fold" style={{ background: gradient }} />
              <div className="paper-glint" />
            </div>
          </div>
        )
      })}
    </div>
  )
}

/** Ambas penumbras tienen un desenfoque fijo. Al mezclar sus opacidades
 * obtenemos un borde de suavidad variable sin repintar un filtro por cuadro. */
export function CastShadow() {
  return <div className="under-shadow" aria-hidden="true"><i /><i /></div>
}

export function PaperDetail() {
  return (
    <svg className="paper-detail" viewBox="0 0 100 18" fill="none" aria-hidden="true">
      <path d="M2 10Q24 10 35 8M98 10Q76 10 65 8M32 8q-9-7-14-4 6 5 14 4Zm36 0q9-7 14-4-6 5-14 4Z"
        stroke="currentColor" strokeWidth=".95" strokeLinecap="round"/>
      <path d="M50 16C47 13 38 7 43 3Q46 0 50 5Q54 0 57 3C62 7 53 13 50 16Z" fill="currentColor"/>
      <circle cx="38" cy="8" r="1.15" fill="currentColor"/><circle cx="62" cy="8" r="1.15" fill="currentColor"/>
    </svg>
  )
}
