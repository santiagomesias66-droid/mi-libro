# Nuestra Historia · Actualización 5.4 con siete juegos

Este paquete sustituye a los ZIP anteriores de la actualización 5. Contiene todos los cambios web desde la versión 4. El ZIP para GitHub respeta tu corrección nativa de Android. Si ya tienes archivos del primer ZIP de la versión 5, el antiguo public/game/mundos.webp queda sin uso y no hace falta borrarlo.

## Versión 5.4

El ZIP de GitHub incluye la actualización web acumulada. Si la rama actualizacion-5 contiene la 5.2, puedes pasar directamente a la 5.4. Extrae el ZIP y en la raíz de esa rama sube juntas las carpetas app, public y tests y el archivo ACTUALIZACION-5.md. Deben quedar 44 archivos en sus rutas, entre ellos app/feedback.tsx. Revisa el destino antes de confirmar. Si ya tienes cambios propios en estos archivos, compara antes de reemplazarlos. El paquete no incluye secretos, datos de usuarios ni carpetas nativas.

### Qué probar en Preview

- **Taller de joyas.** Desliza las gemas y busca caídas con rebote. Prueba cohetes en ambas direcciones, la trayectoria del avión, los destellos de un prisma y las ondas de las bombas. Combina poderes contiguos para activar una reacción conjunta.
- **Marea de color.** Apunta hacia una pared. El disparo deja una estela y las burbujas cercanas se mueven al recibir el impacto. El contador de carga avanza al acertar. Al cargar tres aciertos, el siguiente lanzamiento despeja un área. A los seis, el siguiente elimina el color lanzado y reinicia la carga. El disparo de área cuenta para la segunda carga.
- **Estudio de cerámica.** La bandeja agrupa los diseños iguales. El botón de deshacer devuelve la última pieza seleccionada que sigue en la bandeja, aunque haya cambiado de posición. Al completar una figura aparece la siguiente sin perder puntos.
- **Puntaje.** Los puntos flotantes reflejan el incremento real. Las celebraciones cambian al alcanzar cadenas de 2, 3, 4, 5, 7 y 10. En el taller se encadenan cascadas, en Marea se encadenan tiros acertados y en Cerámica se mantiene la cadena al completar otro trío en hasta cuatro selecciones. El efecto de combo no multiplica por sí mismo los puntos ni las monedas.
- **Accesibilidad.** Prueba la reducción de movimiento del sistema y el control de efectos. El marcador sigue funcionando aunque se desactiven los efectos.

## Cambios de la versión 5.3

Usa solo el ZIP GitHub para actualizar la rama actualizacion-5. Incluye los cambios web desde la versión 4. La copia Completa sirve para guardar el proyecto entero. Si cambiaste archivos por tu cuenta después de la 5.2, revisa las diferencias antes de reemplazarlos.

- En Ajustes puedes previsualizar seis escenarios. Guarda el que prefieras. Cada uno da su propio tono a la cubierta y el papel del libro. Los fondos responden al cursor y al tacto. El modo de movimiento reducido del sistema limita los efectos. Sin WebGL 2 se muestra una versión simplificada.
- Toca el altavoz para ajustar música, efectos y silencio. La vibración se ofrece cuando el navegador la admite. Los ajustes de sonido se guardan en ese dispositivo.
- En Marea de color las filas entran desde arriba. Los fallos aceleran el descenso. Las burbujas se rompen en cadena y las que pierden apoyo caen.
- En Taller de joyas, un cuadrado de 2 × 2 crea un avión, una L o T crea una bomba, una línea de cuatro crea un cohete, una de cinco crea un prisma y una de seis o más genera una supernova. Para activar un poder toca dos veces la pieza o intercámbiala con otro poder. Los aviones buscan otras piezas especiales o las del encargo.
- Estudio de cerámica combina 20 modelos con 12 siluetas y rotaciones. Hay entre 51 y 96 piezas por tablero. Cada distribución tiene al menos una secuencia que cabe en la bandeja.
- La dificultad se calcula con los puntos de la partida. Los cambios principales llegan cada 5000 puntos hasta los 30 000. El indicador pasa de verde a rojo. No altera los récords ni el límite de monedas.

## Paisajes por puntuación

Cada partida arranca con 0 puntos. La barra muestra los puntos de la partida y el umbral del próximo paisaje. El paisaje cambia al pasar por 100, 200, 300 puntos y así sucesivamente. A los 1400 puntos aparece la escena 15. A los 1500 vuelve la primera, manteniendo la puntuación, el tablero y la sesión. Al iniciar otra partida se vuelve a 0. Los récords se mantienen aparte. Los paisajes no dependen del saldo ni de las monedas que se pueden cobrar.

La vista carga una lámina de fondos para el juego abierto. La opción de movimiento reducido del sistema evita el fundido y las partículas. Si el navegador no admite las máscaras de imagen, se conserva el arte original de las fichas.

## Juegos

La banda conserva siete posiciones. Marea de color ocupa el sitio de Bolitas, Taller de joyas el de Dulces y Estudio de cerámica el de Jardín de miel. Se conservan los identificadores de juego, por lo que los récords personales previos de esos espacios pueden corresponder a las mecánicas anteriores. Los saldos y las compras se mantienen. La ayuda se abre con el signo de interrogación y el altavoz guarda tu preferencia en ese navegador.

Unir piezas alterna entre parejas y mosaicos deslizantes. Cruzada suma un bono por encadenar jugadas rápidas. Luciérnagas permite deshacer y reiniciar. Eco polar añade sonidos y recupera una vida al cruzar nuevos umbrales de puntos hasta un máximo de tres.

El paquete pequeño se extrae en la raíz del repositorio. Incluye app, public, tests y este documento. No omitas public/game, donde se encuentran las siete portadas y dos láminas de fichas, además de los siete archivos land-*.webp con 15 paisajes cada uno, los siete music-*.mp3, porcelana.webp y las tres imágenes sky-*.webp. Incluye también app/pressure.ts. La carpeta de Android se mantiene intacta al usar el paquete pequeño.

## Prueba aislada

1. Conserva una copia reciente de Turso y verifica que main sea la rama de producción. Mantén activas las variables del sistema de Vercel. No cambies las credenciales de producción. Evita compartirlas con Preview.
2. En la terminal con Turso CLI y tu sesión iniciada, crea una base vacía con este nombre exacto. Conserva en privado los resultados.

```sh
turso db create nh-pruebas-5
turso db show nh-pruebas-5 --url
turso db tokens create nh-pruebas-5
```

3. En Vercel, dentro del proyecto, abre Settings → Environment Variables. Crea PREVIEW_TURSO_DATABASE_URL con la URL libsql://nh-pruebas-5-… y PREVIEW_TURSO_AUTH_TOKEN con el token de esa base. Marca solo Preview. Si ya existe la rama puedes limitar las dos variables a actualizacion-5. Nunca subas estos valores a GitHub. Esta versión requiere estos valores para la base de datos cuando Vercel indica Preview. Otras ramas que usen este código también los necesitan para acceder a una base de pruebas.
4. En GitHub crea actualizacion-5 desde main o selecciona la rama si ya existe. En la raíz de actualizacion-5, junto a package.json, abre Add file → Upload files. Arrastra el contenido extraído del ZIP para GitHub. Verifica que app/api/[...path]/route.ts se reemplace en su ruta actual, que app/arcade.tsx, app/marks.tsx y app/rewards.ts estén en app y que el destino sea actualizacion-5. Revisa las diferencias por si tienes ediciones propias. Confirma el commit.
5. Abre en Vercel el despliegue de ese commit marcado Preview. Si cambias variables después del commit, vuelve a desplegar esa vista previa. Usa una cuenta ficticia y fotos de prueba. Si aparecen datos reales o el registro falla, detente y revisa el entorno, la URL y el token. La versión instalada sigue apuntando a la dirección publicada.
6. Prueba la banda, la ayuda y el cobro al salir. Los siete juegos comparten el máximo de 60 monedas por día en horario colombiano. Cada 100 puntos completos de una partida dan una moneda, hasta 12. Las cuentas guardan sus datos en Turso. Los invitados dependen del almacenamiento del navegador y del dominio.
7. Tras probar, actualiza la copia de seguridad. Abre un pull request con base main y compare actualizacion-5. Revisa Files changed y combina solo cuando esté todo correcto. El despliegue de producción usa TURSO_DATABASE_URL y TURSO_AUTH_TOKEN habituales. No copies la base de pruebas a producción. La aplicación añade roundKey e índice único a Score para evitar pagos duplicados. No recalcula saldos antiguos. Volver a desplegar código previo no restaura la base.

## Pruebas locales con Node.js 24

```sh
npm ci
npm run build
node tests/arcade.mjs
node tests/regression.mjs
node tests/regression.mjs --libsql
```
