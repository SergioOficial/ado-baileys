# Baileys Lab

El laboratorio estático vive en `site/lab/index.html` y se publica con GitHub Pages.

## Qué permite hacer

- Seleccionar helpers disponibles.
- Introducir JID y parámetros de ejemplo.
- Validar formato de JID, texto, opciones de encuesta y coordenadas.
- Generar y copiar fragmentos CommonJS para usarlos en un bot.

## Modo actual: demostración local

El navegador no ejecuta Node.js ni puede abrir una sesión de Baileys por sí solo. Por eso, las validaciones y ejemplos se generan localmente y no envían mensajes a WhatsApp.

## Para habilitar pruebas reales

Se necesita desplegar un servicio Node.js separado que:

1. Importe `@ado/baileys` y cree una conexión controlada.
2. Guarde la autenticación de WhatsApp únicamente en almacenamiento privado del servidor.
3. Exponga una API HTTPS autenticada con operaciones permitidas y validadas.
4. Mantenga una lista de destinos autorizados y límites de uso.
5. Nunca devuelva credenciales, archivos de sesión ni claves privadas al navegador.
6. Permita desconectar la sesión y revocar el acceso.

La página de GitHub Pages podrá llamar a ese servicio cuando exista una URL HTTPS y un mecanismo de autenticación seguro. No se debe pegar el archivo de sesión, QR de vinculación, código de emparejamiento ni contraseñas en la página.

## Añadir funciones al laboratorio

Añade los campos y validaciones correspondientes en el objeto `fields` y en la función `run()` de `site/lab/index.html`. Documenta la función y su firma real en `docs/UTILIDADES.md`.
