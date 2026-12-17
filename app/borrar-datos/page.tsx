import type { Metadata } from 'next'
import DeleteButton from './DeleteButton'

export const metadata: Metadata = {
  title: 'Borrar mis datos — Nuestra Historia',
  description: 'Cómo eliminar tu cuenta y tus datos de la app Nuestra Historia.',
}

const card = {
  maxWidth: 720,
  margin: '0 auto',
  padding: '48px 22px 80px',
  lineHeight: 1.75,
  fontSize: 15.5,
} as const

const h2 = { color: '#ff87b0', marginTop: 32, fontSize: 19 } as const

/* Página pública (sin sesión): Facebook y las tiendas piden esta URL como
   «Data Deletion Request URL». Si hay una sesión activa, el botón de abajo
   (DeleteButton.tsx) borra la cuenta de verdad llamando a la API. */
export default function BorrarDatosPage() {
  return (
    <main style={card}>
      <h1 style={{ color: '#ff4f8b', fontSize: 30, marginBottom: 4 }}>
        Borrar mis datos
      </h1>
      <p style={{ color: 'rgba(255,255,255,0.55)', marginBottom: 28 }}>
        Nuestra Historia — Libro de recuerdos · Última actualización: diciembre de 2026
      </p>

      <p>
        Puedes abandonar la app y eliminar tus datos cuando quieras. Esta página explica
        las dos formas de hacerlo, y si tienes la sesión abierta en este navegador puedes
        hacerlo aquí mismo con un botón.
      </p>

      <h2 style={h2}>1. Borrar la cuenta aquí mismo (lo más rápido)</h2>
      <p>
        Si estás dentro de la app en este navegador, usa el botón de abajo. Se borra tu
        <strong> cuenta</strong>: el nombre de usuario, la contraseña guardada, tus
        sesiones abiertas, tus monedas y compras de la tienda, tus puntajes de los
        minijuegos y tus mensajes del chat.
      </p>
      <p>
        <strong>El libro no se borra</strong>: las fotos, los textos y las páginas que
        ustedes crearon juntos quedan guardados para el resto de miembros del libro. Si
        quieres borrar TAMBIÉN el contenido del libro completo, escríbenos primero (ver
        el punto 2) y lo haremos desde la base de datos.
      </p>
      <DeleteButton />

      <h2 style={h2}>2. Pedirlo por correo</h2>
      <p>
        También puedes pedir la eliminación total (cuenta y contenido) escribiendo al
        correo de soporte que aparece en la ficha de la app en la tienda, indicando tu
        nombre de usuario. Respondemos en un máximo de 30 días, como exige la ley.
      </p>

      <h2 style={h2}>3. Qué se borra exactamente</h2>
      <ul>
        <li><strong>Se borra:</strong> tu cuenta (usuario y contraseña), tus sesiones, tus monedas, tus compras de mascotas, tus puntajes y tus mensajes del chat.</li>
        <li><strong>Se conserva:</strong> el libro compartido (textos, fotos, stickers y fechas), que pertenece a la pareja o al grupo, no a una sola persona.</li>
        <li><strong>Si eras el único miembro:</strong> el libro queda sin dueño y sus datos se conservan por si vuelves. Puedes pedir que lo borremos todo por correo.</li>
      </ul>

      <p style={{ marginTop: 40, color: 'rgba(255,255,255,0.5)', fontSize: 14 }}>
        Esta página acompaña a la <a href="/privacidad" style={{ color: '#ff87b0' }}>Política de Privacidad</a> y a
        los <a href="/terminos" style={{ color: '#ff87b0' }}>Términos del Servicio</a>.
      </p>
    </main>
  )
}
