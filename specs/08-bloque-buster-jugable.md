# SPEC 08 — BLOQUE BUSTER, tercer juego jugable

> **Estado:** Implementado
> **Depende de:** SPEC 05, SPEC 06
> **Fecha:** 2026-12-16
> **Objetivo:** Portar el juego de bloques de `references/started-games/04-arkanoid/` como BLOQUE BUSTER, jugable en `/juegos/bloque-buster/jugar` con teclado, ratón o dedo, y con sus puntuaciones en el leaderboard.

---

## Por qué existe esta spec

Hoy `/juegos/bloque-buster/jugar` muestra PRÓXIMAMENTE, porque `bloque-buster` no tiene módulo en `lib/games/registry.ts`. Por eso `saveScore` rechaza sus puntuaciones y su leaderboard está siempre vacío.

El original está en `game.js` y `levels.js`, con variables globales. Escucha el teclado en `document` y el ratón en el canvas. Dibuja con un spritesheet, reproduce sonidos y pinta su propio HUD y sus overlays de pausa, GAME OVER y victoria. Su canvas ya mide 800×600, así que el espacio de juego encaja sin cambios.

El original mueve la pala con el ratón, y el contrato de la SPEC 05 solo admite acciones de pulsar y soltar. Esta spec amplía el contrato con una entrada de puntero opcional. Esa entrada mueve la pala con el ratón y, en táctil, arrastrando el dedo sobre el CRT. Asteroides y CASCADA no la declaran y no cambian.

---

## Alcance

**Dentro:**

*Juego:*

- Entrada de puntero opcional en el contrato (`lib/games/types.ts`) y en el reproductor (`components/player/game-player.tsx`).
- Motor de BLOQUE BUSTER en TypeScript en `lib/games/bloque-buster/` que implementa `GameModule`.
- Pala, pelota y bloques con la física del original: rebote en paredes, techo y pala invirtiendo la velocidad, y un bloque por paso.
- Los 5 niveles del original con sus patrones y su multiplicador de velocidad.
- 3 vidas. La pelota sale sola desde la pala al empezar, en cada nivel y tras perder una vida.
- Animación de explosión de 150 ms al romper un bloque, redibujada en neón.
- Estética neón con la paleta de Arcade Vault.
- Controles de teclado (← →), ratón, arrastre con el dedo y 2 botones táctiles.
- Registro en `lib/games/registry.ts`, que activa el reproductor en `/juegos/bloque-buster/jugar`.

*Tablero de puntuaciones:*

- Catálogo: se usa la fila `bloque-buster` de la SPEC 06 sin cambios. No hay migración.
- Puntuación entera donde más es mejor: 10 puntos por bloque, como el original.
- Guardado de la partida en `public.scores` desde el modal de fin.
- Leaderboard del juego en la ficha (top 10, «Mejor global», «Partidas»), en su tarjeta de `/games` («MEJOR PUNTUACIÓN») y en su pestaña de `/salon-de-la-fama` (podio y top 12), con estado vacío «SÉ EL PRIMERO».

**Fuera de alcance (para specs futuras):**

- Sonidos (`ball-bounce.mp3`, `break-sound.mp3`) y spritesheet del original.
- Overlay propio de pausa con selector de nivel, y overlays de GAME OVER y victoria. Los sustituye el reproductor.
- Pausa con P o Escape dentro del motor. La pausa es del reproductor.
- HUD dibujado en el canvas.
- Ángulo de rebote según el punto de impacto en la pala, saque manual, power-ups, bloques resistentes o niveles más allá del 5.
- Bonificación por vidas restantes al ganar.
- Pantalla completa y mando.
- Cambios en el modal de fin, `saveScore`, `lib/catalog.ts` o las vistas. El tablero de BLOQUE BUSTER usa el genérico de la SPEC 06 y aquí se verifica.
- Cambiar el id, el título, los textos o la portada de `bloque-buster`.
- Otros juegos del catálogo.
- Tests automatizados.

---

## Modelo de datos

### Catálogo

Sin cambios en `public.games`. Se usa la fila `bloque-buster` creada en la SPEC 06:

| Columna | Valor |
| --- | --- |
| `title` | `BLOQUE BUSTER` |
| `short_description` | Rebota la pelota y destruye muros de neón. |
| `long_description` | Pilota una nave-paleta y rebota un núcleo de plasma para pulverizar muros de bloques cromáticos. Cada nivel reorganiza la grilla en patrones imposibles. ¿Hasta dónde llegará tu racha? |
| `category` | `ARCADE` |
| `cover` | `cover-bricks` |
| `color` | `cyan` |
| `position` | `1` |

El esquema no cambia, así que `lib/supabase/database.types.ts` no se regenera.

### Ampliación del contrato

```ts
// lib/games/types.ts (añadidos; el resto no cambia)
export interface GamePointer {
  keyLabel: string;   // "RATÓN"
  touchLabel: string; // "DEDO"
  label: string;      // "MOVER PALA"
}

export interface GameEngine<Action extends string = string> {
  // …lo de la SPEC 05…
  /** Optional. Pointer position as a fraction of the canvas (0–1 on each axis). */
  setPointer?(x: number, y: number): void;
}

export interface GameModule<Action extends string = string> {
  controls: GameControl<Action>[];
  /** Optional. Declares that the game reads the pointer over the CRT. */
  pointer?: GamePointer;
  create(canvas: HTMLCanvasElement, callbacks: GameCallbacks): GameEngine<Action>;
}
```

Comportamiento del reproductor cuando el módulo declara `pointer`:

- Solo en la fase `playing`, `.crt-screen` recibe `onPointerDown` y `onPointerMove` como props de React. No se añaden listeners a `window`.
- Solo cuenta el puntero principal (`e.isPrimary`). Vale cualquier `pointerType`: ratón, lápiz o dedo.
- La posición se convierte con el `getBoundingClientRect()` del canvas: `x = (clientX − left) / width` e `y = (clientY − top) / height`. El reproductor no la recorta; la recorta el motor.
- Durante `playing`, `.crt-screen` lleva la clase `pointer-live`: `touch-action: none` (arrastrar el dedo no desplaza la página) y `cursor: none`.
- La pantalla de inicio añade una línea con `pointer.keyLabel` (teclado) o `pointer.touchLabel` (táctil) y `pointer.label`, después de los controles y antes de P.
- El puntero no es una acción: `releaseInputs()` no lo toca y no hay botón táctil para él.

Sin `pointer` (Asteroides y CASCADA), el reproductor se comporta exactamente como hoy.

### Módulo

```ts
// lib/games/bloque-buster/index.ts
export type BloqueBusterAction = "left" | "right";
export const bloqueBuster: GameModule<BloqueBusterAction>;
// pointer: { keyLabel: "RATÓN", touchLabel: "DEDO", label: "MOVER PALA" }
```

| Acción | Tecla (`code`) | `keyLabel` | `label` | `touchLabel` |
| --- | --- | --- | --- | --- |
| `left` | `ArrowLeft` | ← | MOVER IZQUIERDA | ◀ |
| `right` | `ArrowRight` | → | MOVER DERECHA | ▶ |

- `left` y `right` mueven la pala mientras se mantienen, a `PADDLE_SPEED`.
- `setPointer(x)` coloca el centro de la pala en `x × WIDTH`, dentro del canvas, como el `mousemove` del original. La `y` se ignora.
- Teclas y puntero se combinan: la pala sigue desde donde la dejó el último en moverla.
- En `registry.ts` la clave es `"bloque-buster": bloqueBuster`.

### Estadísticas del HUD

- `score`: 10 puntos por bloque. El máximo es 2 080 (208 bloques en los 5 niveles), muy por debajo de `SCORE_LIMITS.score.max`.
- `lives`: 3 al empezar. Se resta una cuando la pelota sale por abajo.
- `level`: el nivel actual, de 1 a 5.
- `onGameOver`: al perder la última vida (`lives: 0`), al vaciar el nivel 5 o con FIN. En los dos últimos casos las vidas que quedaban siguen en el HUD. Antes siempre se emite `onStats` con la puntuación final.

### Constantes

Valores del original:

| Constante | Valor |
| --- | --- |
| `WIDTH`, `HEIGHT` | `800`, `600` |
| `PADDLE_W`, `PADDLE_H`, `PADDLE_Y` | `81`, `14`, `560`; empieza centrada (`x = (WIDTH − PADDLE_W) / 2`) |
| `PADDLE_SPEED` | `400` unidades/s |
| `BALL_SIZE` | `16` (caja de colisión de 16×16) |
| `BASE_BALL_VX`, `BASE_BALL_VY` | `200`, `−300` unidades/s, multiplicadas por la velocidad del nivel |
| Posición de saque | Centrada sobre la pala (`y = PADDLE_Y − BALL_SIZE`), y sale ya en movimiento |
| Rebote en la pala | Solo si `vy > 0`, la pelota toca la pala en horizontal y su borde inferior está entre `PADDLE_Y` y `PADDLE_Y + PADDLE_H + 8`. Pone `vy = −|vy|`. |
| Rebote en paredes | Izquierda, derecha y techo invierten `vx` o `vy` y recolocan la pelota en el borde. |
| Pelota perdida | Cuando `y > HEIGHT` |
| `BLOCK_COLS`, `BLOCK_ROWS` | `10`, `6` |
| `BLOCK_W`, `BLOCK_H` | `64`, `24` |
| `BLOCKS_ORIGIN_X`, `BLOCKS_ORIGIN_Y` | `80` (`(800 − 640) / 2`), `80` |
| Choque con bloque | AABB. El primer bloque vivo que toca se destruye, suma `POINTS_PER_BLOCK` e invierte `vy`. Un bloque por paso. |
| `POINTS_PER_BLOCK` | `10` |
| `LIVES` | `3` |
| `EXPLOSION_DURATION` | `150` ms en 4 pasos |
| Velocidad por nivel | `[1.00, 1.10, 1.21, 1.33, 1.46]` |

Niveles (`lib/games/bloque-buster/levels.ts`, mismos patrones y colores que `levels.js`):

| Nivel | Patrón | Bloques | Colores por fila (0–5) |
| --- | --- | --- | --- |
| 1 | Parrilla completa 10×6 | 60 | red, yellow, cyan, magenta, hotpink, green |
| 2 | Pirámide: columnas `[4–5, 3–6, 2–7, 1–8, 0–9, 0–9]` | 40 | gray, cyan, hotpink, yellow, magenta, green |
| 3 | Ajedrez: `(col + row) % 2 === 0` | 30 | yellow en las filas 0–2, magenta en las 3–5 |
| 4 | Filas con huecos `[[2,5,8], [0,4,7,9], [1,3,6], [2,5,8,9], [0,4,7], [1,3,6,9]]` | 39 | cyan, magenta, green, yellow, hotpink, red |
| 5 | Marco y cruz (`col 0/9`, `row 0/5`; `col 4`, `row 2`) | 39 | cyan en el marco, hotpink en la cruz |

Al vaciar un nivel menor que 5 se carga el siguiente. Se borran las explosiones y la pelota vuelve a la pala con la velocidad nueva. La pala no se recentra.

Valores nuevos:

| Constante | Valor | Motivo |
| --- | --- | --- |
| `MAX_STEP` | `1/120` s | El frame se integra en subpasos de como máximo 8,3 ms. Con `dt` de hasta 50 ms, en el nivel 5 la pelota baja 22 unidades por frame, lo mismo que la ventana de rebote de la pala, y podría atravesarla. A 60 Hz caben hasta dos bloques por frame en vez de uno. |

### Colores

| Elemento | Color | Origen |
| --- | --- | --- |
| Bloque `red` | `#ff3b5c` | rojo neón (CASCADA) |
| Bloque `yellow` | `#f5ff00` | `--yellow` |
| Bloque `cyan` | `#00f5ff` | `--cyan` |
| Bloque `magenta` | `#ff006e` | `--magenta` |
| Bloque `hotpink` | `#ff8200` | naranja de acento (llama de Asteroides) |
| Bloque `green` | `#00ff88` | `--green` |
| Bloque `gray` | `#8a8fb5` | `--ink-dim` |
| Pala | `#00f5ff` | `--cyan` (color de la ficha) |
| Pelota | `#e6e9ff` | `--ink` |

Los niveles conservan las claves de color del original (`red`, `hotpink`…) para poder compararlos con `levels.js`. `COLORS` las traduce a la paleta.

### Convenciones

- Espacio de juego de 800×600 unidades, el mismo del original. No hay paneles laterales ni indicadores propios en el canvas.
- La pelota se dibuja como un círculo de radio 8 centrado en su caja de 16×16. La colisión sigue siendo AABB.
- Puntos, vidas y nivel solo se ven en el HUD.
- El motor no importa React, no escucha eventos de `window`, `document` ni del canvas, y no tiene estado a nivel de módulo.
- Todo lo que depende del tiempo usa `dt`, con un tope de 50 ms por frame y subpasos de `MAX_STEP`.

---

## Plan de implementación

Antes de escribir código, consultar en `node_modules/next/dist/docs/` lo que se use de Next, como indica AGENTS.md. Usar `/frontend-design` en el paso visual (6), como indica CLAUDE.md. Implementación de referencia: `lib/games/asteroides/`.

Los pasos van marcados con su bloque. Los dos bloques son obligatorios.

1. **[PUNTUACIONES] Catálogo.** Comprobar con `execute_sql` que existe la fila `bloque-buster` con los valores de la tabla «Catálogo». No hay migración. Verificación: `/juegos/bloque-buster` muestra BLOQUE BUSTER, sus textos y la portada `cover-bricks`, y `/juegos/bloque-buster/jugar` sigue en PRÓXIMAMENTE.
2. **[JUEGO] Contrato y reproductor.** Añadir `GamePointer`, `GameModule.pointer?` y `GameEngine.setPointer?` en `lib/games/types.ts`. En `components/player/game-player.tsx`, pasar `onPointerDown` y `onPointerMove` a `.crt-screen` y añadir la clase `pointer-live` solo si el módulo declara `pointer` y la fase es `playing`. Añadir también la línea del puntero en la pantalla de inicio. Añadir `.crt-screen.pointer-live { touch-action: none; cursor: none; }` en `app/globals.css`, junto a las reglas del reproductor. Actualizar la sección «Contrato» de `.claude/skills/add-game/integration.md` con los dos campos opcionales. Verificación: `npm run build` pasa, y Asteroides y CASCADA se juegan igual que antes, sin línea de puntero y con el cursor visible.
3. **[JUEGO] Entidades y niveles.** Crear `lib/games/bloque-buster/entities.ts` con `WIDTH`, `HEIGHT`, las constantes, `COLORS`, `Paddle`, `Ball`, `Block` y `Explosion` (cada una con `draw(ctx)`) y la función de choque AABB. Crear `lib/games/bloque-buster/levels.ts` con `LEVELS` (`speed` y bloques `{ col, row, color }`), generados como en `levels.js`. Verificación: `npm run lint` pasa.
4. **[JUEGO] Motor.** Crear `lib/games/bloque-buster/engine.ts` con `BloqueBusterEngine implements GameEngine<BloqueBusterAction>`:
   - Estado en la instancia (`idle`, `playing`, `gameover`), pala, pelota, bloques, explosiones, puntos, vidas y nivel.
   - Bucle con `requestAnimationFrame`, `dt` con tope de 50 ms, subpasos de `MAX_STEP` y sin simular el tiempo en pausa.
   - Movimiento de la pala con `left`/`right` y `setPointer`, rebotes, choques, pérdida de vida, cambio de nivel y victoria, con las constantes del original.
   - `onStats` solo cuando cambian puntos, vidas o nivel. Al terminar, `onStats` final y después `onGameOver`, una vez por partida.
   - Al terminar, el bucle se detiene cuando acaban las explosiones.
   - Resolución con `devicePixelRatio` hasta 2. El constructor dibuja el fondo.
   - Verificación: `npm run build` pasa.
5. **[JUEGO] Módulo y registro.** Crear `lib/games/bloque-buster/index.ts` con los 2 controles, `pointer` y `create()`, y añadir `"bloque-buster": bloqueBuster` a `MODULES` en `lib/games/registry.ts`. Verificación: `/juegos/bloque-buster/jugar` muestra el reproductor con ←, →, RATÓN y P. Se puede jugar una partida completa con teclado y otra con ratón.
6. **[JUEGO] Estética.** Fondo negro. Bloques con relleno del color al 25 % y borde de 2 unidades del color, dibujados 2 unidades más pequeños que su celda de 64×24 para que se vea la separación (la colisión usa la celda completa). Pala en cyan y pelota en `--ink`, las dos con `shadowBlur`. Bloques y explosiones sin `shadowBlur`. Explosión en 4 pasos de 37,5 ms: el rectángulo del bloque crece hasta un 30 % y su opacidad baja de 1 a 0,25. Verificación: en pantalla, con los colores de la spec.
7. **[PUNTUACIONES] Tablero de puntuaciones.** Con el contrato actual no requiere código nuevo: la fila `bloque-buster` y el módulo registrado activan `saveScore` y el leaderboard. Verificación, pieza por pieza:
   - Sin puntuaciones: la ficha muestra «SÉ EL PRIMERO» y «—» en «Mejor global» y «Partidas». La tarjeta de `/games` muestra «—», y la pestaña del Salón muestra el podio con «---».
   - Guardar una partida desde el modal inserta exactamente una fila con `game_id = 'bloque-buster'` y `user_id` nulo (`execute_sql`).
   - Sin recompilar, la fila aparece en la tabla de la ficha, en «Mejor global», en «Partidas», en la tarjeta de `/games` y en `/salon-de-la-fama?juego=bloque-buster`.
   - Guardar con el mismo nombre una marca más baja y otra más alta deja una sola fila en el leaderboard, con la más alta.
8. **Cierre.** Ejecutar `npm run build` y `npm run lint`, borrar las filas de prueba de `scores` con `game_id = 'bloque-buster'` y recorrer los criterios de aceptación en escritorio y a 375 px, con emulación táctil.

---

## Criterios de aceptación

**Catálogo y rutas**

- [ ] `npm run build` y `npm run lint` terminan sin errores.
- [ ] `/juegos/bloque-buster/jugar` muestra el reproductor y no PRÓXIMAMENTE.
- [ ] `/games` sigue mostrando 8 tarjetas en el orden de `position`, con BLOQUE BUSTER en la primera.
- [ ] La ficha de BLOQUE BUSTER conserva sus textos, su categoría ARCADE, su color cyan y la portada `cover-bricks`.

**Contrato y reproductor**

- [ ] `GameModule.pointer` y `GameEngine.setPointer` son opcionales, y `asteroides` y `caida` compilan sin cambios.
- [ ] En Asteroides y CASCADA no aparece la línea del puntero, el cursor se ve sobre el CRT y mover el ratón sobre él no hace nada.
- [ ] En BLOQUE BUSTER el cursor se oculta sobre el CRT solo durante la partida, y vuelve a verse en pausa y en el modal de fin.
- [ ] En pausa, mover el ratón sobre el CRT no mueve la pala.

**Partida**

- [ ] Al entrar aparecen ←, →, RATÓN y P, y la partida no avanza hasta pulsar Espacio, hacer clic o tocar el CRT.
- [ ] Ninguna tecla del juego desplaza la página durante la partida.
- [ ] La pala empieza centrada. ← y → la mueven a 400 unidades/s mientras se mantienen, y nunca sale del canvas.
- [ ] Mover el ratón sobre el CRT coloca el centro de la pala bajo el cursor, sin salir del canvas.
- [ ] Al empezar, en cada nivel y tras perder una vida, la pelota sale sola desde la pala hacia arriba y a la derecha.
- [ ] La pelota rebota en las paredes laterales, en el techo y en la pala. El rebote en la pala no cambia su ángulo.
- [ ] Romper un bloque suma 10 puntos, lo elimina y muestra su explosión durante 150 ms con su color.
- [ ] El nivel 01 tiene 60 bloques en 6 filas: rojo, amarillo, cyan, magenta, naranja y verde.
- [ ] Vaciar un nivel pasa al siguiente con su patrón (pirámide, ajedrez, filas con huecos, marco y cruz), y el HUD sube a NIVEL 02, 03, 04 y 05.
- [ ] La pelota del nivel 02 va un 10 % más rápida que la del nivel 01, y la del nivel 05 un 46 % más.
- [ ] Si la pelota sale por abajo, el HUD pierde un ♥ y la pelota vuelve a la pala.
- [ ] Durante la partida el HUD muestra ♥ ♥ ♥ al empezar.
- [ ] Pala cyan, pelota `#e6e9ff`, bloques con los colores de la tabla y fondo negro.
- [ ] Puntos, vidas y nivel solo se ven en el HUD, no en el canvas.
- [ ] El juego no reproduce sonidos ni carga imágenes.

**Pausa y salida**

- [ ] P congela la partida y muestra «EN PAUSA». P o REANUDAR la continúan.
- [ ] Cambiar de pestaña o de ventana pausa la partida, y volver no la reanuda sola.
- [ ] Tras 30 segundos en pausa, la pelota continúa desde la misma posición y con la misma velocidad.
- [ ] Mantener ← al pausar no deja la pala moviéndose al reanudar.
- [ ] Entrar y salir 5 veces no acelera el juego ni deja errores en consola.

**Fin de partida**

- [ ] Perder la última vida abre el modal con la puntuación del HUD, y el HUD muestra «—» en vidas.
- [ ] Vaciar el nivel 05 abre el modal con la puntuación del HUD, que es 2 080 si se rompieron todos los bloques.
- [ ] FIN abre el modal con los puntos actuales.
- [ ] JUGAR DE NUEVO empieza otra partida en el nivel 01, con todos sus bloques, 0 puntos y ♥ ♥ ♥.

**Tablero de puntuaciones**

- [ ] `public.games` tiene la fila `bloque-buster` con título BLOQUE BUSTER, categoría `ARCADE`, color `cyan` y portada `cover-bricks`.
- [ ] Sin puntuaciones, `/juegos/bloque-buster` muestra «SÉ EL PRIMERO» y «—» en «Mejor global» y «Partidas», y su tarjeta de `/games` muestra «—».
- [ ] GUARDAR PUNTUACIÓN inserta exactamente una fila en `scores` con `game_id = 'bloque-buster'` y `user_id` nulo, y muestra «▸ PUNTUACIÓN GUARDADA_».
- [ ] La puntuación guardada aparece sin recompilar en la tabla de `/juegos/bloque-buster`, en «Mejor global», en «Partidas» y en la tarjeta de `/games`.
- [ ] `/salon-de-la-fama?juego=bloque-buster` abre la pestaña BLOQUE BUSTER con la puntuación en el podio y en la tabla.
- [ ] Con 12 puntuaciones guardadas, la ficha muestra 10 filas y el Salón 12, de mayor a menor.
- [ ] El mismo nombre con dos marcas aparece una sola vez, con la más alta.
- [ ] Al terminar, no quedan filas de prueba de `bloque-buster` en `scores`.

**Móvil**

- [ ] Con emulación táctil aparecen 2 botones (◀ ▶) bajo el CRT. Con ratón no aparecen.
- [ ] Con emulación táctil, la pantalla de inicio muestra DEDO · MOVER PALA.
- [ ] Arrastrar el dedo sobre el CRT durante la partida mueve la pala y no desplaza la página.
- [ ] En pausa, arrastrar el dedo sobre el CRT desplaza la página con normalidad.
- [ ] Mantener ◀ o ▶ mueve la pala igual que con el teclado.
- [ ] A 375 px no hay desplazamiento horizontal y el CRT mantiene la proporción 4:3.

---

## Decisiones

- **Sí:** usar la ficha `bloque-buster` sin cambios. **No:** migración de textos. «¿Hasta dónde llegará tu racha?» se lee como la racha de bloques y niveles.
- **No:** el nombre del juego comercial en el título. La plataforma solo usa nombres propios.
- **Sí:** ampliar el contrato con una entrada de puntero opcional. **No:** solo teclado, porque el usuario quiere conservar el control con ratón del original.
- **Sí:** posición como fracción del canvas (0–1). **No:** unidades lógicas en el reproductor, que tendría que conocer el tamaño de cada juego.
- **Sí:** el puntero también es el dedo. Arrastrar sobre el CRT es el equivalente táctil natural del ratón. **No:** solo ratón con botones en táctil.
- **Sí:** handlers de React en `.crt-screen` solo durante `playing`. **No:** listeners en `window`, que moverían la pala con el cursor fuera del CRT.
- **Sí:** ocultar el cursor sobre el CRT durante la partida, porque la pala ya marca dónde está.
- **Sí:** física del original: el rebote en la pala solo invierte `vy` y el ángulo nunca cambia. **No:** ángulo según el punto de impacto, una mecánica que el original no tiene.
- **Sí:** saque automático, como el original. **No:** saque con Espacio, que añadiría una acción nueva.
- **Sí:** terminar la partida al vaciar el nivel 5, como el original. **No:** ciclo infinito de niveles.
- **Sí:** subpasos de `MAX_STEP` para que la pelota no atraviese la pala con `dt` de 50 ms. Cambia «un bloque por frame» por «un bloque por paso».
- **Sí:** redibujar la explosión en neón con la duración y los 4 pasos del original. **No:** portar el spritesheet.
- **Sí:** paleta ampliada a 7 colores, con `hotpink` como naranja y `gray` como `--ink-dim`. **No:** reducir a los 4 colores base, porque filas vecinas compartirían color.
- **Sí:** 3 vidas y el nivel real (1–5) en el HUD.
- **Sí:** 10 puntos por bloque. El máximo (2 080) cabe en `SCORE_LIMITS`, así que no cambian ni el esquema Zod ni el CHECK.
- **No:** sonido, selector de nivel, overlays propios ni HUD en el canvas. El sonido quedó fuera en la SPEC 05, y el resto lo cubre el reproductor.

---

## Riesgos identificados

| Riesgo | Mitigación |
| --- | --- |
| Ampliar el contrato rompe Asteroides o CASCADA. | Los dos campos son opcionales y el reproductor solo los usa si el módulo declara `pointer`. El paso 2 verifica los dos juegos antes de seguir. |
| `touch-action: none` en el CRT impide desplazar la página arrastrando sobre él durante la partida. | Solo se aplica en `playing`. En pausa, en `ready` y en el modal de fin la página se desplaza con normalidad. |
| Con la física original el ángulo no cambia nunca, así que la pelota puede quedar en una órbita que no alcanza los últimos bloques. | Se acepta para conservar la jugabilidad del usuario. FIN termina la partida con los puntos conseguidos. |
| Con un `dt` grande la pelota podría atravesar la pala o un bloque. | Subpasos de `MAX_STEP` (1/120 s). |
| Una tecla queda «pulsada» si la ventana pierde el foco. | El reproductor suelta todas las acciones al pausar y en `blur`. |
| `shadowBlur` en muchos bloques baja los FPS en móviles. | El brillo va solo en la pala y en la pelota. |
| La puntuación se puede falsificar llamando a `saveScore`. | Se acepta, como en la SPEC 06. El control de trampas va en otra spec. |

---

## Qué **no** entra en esta spec

- Sonidos, spritesheet, selector de nivel, overlays y HUD propios del original.
- Ángulo de rebote variable, saque manual, power-ups y niveles más allá del 5.
- Pantalla completa y mando.
- Cambios en el modal, `saveScore` o el leaderboard genérico.
- Cambiar el id, el título, los textos o la portada de `bloque-buster`.
- El resto de juegos del catálogo.
