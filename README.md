# El libro — TODO EN UN ARCHIVO

Esta es la **misma página web del libro**, pero ordenada de otra forma:
**todo lo que puedes querer editar vive en 1 solo archivo**.
Los otros archivos son piezas fijas que nunca tienes que tocar.

---

## ¿Para qué es cada archivo? (solo hay 8)

| Archivo | Qué es (en palabras simples) |
|---|---|
| **`app/page.tsx`** | **EL LIBRO ENTERO. El único archivo que importa.** Dentro vive todo lo que se ve y se toca: el fondo espacial, el libro 3D, el volteo suave de páginas, la portada, los stickers, los botones, el editor de fotos y textos. Está dividido en 7 secciones con títulos para buscar con Ctrl+F (1. TIPOS, 2. ICONOS, 3. STICKERS, 4. FONDO ESPACIAL, 5. VOLTEO SUAVE, 6. EL LIBRO, 7. LA APP). |
| **`app/api/…/route.ts`** | **El servidor, también en 1 archivo.** Es donde se guardan los datos: los textos, las páginas y las fotos. Funciona sin configurar nada en tu PC, y en la nube guarda todo en Turso. Tú nunca lo llamas: la web lo usa sola al pulsar los botones. |
| `app/globals.css` | Los **colores y estilos** (el rosa, las fuentes, tamaños). Solo lo abres si quieres cambiar algún color. |
| `app/layout.tsx` | El **casco** de la página (carga las dos letras: Dancing Script y Quicksand). No se toca nunca. |
| `package.json` | La **lista de piezas** que necesita el proyecto (Next.js, three.js…). No se toca. |
| `package-lock.json` | La versión exacta de cada pieza. No se toca. |
| `next.config.ts` | Un ajuste técnico para que la base de datos funcione en la nube. No se toca. |
| `tsconfig.json` | Un ajuste técnico del lenguaje. No se toca. |

**Resumen: el libro es 1 archivo (`app/page.tsx`), el servidor es 1 archivo (`app/api/route.ts`), y los otros 6 son tornillos fijos.**

¿Por qué no puede ser literalmente 1 archivo con todo? Porque una página web
que guarda fotos en internet **necesita** un servidor, y el servidor necesita
sus piezas mínimas. Es como una casa: tú vives en 1 cuarto, pero la casa
necesita paredes y tuberías para existir. De los ~25 archivos del paquete
anterior pasamos a 8, y de esos, solo 2 son el libro de verdad.

---

## Cómo verlo en tu PC (3 comandos)

Necesitas tener Node.js 22 o más nuevo (https://nodejs.org, el botón verde "LTS").

```bash
npm install     # descarga las piezas (solo la primera vez, 1 minuto)
npm run dev     # enciende el libro
```

Abre http://localhost:3000 y listo. Se apaga con Ctrl+C.

En tu PC todo se guarda en la carpeta `db/` (se crea sola al usarlo):
`db/libro.db` contiene los textos, las páginas **y las fotos**. Si quieres
hacer una copia de seguridad, copia esa carpeta entera.

---

## Cómo ponerlo en internet gratis (Vercel + Turso, sin marca de agua)

### Paso 1 — Subir el proyecto a GitHub
1. Crea cuenta en https://github.com
2. Botón **New repository** → nombre: `mi-libro` → **Create**
3. En la página del repo, botón **uploading an existing file** → arrastra
   TODA esta carpeta (los 8 archivos, con sus carpetas) → **Commit changes**

### Paso 2 — Crear la base de datos gratis en Turso
1. Entra a https://turso.tech → **Get started** (puedes entrar con GitHub)
2. En el panel: **Create database** → nombre: `mi-libro` → elige la región
   más cercana (por ejemplo `usa-east` o `scl` para Latinoamérica) → Create
3. Cuando la base queda creada, aparece un botón **Connect** (o la sección
   «Database credentials»). Copia la **URL** (algo como
   `libsql://mi-libro-xxxx.turso.io`)
4. En el mismo panel, pestaña **Tokens** → **Create token** → cópialo
   (una lista larga de letras y números; guárdala, no se vuelve a mostrar)

### Paso 3 — Publicar en Vercel
1. Entra a https://vercel.com → **Sign up with GitHub**
2. **Add New… → Project** → autoriza a GitHub → aparece tu repo `mi-libro`
   → botón **Import**
3. ANTES de pulsar Deploy, abre la sección **Environment Variables** y agrega
   las dos variables (el nombre en la primera cajita, el valor en la segunda):

   | Nombre | Valor |
   |---|---|
   | `TURSO_DATABASE_URL` | la URL que copiaste en el Paso 2 |
   | `TURSO_AUTH_TOKEN` | el token que copiaste en el Paso 2 |

4. Pulsa **Deploy**. Espera ~1 minuto. Te da una dirección tipo
   `mi-libro.vercel.app` — **ese es tu libro en internet, sin marca de agua**.

### ¿Y si no pongo las dos variables?
El libro funciona igual, pero cada redepliegue borra textos y fotos
(la nube de Vercel no guarda archivos). Con las dos variables de Turso,
**todo queda guardado para siempre en tu base de datos**, incluidas las
fotos, que viajan dentro de ella.

### Para editar después
Cambias lo que quieras en `app/page.tsx` (o nada, y solo usas el modo
edición de la web), subes los archivos a tu repo de GitHub igual que
hiciste, y Vercel lo publica solo en ~1 minuto.

**Ajustes del libro** (título, nombres, fecha): botón del engranaje en la
web. **Modo edición**: botón del lápiz — ahí aparecen los «+» para añadir
texto, fotos, stickers y fechas a cada página. El botón «+» del pie añade
hojas nuevas (máximo 40).

---

## Guía de edición rápida (dentro de `app/page.tsx`)

Busca con Ctrl+F cada sección:

- `3. STICKERS` — para añadir stickers nuevos (dibujos SVG)
- `4. FONDO ESPACIAL` — cambia `count={1700}` por más o menos estrellas
- `5. VOLTEO SUAVE` — `N = 6` (franjas del papel) y `BMAX = 46` (curvatura)
- `FLIP_MS = 1250` — duración del volteo en milisegundos
- `7. LA APP` — los textos que se muestran al usuario
- Los colores del libro están al inicio de `app/globals.css` (`--pink`, `--gold`…)
