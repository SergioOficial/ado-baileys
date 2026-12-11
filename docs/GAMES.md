# Ado Arcade

Ado Arcade es una colección de minijuegos estáticos construidos con HTML, CSS y JavaScript puro. No requiere servidor Node.js, base de datos, dependencias externas ni conexión con una sesión de WhatsApp.

## Juegos incluidos

- **Neon Snake** — Snake con teclado y controles táctiles; guarda el récord localmente.
- **Memory Match** — juego de parejas con contador de movimientos.
- **Tres en raya** — dos jugadores en el mismo dispositivo.

## Ejecutar localmente

Abre `site/index.html` en un navegador o sirve la carpeta `site` con cualquier servidor estático. La página principal enlaza los juegos usando rutas relativas.

## Publicar en GitHub Pages

El workflow `.github/workflows/pages.yml` publica el contenido de `site/` automáticamente cuando hay cambios en esa carpeta en `main`. En el repositorio, configura **Settings → Pages → Build and deployment → Source: GitHub Actions**.

Cuando Pages esté habilitado y el workflow termine correctamente, la dirección será:

`https://sergiooficial.github.io/ado-baileys/`

## Añadir un juego

1. Crea un HTML independiente dentro de `site/games/`.
2. Incluye CSS y JavaScript propios para mantener los juegos aislados.
3. Añade una tarjeta en `site/index.html`.
4. Comprueba que los controles funcionen con teclado y pantalla táctil.
5. Evita dependencias externas para mantener el paquete ligero y los juegos disponibles sin instalación.

## Relación con la librería

Ado Arcade es un complemento web del repositorio, no una función ejecutada dentro del proceso de Baileys. Los juegos funcionan por separado y no acceden a credenciales, sesiones ni datos de WhatsApp.
