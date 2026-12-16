# Integración de un juego en Arcade Vault

Reglas que toda spec generada por `/add-game` debe respetar. Salen de la SPEC 05 (reproductor y contrato), la SPEC 06 (catálogo, puntuaciones y leaderboard) y del código actual. Si el código ha cambiado desde que se escribió este archivo, manda el código: compruébalo antes de citarlo en la spec.

---

## Qué ya existe y no se toca

| Pieza | Dónde | Qué hace por el juego nuevo |
| --- | --- | --- |
| Reproductor | `components/player/game-player.tsx` | HUD (jugador, puntuación, vidas, nivel), CRT, pantalla de inicio con los controles, pausa con P, pausa automática al cambiar de pestaña o perder el foco, FIN y SALIR. |
| Controles táctiles | `components/player/touch-controls.tsx` | Un botón por cada `GameControl`, solo con `(pointer: coarse)`. |
| Modal de fin | `components/player/game-over-modal.tsx` | Nombre, GUARDAR PUNTUACIÓN, JUGAR DE NUEVO y VOLVER AL VAULT. Guarda la puntuación que muestra el HUD. |
| Guardado | `app/juegos/[id]/jugar/actions.ts` (`saveScore`) | Valida con `scoreSchema` y **solo acepta ids que estén en el registro**. Inserta en `public.scores`. |
| Ruta | `app/juegos/[id]/jugar/page.tsx` | Muestra `GamePlayer` si el id está en el registro y `ComingSoon` si no. |
| Leaderboard | `lib/catalog.ts`, vistas `leaderboard` y `game_stats` | Ficha (top 10, «Mejor global», «Partidas»), tarjetas («MEJOR PUNTUACIÓN») y `/salon-de-la-fama?juego=<id>` (podio + top 12). Todo por `game_id`. |

Consecuencia: **un juego queda integrado con su leaderboard cuando (1) su id existe en `public.games` y (2) su módulo está en `MODULES` de `lib/games/registry.ts`.** La spec no debe incluir cambios en el reproductor, el modal, `saveScore`, `lib/catalog.ts` ni las vistas, salvo que se decida ampliar el contrato (ver más abajo).

---

## Contrato (`lib/games/types.ts`)

```ts
interface GameModule<Action extends string = string> {
  controls: GameControl<Action>[];
  pointer?: GamePointer; // opcional (SPEC 08): el juego lee el puntero sobre el CRT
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
}
interface GameCallbacks {
  onStats(stats: { score: number; lives: number; level: number }): void; // solo cuando cambia algo
  onGameOver(finalScore: number): void;                                  // una vez por partida
}
interface GameControl<Action> { action; code /* KeyboardEvent.code */; keyLabel; label; touchLabel }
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

---

## Estructura y reglas del motor

Implementación de referencia: `lib/games/asteroides/` (`entities.ts`, `engine.ts`, `index.ts`).

```
lib/games/<id>/
  entities.ts   // entidades y constantes; dibujan con draw(ctx)
  engine.ts     // clase <Id>Engine implements GameEngine<<Id>Action>
  index.ts      // export const <idCamel>: GameModule<<Id>Action> = { controls, create }
```

- Sin React, sin listeners en `window` ni `document`, sin estado a nivel de módulo. Todo el estado vive en la instancia.
- Espacio lógico de **800×600** (`WIDTH`, `HEIGHT`). El CSS escala el canvas al CRT 4:3.
- Resolución interna con `devicePixelRatio`, máximo 2 (`resize()` con `setTransform`).
- Bucle con `requestAnimationFrame`; `dt` en segundos con tope de 50 ms por frame. Al reanudar se descarta el tiempo en pausa (`lastTime = null`).
- Todo lo que dependa del tiempo usa `dt`. Si el original aplica algo por frame (rozamiento, gravedad por tick), convertirlo: `Math.pow(k, dt * 60)`. Si el original avanza por intervalos fijos (la caída de una pieza cada N ms), acumular `dt` en un temporizador.
- Constantes con los valores del original. Si alguna cambia para encajar en 800×600, la spec dice el valor nuevo y el motivo.
- Puntos, vidas y nivel **solo en el HUD**, nunca en el canvas. Sí se dibujan en el canvas los indicadores propios del juego (siguiente pieza, contador de un power-up, líneas…).
- Sin texto GAME OVER ni pausa en el canvas: los pone el reproductor.
- El constructor dibuja un primer fotograma (fondo) para que el CRT no quede vacío.
- Entradas de una pulsación (disparar, rotar, caída instantánea) se marcan al pasar de suelto a pulsado, no mientras se mantiene, como `firePressed` en Asteroides.

---

## Adaptar el original al contrato

Por defecto **se adapta el juego**, no el contrato. Casos habituales:

| El original… | Adaptación |
| --- | --- |
| Tiene un tablero que no es 4:3 (Tetris de 300×600) | Centrar el tablero en 800×600, escalado si hace falta, con paneles laterales dibujados en el canvas (siguiente pieza, líneas). Mantener la cuadrícula original (10×20). |
| No tiene vidas | `lives: 1` durante la partida y `0` al terminar, salvo que el usuario elija otra cosa. |
| No tiene niveles | `level: 1` fijo. |
| Usa el ratón | Traducirlo a acciones de teclado y botones táctiles (por ejemplo, mover la paleta con ← →). Si la posición del ratón es esencial, declarar `pointer` e implementar `setPointer` (SPEC 08). |
| Pausa con P o Escape | Se elimina: pausa el reproductor con P. |
| Tiene pantalla de victoria | Llamar a `onGameOver(score)`; el modal muestra la puntuación. |
| Usa sonido | Fuera de alcance (SPEC 05). |
| Usa spritesheet o imágenes | Redibujar con formas en canvas y la paleta neón. Si el usuario quiere conservarlo, va en `public/games/<id>/` y es una decisión explícita de la spec. |
| Tiene selector de nivel, tema claro/oscuro, récords locales o HUD propio | Fuera: el HUD, el tema y las puntuaciones son de la plataforma. |
| Tiene mecánicas que dependen de dos jugadores locales | Preguntar. Por defecto, un jugador contra la CPU. |

**Ampliar el contrato** solo si una mecánica esencial no se puede adaptar. En ese caso la spec incluye un paso propio que cambia `lib/games/types.ts` y el reproductor sin romper `asteroides`, con su decisión («Sí/No») y su riesgo. Ejemplo: ocultar la columna de vidas del HUD. La entrada de puntero continua ya existe (`pointer`/`setPointer`, SPEC 08).

---

## Controles

- Tabla en la spec: `action` | `code` | `keyLabel` | `label` | `touchLabel`. Las etiquetas van en mayúsculas y en español («ROTAR», «DISPARAR»).
- `code` es `KeyboardEvent.code` (`ArrowLeft`, `Space`, `KeyZ`…). Nunca `KeyP`.
- Si el juego tiene más de 5 acciones, comprobar que los botones táctiles caben a 375 px o agrupar acciones.
- Mantener pulsado y soltar se comunica con `setInput`; el motor decide si una acción repite (con su propio temporizador, como el auto-repeat lateral de Tetris) o es de una pulsación.

---

## Estética

- Fondo negro. Paleta de `app/globals.css`: `--cyan #00f5ff`, `--magenta #ff006e`, `--yellow #f5ff00`, `--green #00ff88` (más naranja `#ff8200` como acento, como la llama de Asteroides).
- Brillo neón con `shadowBlur` en las entidades principales; sin brillo en partículas ni en elementos muy numerosos (rendimiento en móvil).
- Colores en una constante `COLORS` de `entities.ts`, con un comentario que diga la variable CSS de origen.
- Los pasos visuales de la spec indican usar `/frontend-design` (CLAUDE.md).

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
- Verificación en navegador con el MCP de Playwright, en escritorio y a 375 px, con emulación táctil para los botones.
- No hay tests automatizados en el repo.
