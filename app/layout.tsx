import type { Metadata, Viewport } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'Nuestra Historia — Libro de recuerdos',
  description: 'Un libro flotante entre las estrellas con nuestra historia de amor.',
  manifest: '/manifest.json',
  applicationName: 'Nuestra Historia',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'Nuestra Historia',
  },
  icons: {
    icon: [
      { url: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
      { url: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
    ],
    apple: '/apple-touch-icon.png',
  },
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  themeColor: '#0b0416',
  viewportFit: 'cover',
}

/*
  Casco de la página (lo exige Next.js). Carga las dos letras del libro:
  Dancing Script (los rótulos cursivos) y Quicksand (el texto normal).
  Al final registra el service worker: hace que la web se pueda instalar
  como app (PWA) en iPhone, iPad y Android con su propio icono.
  No necesitas tocar este archivo para nada.
*/
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <body>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Dancing+Script:wght@500;600;700&family=Quicksand:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
        {children}
        <script
          dangerouslySetInnerHTML={{
            __html:
              "if ('serviceWorker' in navigator) { window.addEventListener('load', function () { navigator.serviceWorker.register('/sw.js').catch(function () {}) }) }",
          }}
        />
      </body>
    </html>
  )
}
