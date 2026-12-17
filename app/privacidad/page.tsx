import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Política de Privacidad — Nuestra Historia',
  description: 'Cómo la app Nuestra Historia guarda y protege sus datos.',
}

const card = {
  maxWidth: 720,
  margin: '0 auto',
  padding: '48px 22px 80px',
  lineHeight: 1.75,
  fontSize: 15.5,
} as const

const h2 = { color: '#ff87b0', marginTop: 32, fontSize: 19 } as const

/* Página pública y estática: no toca la base de datos ni exige sesión.
   Las tiendas (Play Store / App Store) exigen esta URL al registrar la app. */
export default function PrivacidadPage() {
  return (
    <main style={card}>
      <h1 style={{ color: '#ff4f8b', fontSize: 30, marginBottom: 4 }}>
        Política de Privacidad
      </h1>
      <p style={{ color: 'rgba(255,255,255,0.55)', marginBottom: 28 }}>
        Nuestra Historia — Libro de recuerdos · Última actualización: diciembre de 2026
      </p>

      <p>
        Esta aplicación («Nuestra Historia») es un libro de recuerdos para parejas.
        Sabemos que guarda momentos muy personales, así que esta política explica de
        forma clara qué datos se guardan, para qué y cómo se protegen.
      </p>

      <h2 style={h2}>1. Qué datos se guardan</h2>
      <ul>
        <li>
          <strong>Cuenta:</strong> nombre de usuario, nombre para mostrar y, si
          ingresas con Google, Apple o Facebook, el identificador y correo que esas
          plataformas nos entregan. Nunca vemos ni guardamos la contraseña de esas
          plataformas.
        </li>
        <li>
          <strong>Contraseña:</strong> si creas cuenta con contraseña, se guarda solo
          como un hash cifrado (scrypt con sal aleatoria). Nadie puede leerla.
        </li>
        <li>
          <strong>Contenido del libro:</strong> los textos, fotos, stickers y fechas
          que ustedes suben. Las fotos se guardan dentro de la base de datos de la
          app, no en servicios de terceros.
        </li>
        <li>
          <strong>Preferencias:</strong> idioma, paleta de colores, fondo y puntajes
          de los minijuegos (incluidas las monedas ganadas).
        </li>
      </ul>

      <h2 style={h2}>2. Para qué se usan</h2>
      <p>
        Únicamente para mostrar y guardar su libro, permitir que la pareja conectada
        vea el mismo libro, y hacer funcionar los minijuegos y la tienda de stickers.
        No hay publicidad, no hay rastreadores ni analíticas de terceros, y no se
        venden ni comparten datos con nadie.
      </p>

      <h2 style={h2}>3. Quién puede ver el libro</h2>
      <p>
        Solo las cuentas unidas al libro (la pareja o el grupo invitado con código).
        Cada contenido se filtra en el servidor por el identificador del libro: otra
        cuenta no puede leerlo aunque manipule la app. La sesión se guarda en una
        cookie segura (httpOnly) que dura 30 días.
      </p>

      <h2 style={h2}>4. Ingreso con Google, Apple o Facebook</h2>
      <p>
        Si eliges entrar con una de esas plataformas, la app recibe solo tu nombre y
        tu correo de esa plataforma. Ese ingreso se rige también por las políticas de
        privacidad de la plataforma correspondiente.
      </p>

      <h2 style={h2}>5. Borrar tus datos</h2>
      <p>
        Puedes borrar el contenido de tu libro desde la app en cualquier momento. Si
        quieres eliminar tu cuenta y todos tus datos personales, hazlo tú misma(o) en
        un minuto desde la página{' '}
        <a href="/borrar-datos" style={{ color: '#ff87b0' }}>
          borrar-datos
        </a>{' '}
        (también puedes pedirlo por el canal de contacto indicado al registrar la app;
        en ese caso lo haremos en un plazo máximo de 30 días).
      </p>

      <h2 style={h2}>6. Menores de edad</h2>
      <p>
        La app no está dirigida a menores de 13 años. No recogemos de forma
        deliberada datos de personas menores de esa edad.
      </p>

      <h2 style={h2}>7. Dónde se guardan los datos</h2>
      <p>
        En la base de datos en la nube del servicio (Turso Cloud) y en el
        alojamiento de la aplicación (Vercel). El tráfico viaja siempre cifrado
        (HTTPS).
      </p>

      <h2 style={h2}>8. Contacto</h2>
      <p>
        Por el correo de soporte que aparece en la ficha de la app en la tienda, o
        desde la página <a href="/borrar-datos" style={{ color: '#ff87b0' }}>borrar-datos</a>.
      </p>

      <h2 style={h2}>English summary</h2>
      <p style={{ color: 'rgba(255,255,255,0.75)' }}>
        Nuestra Historia stores only your account data (username, display name, and
        — when you sign in with Google, Apple or Facebook — the identifier that the
        platform provides), your book content (texts, photos, stickers), and game
        preferences. There are no ads, trackers or third-party analytics, and no
        data is ever sold or shared. Only accounts linked to your book can see it.
        You can delete your content in-app or request full account deletion and it
        will be removed within 30 days.
      </p>
    </main>
  )
}
