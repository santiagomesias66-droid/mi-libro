# Nuestra Historia — el libro completo en un solo proyecto
 
Consulta **ACTUALIZACION.md** para instalar esta versión con Node.js 24 y ejecutar las pruebas.

App web + app de móvil (Android/iOS con Capacitor). Todo el libro vive aquí:
libro 3D con páginas que se voltean, fotos con marcos decorativos, 100 stickers,
4 minijuegos, cartas con aviso push, cuentas con Google/Apple y modo pareja.

Deploy actual: https://mi-libro-nine.vercel.app

---

## Qué hay de nuevo (diciembre 2026)

**205 marcos decorativos** (4 colecciones: Rubí · Dorado · Plateado · Morado & Rosa)
- Se usan de DOS maneras: como marco de una FOTO y como marco de una PÁGINA entera.
- 15 gratis por colección (60 en total). Los demás se abren con 1 anuncio y quedan desbloqueados para siempre.
- El editor: selecciona una foto → botón marco ▦; o el botón + de la página → «Marco de página».
- Ventana central transparente: la foto o el contenido de la página se ve a través.

**100 stickers nuevos** (rosas, corazones, dulces, parejitas, luna, cartas…)
- 15 gratis. El resto: 1 anuncio = 3 usos. Cuando se acaban, se mira otro anuncio.
- Registrados: los usos se guardan en su cuenta (nube). Invitados: en el teléfono.

**El juego «Dulces» (match-3) con arte nuevo**
- 6 piezas ilustradas: corazón, carta de amor, flor, anillo, regalo, fresa.
- Poderea al unir: 4 seguidas → corazón rayado (borra fila o columna); forma de L/T → bomba de chocolate (3×3); 5 seguidas → regalo dorado (5×5); 6 o más → sobre de cristal (borra todas las de un tipo). Los poderes explotan en cadena.
- 6 potenciadores que se compran con monedas: martillo 8, intercambio 8, brocha 12, lluvia +5 15, mezclar 15, bomba 15.
- Si te quedas sin jugadas sale un aviso y el tablero se baraja solo: nunca se pierde.

**Anuncios**
- En la WEB (y mientras pruebas): anuncio simulado de 5 segundos.
- En la APP Android: está preparado el puente para AdMob real con el ID de PRUEBA de Google (rewarded `ca-app-pub-3940256099942544/5224354917`). Cuando crees tu cuenta de AdMob: cambia el ID en `app/page.tsx` (busca `ADMOB_REWARD_TEST_ID`) y añade el App ID de AdMob en `capacitor.config.ts` + el plugin nativo (`@capacitor-community/admob`), luego regenera el APK.

---

## Cómo actualizar la app en producción

1. Descomprimir el zip nuevo.
2. Entra a tu repositorio de GitHub → **Add file → Upload files** → arrastra TODO el contenido del zip (reemplaza los archivos que cambian).
3. Commit. Vercel redespliega solo (~1 minuto). Turso y las variables quedan intactas: los datos NO se pierden.
4. La app Android/iOS carga la web en vivo → se actualiza sola. Solo hace falta regenerar el APK si cambian cosas nativas (iconos, permisos, plugins, `capacitor.config.ts`).

> Tras un cambio grande de la web, la PWA puede quedar con la versión vieja en caché.
> La caché se llama `nh-iconos-v5` en `public/sw.js` — si algún día cambias mucho el
> aspecto, sube el número (v6) y volverá a descargarse todo.

## Estructura (para encontrar todo con Ctrl+F)

- `app/page.tsx` — toda la interfaz: libro 3D, editor, ajustes, modales. Busca los títulos numerados (0. IDIOMAS, 3. STICKERS, …).
- `app/games.tsx` — los 4 minijuegos y su tienda. El match-3 con las piezas nuevas está en `DulcesGame`; el arte en `PIEZA_IMG` / `PODER_IMG` / `POT_IMG`.
- `app/api/[...path]/route.ts` — el servidor completo (SQLite/Turso). Endpoints nuevos: `/api/unlocks` (marcos y usos de stickers), `/api/games/spend` (gastar monedas en potenciadores).
- `public/marcos/` — los 205 marcos (+ `-mascara.webp` de cada uno) y `public/catalogo-assets.json` el catálogo con qué es gratis.
- `public/stickers/` — los 100 stickers nuevos (206–305).
- `public/game/` — las 18 imágenes del match-3 (6 piezas, 6 poderes, 6 potenciadores).

## Google Play (resumen del plan que ya acordamos)

1. **Verificación de identidad**: la hiciste al crear la cuenta en 2021 (si te la pide de nuevo, son datos + documento).
2. **Publicación directa**: tu cuenta es de ANTES de noviembre 2023, así que NO necesitas la prueba cerrada de 12 testers × 14 días. Cuando la ficha esté completa (clasificación, Data Safety, capturas, video), envías a revisión y se publica al público.
3. Recursos ya listos en `google-play/` (icono 512, feature graphic) y la guía completa: `Guia-Google-Play-Nuestra-Historia.pdf`.

## Cosas que siguen pendientes

- Conectar AdMob real en el APK cuando tengas tu cuenta de AdMob (arriba se explica el punto exacto).
- Probar el volteo de páginas en iPad y contarme cómo se ve.
- Comprar el dominio propio cuando publiques y promociones (Facebook login lo espera).
