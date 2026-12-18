# Integración de un juego en Arcade Vault

Reglas que toda spec generada por `/add-game` debe respetar. Salen de la SPEC 05 (reproductor y contrato), la SPEC 06 (catálogo, puntuaciones y leaderboard), la SPEC 11 (skins), la SPEC 16 (mando táctil) y del código actual. Si el código ha cambiado desde que se escribió este archivo, manda el código: compruébalo antes de citarlo en la spec.

---

## Qué ya existe y no se toca

| Pieza | Dónde | Qué hace por el juego nuevo |
| --- | --- | --- |
| Reproductor | `components/player/game-player.tsx` | HUD (jugador, puntuación, vidas, nivel, skin), CRT, pantalla de inicio con los controles y el selector de skins (ASPECTO), pausa con P, pausa automática al cambiar de pestaña o perder el foco, FIN y SALIR. |
| Skins | `components/player/skin-picker.tsx`, `use-game-skin.ts`, `lib/games/skin-storage.ts` | Selector en la pantalla de inicio y guardado por juego en `localStorage` (`av_skin:<gameId>`). El juego solo pone sus paletas y `setSkin` (ver «Skins»). |
| Mando táctil | `components/player/touch-controls.tsx` | SPEC 16: cruceta a la izquierda y rombo de botones a la derecha, superpuestos en la pantalla del CRT, solo con `(pointer: coarse)` y solo en `playing`. Cada `GameControl` va donde dice su `touch`. |
| Modal de fin | `components/player/game-over-modal.tsx` | Nombre, GUARDAR PUNTUACIÓN, JUGAR DE NUEVO y VOLVER AL VAULT. Guarda la puntuación que muestra el HUD. |
| Guardado | `app/juegos/[id]/jugar/actions.ts` (`saveScore`) | Valida con `scoreSchema` y **solo acepta ids que estén en el registro**. Inserta en `public.scores`. |
| Ruta | `app/juegos/[id]/jugar/page.tsx` | Muestra `GamePlayer` si el id está en el registro y `ComingSoon` si no. |
| Leaderboard | `lib/catalog.ts`, vistas `leaderboard` y `game_stats` | Ficha (top 10, «Mejor global», «Partidas»), tarjetas («MEJOR PUNTUACIÓN») y `/salon-de-la-fama?juego=<id>` (podio + top 12). Todo por `game_id`. |

Consecuencia: **un juego queda integrado con su leaderboard cuando (1) su id existe en `public.games` y (2) su módulo está en `MODULES` de `lib/games/registry.ts`.** La spec no debe incluir cambios en el reproductor, el modal, `saveScore`, `lib/catalog.ts` ni las vistas, salvo que se decida ampliar el contrato (ver más abajo).

---

## Contrato (`lib/games/types.ts`)

```ts
// Desde la SPEC 15, skins y setSkin son obligatorios: un juego sin sus tres skins no compila.
interface GameModule<Action extends string = string> {
  controls: GameControl<Action>[];
  pointer?: GamePointer; // opcional (SPEC 08): el juego lee el puntero sobre el CRT
  dpadDiagonals?: boolean; // opcional (SPEC 16): en sus esquinas la cruceta pulsa los dos brazos
  skins: GameSkins;      // SPEC 11: id → nombre en pantalla; clasico, neon y retro obligatorios
  create(canvas: HTMLCanvasElement, callbacks: GameCallbacks): GameEngine<Action>;
}
interface GameEngine<Action> {
  start(): void;   // partida nueva desde cero; también reinicia
  pause(): void;
  resume(): void;
  finish(): void;  // botón FIN: termina y dispara onGameOver
  setInput(action: Action, pressed: boolean): void;
  destroy(): void; // cancela el bucle; la instancia no se reutiliza
  setPointer?(x: number, y: number): void; // opcional (SPEC 08): fracción del canvas, 0–1; recorta el motor
  setSkin(skin: string): void; // SPEC 11, obligatorio desde la SPEC 15: cambia el aspecto sin recrear el motor
}
interface GameCallbacks {
  onStats(stats: { score: number; lives: number; level: number }): void; // solo cuando cambia algo
  onGameOver(finalScore: number): void;                                  // una vez por partida
}
interface GameControl<Action> { action; code /* KeyboardEvent.code */; keyLabel; label; touchLabel; touch /* SPEC 16, obligatorio */ }
type TouchPlace = { dpad: "up" | "down" | "left" | "right" } | { button: "bottom" | "right" | "left" | "top" };
interface GamePointer { keyLabel /* "RATÓN" */; touchLabel /* "DEDO" */; label /* "MOVER PALA" */ }
```

Comportamiento del reproductor que condiciona al motor:

- Llama a `create()` al montar y a `destroy()` al desmontar. Entre medias puede llamar a `start()` muchas veces (JUGAR DE NUEVO).
- Antes de `start()` el HUD muestra `lives: 3` y `level: 1`. El motor debe emitir `onStats` en `start()` con sus valores iniciales reales.
- El modal guarda `stats.score` del HUD, no el argumento de `onGameOver`. El motor debe llamar a `onStats` con la puntuación final **antes** de `onGameOver`, como `AsteroidesEngine.gameOver()`.
- Con `lives: 0` el HUD muestra «—».
- La tecla P (por `e.key`) pausa y reanuda: ninguna acción puede usar `KeyP`. Espacio arranca la partida en `ready`; después llega al motor si es una acción.
- Al pausar y al perder el foco suelta todas las acciones con `setInput(action, false)`.
- Las teclas de los controles se capturan con `preventDefault()`, así que flechas y Espacio no desplazan la página.
- Si el módulo declara `pointer`, solo durante `playing` el reproductor pasa a `setPointer()` la posición del puntero principal (ratón, lápiz o dedo) sobre el CRT. También oculta el cursor y desactiva el desplazamiento táctil sobre el CRT (`.pointer-live`), y la pantalla de inicio añade la línea del puntero. El puntero no es una acción: no se suelta al pausar. Sin `pointer`, nada de esto ocurre. Referencia: `lib/games/bloque-buster/`.
- La pantalla de inicio muestra el selector ASPECTO con las `skins` del módulo, y el reproductor llama a `setSkin(id)` justo después de crear el motor y cada vez que el jugador elige otra skin, **solo en `ready`**. El motor está parado en ese momento: `setSkin` tiene que redibujar el canvas. JUGAR DE NUEVO conserva la skin. Referencia: `lib/games/bloque-buster/`.

---

## Estructura y reglas del motor

Implementación de referencia: `lib/games/asteroides/` (`entities.ts`, `engine.ts`, `index.ts`).

```
lib/games/<id>/
  entities.ts   // entidades y constantes; dibujan con draw(ctx, palette)
  skins.ts      // <ID>_SKINS (nombres) y PALETTES: los únicos colores del juego (SPEC 11)
  engine.ts     // clase <Id>Engine implements GameEngine<<Id>Action>
  index.ts      // export const <idCamel>: GameModule<<Id>Action> = { controls, skins, create }
```

- Sin React, sin listeners en `window` ni `document`, sin estado a nivel de módulo. Todo el estado vive en la instancia.
- Espacio lógico de **800×600** (`WIDTH`, `HEIGHT`). El CSS escala el canvas al CRT 4:3.
- Resolución interna con `devicePixelRatio`, máximo 2 (`resize()` con `setTransform`).
- Bucle con `requestAnimationFrame`; `dt` en segundos con tope de 50 ms por frame. Al reanudar se descarta el tiempo en pausa (`lastTime = null`).
- Todo lo que dependa del tiempo usa `dt`. Si el original aplica algo por frame (rozamiento, gravedad por tick), convertirlo: `Math.pow(k, dt * 60)`. Si el original avanza por intervalos fijos (la caída de una pieza cada N ms), acumular `dt` en un temporizador.
- Constantes con los valores del original. Si alguna cambia para encajar en 800×600, la spec dice el valor nuevo y el motivo.
- Puntos, vidas y nivel **solo en el HUD**, nunca en el canvas. Sí se dibujan en el canvas los indicadores propios del juego (siguiente pieza, contador de un power-up, líneas…).
- Sin texto GAME OVER ni pausa en el canvas: los pone el reproductor.
- El constructor dibuja un primer fotograma para que el CRT no quede vacío. Con skins, ese fotograma es una vista previa del juego (como el nivel 01 de BLOQUE BUSTER), para que el jugador vea la skin que elige.
- Entradas de una pulsación (disparar, rotar, caída instantánea) se marcan al pasar de suelto a pulsado, no mientras se mantiene, como `firePressed` en Asteroides.

---

## Adaptar el original al contrato

Por defecto **se adapta el juego**, no el contrato. Casos habituales:

| El original… | Adaptación |
| --- | --- |
| Tiene un tablero que no es 4:3 (Tetris de 300×600) | Centrar el tablero en 800×600, escalado si hace falta, con paneles laterales dibujados en el canvas (siguiente pieza, líneas). Mantener la cuadrícula original (10×20). |
| No tiene vidas | `lives: 1` durante la partida y `0` al terminar, salvo que el usuario elija otra cosa. |
| No tiene niveles | `level: 1` fijo. |
| Usa el ratón | Traducirlo a acciones de teclado y del mando táctil (por ejemplo, mover la paleta con ← →). Si la posición del ratón es esencial, declarar `pointer` e implementar `setPointer` (SPEC 08). |
| Pausa con P o Escape | Se elimina: pausa el reproductor con P. |
| Tiene pantalla de victoria | Llamar a `onGameOver(score)`; el modal muestra la puntuación. |
| Usa sonido | Fuera de alcance (SPEC 05). |
| Usa spritesheet o imágenes | Redibujar con formas en canvas y la paleta neón. Si el usuario quiere conservarlo, va en `public/games/<id>/` y es una decisión explícita de la spec. |
| Tiene selector de nivel, tema claro/oscuro, récords locales o HUD propio | Fuera: el HUD, el tema y las puntuaciones son de la plataforma. |
| Tiene mecánicas que dependen de dos jugadores locales | Preguntar. Por defecto, un jugador contra la CPU. |

**Ampliar el contrato** solo si una mecánica esencial no se puede adaptar. En ese caso la spec incluye un paso propio que cambia `lib/games/types.ts` y el reproductor sin romper `asteroides`, con su decisión («Sí/No») y su riesgo. Ejemplo: ocultar la columna de vidas del HUD. La entrada de puntero continua ya existe (`pointer`/`setPointer`, SPEC 08).

---

## Controles

- Tabla en la spec: `action` | `code` | `keyLabel` | `label` | `touchLabel` | `touch`. Las etiquetas van en mayúsculas y en español («ROTAR», «DISPARAR»).
- `code` es `KeyboardEvent.code` (`ArrowLeft`, `Space`, `KeyZ`…). Nunca `KeyP`.
- Lugar en el mando táctil (`touch`, SPEC 16, obligatorio): las direcciones van a la cruceta (`{ dpad: "left" }`) y el resto al rombo (`{ button: "bottom" }`). Cada lugar lo usa un solo control, así que caben como mucho 4 brazos y 4 botones; si hay más acciones, agruparlas. En el rombo, `bottom` es la acción principal, luego `right`, `left` y `top`. Los brazos sin acción salen apagados y los huecos del rombo sin acción no se dibujan.
- El `touchLabel` de un control de la cruceta es la flecha de su brazo (◀ ▶ ▲ ▼), para que la lista de la pantalla de inicio coincida con el mando.
- Los símbolos ▲ ▶ ▼ ◀ ● ⟳ ⤓ tienen dibujo en `components/player/touch-symbol.tsx` (SPEC 17). Si el juego necesita otro, añadirlo ahí: como texto depende de la fuente de cada teléfono.
- `dpadDiagonals: true` solo si el juego necesita dos direcciones a la vez con un pulgar (rotar y propulsar en ASTEROIDES). Sin él, la cruceta pulsa solo el brazo dominante: en un juego de giros absolutos, como SERPENTINA, una diagonal encolaría dos giros.
- Si el juego declara `pointer`, los toques que empiezan en el mando no llegan a `setPointer`. Arrastrar por el resto de la pantalla sí llega.
- Mantener pulsado y soltar se comunica con `setInput`; el motor decide si una acción repite (con su propio temporizador, como el auto-repeat lateral de Tetris) o es de una pulsación.

---

## Estética

- CLÁSICO (la skin por defecto): fondo negro y paleta de `app/globals.css`: `--cyan #00f5ff`, `--magenta #ff006e`, `--yellow #f5ff00`, `--green #00ff88` (más naranja `#ff8200` como acento, como la llama de Asteroides).
- Brillo neón con `shadowBlur` en las entidades principales; sin brillo en partículas ni en elementos muy numerosos (rendimiento en móvil).
- Colores en las paletas de `skins.ts`, con un comentario que diga la variable CSS de origen en CLÁSICO. Fuera de `skins.ts`, el código del juego no tiene `#rgb`, `#rrggbb`, `rgb(`, `rgba(` ni `hsl(`.
- Los pasos visuales de la spec indican usar `/frontend-design` (CLAUDE.md).

---

## Skins (obligatorio)

Todo juego nuevo sale con sus tres skins desde su primera spec (SPEC 11). Implementación de referencia: `lib/games/bloque-buster/skins.ts`.

| Id | Nombre en pantalla | Qué es |
| --- | --- | --- |
| `clasico` | CLÁSICO | La de por defecto: el aspecto del juego con la paleta de arriba. |
| `neon` | NEÓN | CLÁSICO subido de tono: colores más saturados, halos más intensos y algún efecto de luz propio del juego (estela, destello o pulso). |
| `retro` | RETRO | Fósforo de un monitor CRT antiguo: un solo tono (verde o ámbar) en varios niveles de brillo, sin halo, con trazos gruesos alineados a la cuadrícula y sin degradados. |

Reglas:

- **Solo cambian el dibujo del canvas**: colores, brillo, grosor de trazo, fondo del canvas y efectos. Nunca tamaños de colisión, velocidades, tiempos, aleatoriedad, puntuación, vidas, niveles ni controles: todas las skins compiten en el mismo leaderboard.
- **Lo que hay que distinguir para jugar se sigue distinguiendo** en las tres. En RETRO, con un solo tono, por brillo, forma o patrón.
- **Paletas tipadas.** `skins.ts` exporta `<ID>_SKINS = { clasico: "CLÁSICO", neon: "NEÓN", retro: "RETRO" } as const satisfies GameSkins` y `PALETTES: Readonly<Record<<Id>Skin, <Id>Palette>>`, con las mismas claves en las tres. Falta una skin o una clave y no compila.
- **El motor lee la paleta activa** y las entidades la reciben en `draw(ctx, palette)`. `setSkin(id)` cambia la paleta (un id desconocido es CLÁSICO) y redibuja si el bucle está parado.
- **Pixel art con paleta** (SPEC 12). Si el juego dibuja matrices de píxeles, como las frutas de SERPENTINA, la matriz se queda en su archivo con un carácter por parte (`parts`: cuerpo, hoja, brillo…) y la paleta da el color de cada parte, tipada para que falte una parte y no compile. Las matrices no cambian con la skin. En RETRO, cada matriz se distingue por su silueta y por el brillo de sus partes. Referencia: `lib/games/serpentina/fruits.ts` y `lib/games/serpentina/skins.ts`.
- **Estado de dibujo aparte.** Estelas, destellos o pulsos viven en la instancia, avanzan con `dt` y ninguna regla del juego los lee.
- **Presupuesto de brillo.** `shadowBlur` solo en las entidades principales, en las tres skins. En NEÓN, como mucho el doble que en CLÁSICO. RETRO, sin `shadowBlur`.
- **Arte propio** dibujado en el canvas (SPEC 10), sin imitar el aspecto de un juego comercial.
- El HUD, el marco CRT y el resto de la página no cambian con la skin.
- La spec del juego lleva una tabla «Colores» con las claves de la paleta y una columna por skin, y sus criterios comprueban las tres skins en el navegador.
- `references/game-with-themes.md` es la tabla del agente `skin-designer`: al hacer jugable un juego, pídele que lo revise.

---

## Catálogo, migración y portada

- El id debe existir en `public.games` (fuente: `supabase/migrations/`). Columnas: `id` (`^[a-z0-9-]+$`), `title`, `short_description`, `long_description`, `category` (`ARCADE|PUZZLE|SHOOTER|VERSUS`), `cover`, `color` (`cyan|magenta|yellow|green`), `position` (única).
- **Id existente con textos que no encajan:** migración nueva `supabase/migrations/<YYYYMMDDHHMMSS>_<id>_jugable.sql` con un `update` de los textos.
- **Id nuevo:** migración nueva con el `insert`. Si la `position` elegida ya está ocupada, la migración desplaza las demás (cuidado con la restricción `unique`: actualizar en dos pasos o con valores temporales).
- Las migraciones se aplican con el MCP de Supabase (`apply_migration`), se revisa `get_advisors` (seguridad) y se verifica con `execute_sql`. `lib/supabase/database.types.ts` solo se regenera si cambia el esquema (un `insert` o `update` de filas no lo cambia).
- **Portada nueva:** clase `.cover-<id>` en `app/globals.css`, junto a las demás («Cover art generators»), en CSS puro con gradientes y `::before`/`::after`, como `.cover-asteroides`. Si el id ya existe, se conserva su portada salvo que el usuario quiera otra.
- `getGames()` usa `"use cache"` con `cacheLife("hours")`: tras la migración, reiniciar `next dev` para ver el juego nuevo o los textos nuevos.
- `generateStaticParams` lee el catálogo al compilar: `npm run build` necesita las variables de Supabase.

---

## Tablero de puntuaciones (obligatorio)

Todo juego sale con su tablero de puntuaciones funcionando. La spec lo trata como un bloque propio del plan (pasos `[PUNTUACIONES]`), no como un efecto secundario del registro.

El tablero de un juego son estas piezas, todas por `game_id`:

| Pieza | Dónde se ve | De dónde sale |
| --- | --- | --- |
| Fila del catálogo | Ficha, tarjetas, pestañas del Salón | `public.games` (migración) |
| Guardado | Modal de fin → «▸ PUNTUACIÓN GUARDADA_» | `saveScore` → `public.scores`; exige el módulo en el registro |
| Top 10 | Tabla «MEJORES PUNTUACIONES» de `/juegos/<id>` | `getLeaderboard(id, 10)`, vista `leaderboard` |
| «Mejor global» y «Partidas» | Ficha `/juegos/<id>` | `getGameStats()`, vista `game_stats` |
| «MEJOR PUNTUACIÓN» | Tarjeta del juego en `/games` | `getGameStats()` (`components/library.tsx`) |
| Podio y top 12 | Pestaña `/salon-de-la-fama?juego=<id>` | `getLeaderboard(id, 12)` |
| Estado vacío | Ficha y Salón sin puntuaciones: «SÉ EL PRIMERO» y «—» | `components/leaderboard-empty.tsx` |

Reglas:

- Con el contrato actual no hace falta código nuevo para el tablero: basta con la fila en `games` y el módulo registrado. Aun así, la spec incluye el paso que lo **verifica pieza por pieza** y sus criterios de aceptación.
- Si el juego necesita algo que el tablero genérico no da (orden ascendente, varias puntuaciones por partida, modos separados), no se adapta el tablero: se adapta la puntuación del juego. Si el usuario insiste, ampliarlo es un paso explícito de la spec, con migración, cambios en `lib/catalog.ts` y su decisión.
- La puntuación es un entero ≥ 0 donde **más es mejor**: el leaderboard ordena por `score desc` y desempata por `created_at asc`. Un juego de tiempo o de movimientos convierte su resultado en puntos.
- El leaderboard guarda la mejor marca de cada nombre: el mismo nombre dos veces deja una sola fila con la marca más alta.
- Límite: `SCORE_LIMITS.score.max` (`lib/score-schema.ts`) = CHECK `score between 0 and 10000000` de `public.scores`. Si el juego puede pasar de 10 000 000, la spec cambia **ambos** en el mismo paso (migración + esquema Zod).
- La puntuación debe ser un entero ≥ 0.
- Verificación en la spec, en este orden:
  1. Sin puntuaciones: la ficha muestra «SÉ EL PRIMERO» y «—» en «Mejor global» y «Partidas»; la tarjeta muestra «—»; la pestaña del Salón muestra el podio con «---».
  2. Guardar una partida inserta exactamente una fila con `game_id = '<id>'` y `user_id` nulo (comprobar con `execute_sql`).
  3. La fila aparece en la ficha, en «Mejor global», en «Partidas», en la tarjeta de `/games` y en `/salon-de-la-fama?juego=<id>` sin recompilar.
  4. Guardar dos veces con el mismo nombre (una marca más baja y otra más alta) deja una sola fila en el leaderboard, con la más alta.
  5. Las filas de prueba se borran en el cierre.

---

## Inventario del original

Antes de preguntar, anota de la referencia:

- Tamaño del canvas y cuadrícula.
- Entidades y constantes (velocidades, tamaños, tiempos, puntos por acción).
- Entradas: teclas, ratón, táctil, y cuáles son de una pulsación.
- Estados: inicio, pausa, game over, victoria, transición de nivel.
- Vidas, niveles y cómo se calcula la puntuación.
- Dependencias externas: sonidos, imágenes, otros `.js` (por ejemplo, `levels.js`).
- Variables globales y listeners de `window`/`document` que habrá que mover a la instancia.
- Bucle: `requestAnimationFrame` con o sin `dt`, `setInterval`, lógica por frame.
- Lo que dibuja en el canvas y habría que quitar (HUD, textos de estado).

---

## Originalidad

- Título, textos y portada propios de Arcade Vault (como CAÍDA o BLOQUE BUSTER), en español.
- No recrear un juego comercial concreto: ni su nombre, ni personajes, ni arte, música, niveles o aspecto. Las mecánicas de un género sí se pueden usar.
- Un juego de `references/started-games/` es del usuario: se porta su jugabilidad, con la estética de la plataforma.

---

## Docs y herramientas

- Next.js 16.4 difiere de versiones anteriores: los pasos que usen APIs de Next citan la guía de `node_modules/next/dist/docs/` (AGENTS.md). Un juego normal no necesita APIs nuevas de Next.
- Verificación en navegador con el MCP de Playwright, en escritorio y a 375 px, con emulación táctil para el mando. `(pointer: coarse)` se emula por CDP desde `browser_run_code_unsafe` (`Emulation.setTouchEmulationEnabled`) y los toques con `Input.dispatchTouchEvent` (SPEC 16).
- No hay tests automatizados en el repo.
