# Nuestra Historia · actualización 4

Se conserva la interfaz, los estilos, las animaciones, los cuatro minijuegos y el catálogo completo de 205 marcos y 100 stickers. Los archivos de Android e iOS siguen apuntando al sitio indicado en capacitor.config.ts.

## Puesta en marcha

Usa Node.js 24 y ejecuta desde la carpeta que contiene package.json.

```sh
npm ci
npm run build
npm start
```

Para desarrollo local usa npm run dev. Sin variables de Turso, el servidor guarda la información en SQLite local. Conserva las variables de tu despliegue actual y haz una copia de la base antes de actualizar. Publica el proyecto completo, incluida la carpeta .github si usas sus compilaciones. Actualiza el servidor y la interfaz juntos. Recarga las pestañas antiguas antes de seguir editando.

El servidor crea columnas, índices y una tabla de confirmación de migraciones al iniciar la base. El usuario de la base debe poder aplicar esos cambios. No hay que borrar ni reiniciar la base. La configuración de Node para ambos flujos móviles se actualizó a la versión que requiere Capacitor.

## Cambios de funcionamiento

- La transferencia desde invitado comprueba el destino y conserva los datos locales hasta recibir la confirmación. Se excluyen los ejemplos. Las fotos se preparan por separado y los reintentos reutilizan la misma imagen. El libro, los objetos, los marcos, los usos y el saldo se guardan en una transacción. Si falla la conexión, vuelve a abrir la misma cuenta. Si hay clave de edición, introdúcela cuando la aplicación la solicite.
- La importación automática está pensada para una cuenta con el libro vacío. Si ya hay páginas en la nube, se conserva la copia del dispositivo sin mezclar los libros. Una transferencia incompleta hecha por la versión anterior puede requerir revisión manual. Esta actualización no recupera datos que ya se hayan borrado de ambos lugares.
- La tienda evita cobrar dos veces por la misma compra. Un sticker con usos limitados se descuenta al guardarse. La transferencia desde invitado acepta una sola acreditación por cuenta. El saldo local y los puntajes de juego siguen procediendo del dispositivo.
- El chat conserva el borrador en pantalla al fallar el envío. Pulsa enviar de nuevo con el mismo texto para reintentar. El servidor reconoce ese reintento. El borrador no se conserva al recargar la página. La pestaña Personas usa eventos del servidor con reconexión y una consulta periódica de respaldo para despliegues con varias instancias.
- Los juegos y el fondo 3D se cargan en módulos separados. El fondo pausa su renderizado cuando la pestaña queda oculta. Se agruparon consultas independientes y se redujo el tráfico cuando el chat no cambia.
- Se mantiene el anuncio de demostración donde no existe el puente nativo AdMobReward. Si existe el puente, se exige completed=true. Un error del proveedor no concede un premio de demostración. NEXT_PUBLIC_ADMOB_REWARDED_ID permite configurar el identificador de unidad al compilar. El ZIP no incluye una cuenta publicitaria ni activa anuncios comerciales. Para monetizar se requiere integrar el SDK nativo y configurar los identificadores y la verificación del proveedor.

## Pruebas incluidas

Tras compilar, ejecuta ambas pruebas desde la raíz. Cada ejecución inicia un servidor aislado y crea una base temporal. El segundo comando usa el cliente libSQL con un archivo local.

```sh
node tests/regression.mjs
node tests/regression.mjs --libsql
```

Cubren una transferencia interrumpida por una foto ausente, la recuperación sin duplicados, los marcos, la fuente de texto, las hojas, las compras simultáneas, el saldo, los usos de stickers, la entrega de cartas, los eventos de chat y el aislamiento entre cuentas. No requieren las credenciales de producción.
