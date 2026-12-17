import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Términos de Uso — Nuestra Historia',
  description: 'Las reglas de uso de la app Nuestra Historia.',
}

const card = {
  maxWidth: 720,
  margin: '0 auto',
  padding: '48px 22px 80px',
  lineHeight: 1.75,
  fontSize: 15.5,
} as const

const h2 = { color: '#ff87b0', marginTop: 32, fontSize: 19 } as const

/* Página pública y estática exigida por Play Store / App Store al registrar la app. */
export default function TerminosPage() {
  return (
    <main style={card}>
      <h1 style={{ color: '#ff4f8b', fontSize: 30, marginBottom: 4 }}>
        Términos de Uso
      </h1>
      <p style={{ color: 'rgba(255,255,255,0.55)', marginBottom: 28 }}>
        Nuestra Historia — Libro de recuerdos · Última actualización: diciembre de 2026
      </p>

      <p>
        Al crear una cuenta o usar la aplicación «Nuestra Historia» aceptas estos
        términos. Son cortos y en lenguaje claro a propósito.
      </p>

      <h2 style={h2}>1. Qué es la app</h2>
      <p>
        Un libro de recuerdos para parejas y grupos pequeños: fotos, textos,
        stickers, fechas y minijuegos. La app se ofrece «tal cual», con esfuerzo
        constante por mantenerla funcionando bien.
      </p>

      <h2 style={h2}>2. Tu cuenta</h2>
      <ul>
        <li>Eres responsable de tu contraseña y de no compartirla.</li>
        <li>
          El código de pareja o de grupo es la llave de tu libro: compártelo solo
          con la persona o personas que quieres que entren a tu libro.
        </li>
        <li>Una cuenta por persona. No se permiten cuentas falsas ni suplantación.</li>
      </ul>

      <h2 style={h2}>3. Contenido que subes</h2>
      <ul>
        <li>
          Tú conservas la propiedad de tus fotos y textos. Solo se guardan para
          mostrar tu libro.
        </li>
        <li>
          Está prohibido subir contenido ilegal, violento, de odio, sexual que
          involucre menores, o material con derechos de autor que no te pertenezca.
        </li>
        <li>
          Si subes fotos de otras personas, asegúrate de tener su permiso.
        </li>
      </ul>

      <h2 style={h2}>4. Minijuegos y monedas</h2>
      <p>
        Las monedas se ganan jugando y solo sirven dentro de la app para desbloquear
        stickers. No tienen valor real ni dinero, no se pueden comprar con dinero
        real y no se pueden transferir ni intercambiar.
      </p>

      <h2 style={h2}>5. Disponibilidad</h2>
      <p>
        Buscamos que la app esté siempre disponible, pero no garantizamos un
        servicio sin interrupciones. Recomendamos descargar copias de sus fotos
        importantes de vez en cuando.
      </p>

      <h2 style={h2}>6. Cancelación</h2>
      <p>
        Puedes dejar de usar la app y pedir que borremos tu cuenta y sus datos en
        cualquier momento (ver la Política de Privacidad). Podemos suspender cuentas
        que violen estos términos, en especial las reglas de contenido de la sección
        3.
      </p>

      <h2 style={h2}>7. Contacto</h2>
      <p>【correo-de-contacto】</p>

      <h2 style={h2}>English summary</h2>
      <p style={{ color: 'rgba(255,255,255,0.75)' }}>
        By creating an account you accept these terms: one account per person, keep
        your password and couple/group code private, upload only lawful content you
        have rights or permission to share, and remember game coins are virtual and
        have no monetary value. You keep ownership of your content; we may suspend
        accounts that break the content rules, and you may request account deletion
        at any time.
      </p>
    </main>
  )
}
