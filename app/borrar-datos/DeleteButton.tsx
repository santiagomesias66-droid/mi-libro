'use client'

import { useEffect, useState } from 'react'

/* Botón real de borrado de cuenta: vive en /borrar-datos (la URL que
   Facebook y las tiendas exigen como «Data Deletion Request URL»). Solo
   aparece activo si hay una sesión abierta en este navegador. */
export default function DeleteButton() {
  const [logged, setLogged] = useState<boolean | null>(null)
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    fetch('/api/state')
      .then(r => setLogged(r.ok))
      .catch(() => setLogged(false))
  }, [])

  async function borrar() {
    if (!window.confirm('¿Seguro que quieres borrar tu cuenta? Esta acción no se puede deshacer.')) return
    setBusy(true)
    try {
      const r = await fetch('/api/auth/delete-account', { method: 'POST' })
      if (r.ok) {
        setLogged(false)
        setMsg('Tu cuenta y tus datos personales fueron borrados. Ya puedes cerrar esta página.')
      } else {
        setMsg('No se pudo borrar ahora. Vuelve a entrar a la app e inténtalo de nuevo.')
      }
    } catch {
      setMsg('Sin conexión. Inténtalo de nuevo más tarde.')
    }
    setBusy(false)
  }

  if (logged === null) return null
  if (logged === false) {
    return (
      <div style={{ background: 'rgba(255,255,255,0.06)', borderRadius: 12, padding: '16px 18px', marginTop: 24 }}>
        <p style={{ marginTop: 0 }}>
          <strong>No hay ninguna sesión abierta en este navegador.</strong> Para borrar tu
          cuenta, entra primero en la app (con tu contraseña o con Google, Apple o Facebook)
          y vuelve a abrir esta página: aparecerá el botón de borrado aquí mismo.
        </p>
        <p style={{ marginBottom: 0 }}>
          <a href="/" style={{ color: '#ff87b0' }}>Ir a la app →</a>
        </p>
      </div>
    )
  }
  return (
    <div style={{ background: 'rgba(255,255,255,0.06)', borderRadius: 12, padding: '16px 18px', marginTop: 24 }}>
      <p style={{ marginTop: 0 }}>
        Tienes una sesión abierta con la cuenta de este navegador. Al pulsar el botón se
        borra <strong>solo tu cuenta</strong> (usuario, sesiones, monedas, compras y
        mensajes del chat). El libro, con sus fotos y textos, queda intacto para el resto
        de miembros.
      </p>
      <button
        onClick={borrar}
        disabled={busy}
        style={{
          background: busy ? '#8a5a6a' : '#e23b5f',
          color: '#fff',
          border: 'none',
          borderRadius: 999,
          padding: '12px 26px',
          fontSize: 16,
          fontWeight: 700,
          cursor: busy ? 'wait' : 'pointer',
        }}
      >
        {busy ? 'Borrando…' : 'Borrar mi cuenta'}
      </button>
      {msg && <p style={{ marginBottom: 0, color: '#ffd27d' }}>{msg}</p>}
    </div>
  )
}
