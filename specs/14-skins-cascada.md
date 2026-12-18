# SPEC 14 — Skins de CASCADA

> **Estado:** Implementado
> **Depende de:** SPEC 07, SPEC 11, SPEC 12
> **Fecha:** 2026-12-17
> **Objetivo:** Dar a CASCADA sus tres skins obligatorias, CLÁSICO, NEÓN y RETRO, con el sistema de skins de la SPEC 11 y sin cambiar su jugabilidad.

---

## Por qué existe esta spec

La SPEC 11 creó el sistema de skins (contrato, selector ASPECTO y guardado por juego) y la SPEC 12 lo llevó a un segundo juego. CASCADA sigue con un único aspecto. Sus colores están en `COLORS` y `GHOST_ALPHA` de `lib/games/caida/entities.ts` y en `PALETTE`, `BLOCK_FILL_ALPHA`, `GLOW_BLUR` y un `"#000"` suelto de `lib/games/caida/engine.ts`. Su módulo no declara `skins`, así que la pantalla de inicio no muestra el selector. `references/game-with-themes.md` la marca con ✗ en las tres skins.

El caso especial son las piezas. CASCADA tiene 8 (las 7 clásicas y la tuerca de la SPEC 07) y hoy cada una se distingue por su color. En RETRO, con un solo tono, se tienen que seguir distinguiendo entre sí y de la pieza fantasma.

Además, la pantalla de inicio de hoy solo dibuja el tablero vacío, así que elegir una skin apenas se notaría. Esta spec añade una vista previa, como la de BLOQUE BUSTER y SERPENTINA.

ASTEROIDES tiene su propia spec (SPEC 13), que se implementa a la vez en otra rama de trabajo, y no cambia aquí.

---

## Alcance

**Dentro:**

- Paletas de CLÁSICO, NEÓN y RETRO en `lib/games/caida/skins.ts`. CLÁSICO tiene los valores de hoy.
- Motor que dibuja con la paleta activa. `COLORS`, `GHOST_ALPHA`, `PALETTE`, `BLOCK_FILL_ALPHA`, `GLOW_BLUR` y el negro suelto desaparecen.
- `setSkin(id)` en el motor y `skins` en el módulo, que pasa a `GameModuleWithSkins`. Así el reproductor muestra ASPECTO.
- Vista previa en la pantalla de inicio: una pila fija con las 8 piezas, una T recién aparecida con su fantasma, SIGUIENTE con la tuerca y LÍNEAS a 0, detrás del velo.
- NEÓN: colores más saturados, tubos con núcleo blanco, halo más intenso y dos efectos de luz: la estela de la caída instantánea y el destello de las líneas completadas.
- RETRO: fósforo ámbar en 6 niveles sobre el fondo, sin halo, bordes de 4 unidades, un patrón propio dentro de cada pieza, fantasma de contorno oscuro y tablero con paredes laterales gruesas.

**Fuera de alcance (para specs futuras):**

- Skins de ASTEROIDES (SPEC 13).
- Volver obligatorios `skins` y `setSkin` y borrar `GameModuleWithoutSkins`. Lo hará una pasada posterior, cuando ASTEROIDES y CASCADA tengan skins.
- Cambios en el sistema de la SPEC 11: `lib/games/types.ts`, `lib/games/skin-storage.ts`, `lib/games/registry.ts`, `components/player/` y los estilos `.player-skins*`.
- Cambios en `integration.md`, `game-spec-template.md`, `references/implemented-games.md` y `references/game-with-themes.md`. Los actualiza quien coordina esta pasada, con el resultado de esta spec.
- Cualquier cambio de jugabilidad: tablero, piezas, sorteo, rotación, desplazamientos contra la pared, repetición de teclas, gravedad, fijado, puntuación, niveles, vidas o controles.
- Animaciones que cambien el ritmo del juego, como retrasar la limpieza de líneas para animarla.
- Cambiar la tipografía de los paneles SIGUIENTE y LÍNEAS.
- Cambiar la skin durante la partida, en pausa o en el modal de fin.
- Que la skin cambie el HUD, el marco CRT, los overlays, el modal de fin o el resto de la página.
- Sonido.
- Skins en el leaderboard, en `scores` o en el Salón de la Fama.
- Desbloquear skins con puntos o guardarlas en una cuenta o en Supabase.
- Skins más allá de las tres obligatorias.
- Cambiar la portada `.cover-tetro` o la ficha del catálogo.
- Tests automatizados.

---

## Modelo de datos

### Módulo y motor

```ts
// lib/games/caida/index.ts
export const caida: GameModuleWithSkins<CaidaAction>; // skins: CAIDA_SKINS

// lib/games/caida/engine.ts
export class CaidaEngine implements SkinnableGameEngine<CaidaAction> {
  /** Cambia el aspecto sin tocar la partida; redibuja al momento si el bucle está parado. */
  setSkin(skin: string): void;
  // …lo de la SPEC 07…
}

// lib/games/caida/entities.ts (funciones puras nuevas)
/** Fila más baja a la que puede caer la pieza: donde se dibuja el fantasma. */
export function landingRow(board: Board, piece: Piece): number;
/** Filas completas del tablero, de arriba abajo. Solo lectura. */
export function fullRows(board: Board): number[];
```

- Controles, acciones y `create()` no cambian.
- `setSkin` con un id que el juego no tiene usa CLÁSICO.
- `ghostY()` pasa a llamar a `landingRow()`, que hace la misma búsqueda. Así la vista previa la comparte.

### Paletas (`lib/games/caida/skins.ts`)

```ts
export const CAIDA_SKINS = { clasico: "CLÁSICO", neon: "NEÓN", retro: "RETRO" } as const satisfies GameSkins;
export type CaidaSkin = keyof typeof CAIDA_SKINS;

/** Cómo se llena el interior de un bloque: entero, vacío o una marca de 3×3 cuadros. */
export type BlockPattern = "solid" | "hollow" | "bar" | "pipe" | "plus" | "dot" | "diag" | "corners";

export interface PieceStyle {
  stroke: string;
  fill: string;
  pattern: BlockPattern;
}

/**
 * "tube": relleno translúcido y contorno centrado en el borde del bloque, con brillo y núcleo
 * opcionales (CLÁSICO, NEÓN). "pixel": borde opaco por dentro del bloque y la marca del patrón (RETRO).
 */
export type BlockMode = "tube" | "pixel";

export interface Shine { color: string; alpha: number }

/** Estela de la caída instantánea: un degradado por columna, de `from` al color de la pieza. */
export interface DropTrail { from: string; alpha: number; time: number }

/** Destello de cada línea completada: una franja que se apaga y se estrecha hasta desaparecer. */
export interface LineFlash { color: string; alpha: number; time: number }

export interface CaidaPalette {
  background: string;
  /** Por tipo de pieza (1–8). Falta una pieza y no compila. */
  pieces: Readonly<Record<PieceType, PieceStyle>>;
  blockMode: BlockMode;
  blockFillAlpha: number;
  blockBorder: number;
  blockCore: string | null;
  shine: Shine | null;
  pieceGlow: number;
  ghostAlpha: number;
  /** null = el fantasma es la pieza a `ghostAlpha`; un estilo = ese estilo para todos los fantasmas. */
  ghost: PieceStyle | null;
  grid: string;
  gridWidth: number;
  frame: string;
  frameWidth: number;
  /** true = marco cerrado; false = solo las paredes laterales. */
  frameClosed: boolean;
  /** Opacidad de la línea fina exterior del marco; 0 = sin ella. */
  frameEchoAlpha: number;
  label: string;
  value: string;
  box: string;
  boxWidth: number;
  dropTrail: DropTrail | null;
  lineFlash: LineFlash | null;
}

export const PALETTES: Readonly<Record<CaidaSkin, CaidaPalette>>;
/** La paleta de un id de skin; CLÁSICO si el juego no la tiene. */
export function paletteFor(skin: string): CaidaPalette;
```

- Las tres paletas tienen las mismas claves: falta una clave, una skin o una pieza y no compila.
- Tamaños y grosores en unidades de juego. `shadowBlur` en unidades de juego, escalado por el `devicePixelRatio`, como hoy.
- Las marcas de los patrones (qué cuadros de la rejilla de 3×3 se encienden) viven en `engine.ts`, tipadas por `BlockPattern`: no son colores.

### Colores

General y bloques:

| Clave | CLÁSICO | NEÓN | RETRO |
| --- | --- | --- | --- |
| `background` | `#000` | `#05000c` | `#0c0800` |
| `blockMode` | `tube` | `tube` | `pixel` |
| `blockFillAlpha` | `0.3` | `0.5` | `1` |
| `blockBorder` | `2` | `3` | `4` |
| `blockCore` | `null` | `rgba(255, 255, 255, 0.75)` | `null` |
| `shine` | `#ffffff`, `0.5` | `#ffffff`, `0.35` | `null` |
| `pieceGlow` | `14` | `24` | `0` |
| `ghostAlpha` | `0.2` | `0.2` | `1` |
| `ghost` | `null` | `null` | borde `#3a2800`, relleno `#0c0800`, `hollow` |

Piezas. En CLÁSICO y NEÓN, borde y relleno son el mismo color y el patrón es `solid`. En RETRO, cada celda dice borde, relleno y patrón:

| `pieces.<tipo>` | CLÁSICO | NEÓN | RETRO |
| --- | --- | --- | --- |
| `1` I | `#00f5ff` (`--cyan`) | `#00fbff` | `#ffcc66`, `#b87d00`, `bar` |
| `2` O | `#f5ff00` (`--yellow`) | `#fbff00` | `#ffcc66`, `#ffb000`, `solid` |
| `3` T | `#ff006e` (`--magenta`) | `#ff0080` | `#ffb000`, `#ffcc66`, `plus` |
| `4` S | `#00ff88` (`--green`) | `#00ff6a` | `#ffb000`, `#b87d00`, `pipe` |
| `5` Z | `#ff3b5c` (rojo neón) | `#ff1744` | `#6e4b00`, `#ffb000`, `diag` |
| `6` J | `#4d7cff` (azul neón) | `#3366ff` | `#b87d00`, `#ffcc66`, `dot` |
| `7` L | `#ff8200` (naranja de acento) | `#ff6a00` | `#ffcc66`, `#b87d00`, `corners` |
| `8` tuerca | `#e6e9ff` (`--ink`) | `#e4dcff` | `#ffcc66`, `#0c0800`, `hollow` |

Tablero y paneles:

| Clave | CLÁSICO | NEÓN | RETRO |
| --- | --- | --- | --- |
| `grid` | `rgba(230, 233, 255, 0.05)` (`--ink` al 5 %) | `rgba(157, 140, 255, 0.12)` | `#241900` |
| `gridWidth` | `1` | `1` | `2` |
| `frame` | `#ff006e` (`--magenta`, color de la ficha) | `#ff0080` | `#b87d00` |
| `frameWidth` | `2` | `2` | `4` |
| `frameClosed` | `true` | `true` | `false` |
| `frameEchoAlpha` | `0.3` | `0.55` | `0` |
| `label` | `#8a8fb5` (`--ink-dim`) | `#9d8cff` | `#b87d00` |
| `value` | `#e6e9ff` (`--ink`) | `#ffffff` | `#ffcc66` |
| `box` | `#4a4f70` (`--ink-faint`) | `#4b3d8f` | `#6e4b00` |
| `boxWidth` | `1` | `1` | `4` |

Efectos:

| Clave | CLÁSICO | NEÓN | RETRO |
| --- | --- | --- | --- |
| `dropTrail` | `null` | de `rgba(5, 0, 12, 0)` al color de la pieza, opacidad `0.5`, `0.25` s | `null` |
| `lineFlash` | `null` | `#ffffff`, opacidad `0.85`, `0.25` s | `null` |

Origen de CLÁSICO: `COLORS` y `GHOST_ALPHA` de `entities.ts` y `PALETTE`, `BLOCK_FILL_ALPHA`, `GLOW_BLUR`, el fondo `#000` y los grosores de `engine.ts` (SPEC 07), sin cambios.

Los tonos ámbar de RETRO, de más oscuro a más claro: `#0c0800` (fondo), `#241900` (rejilla), `#3a2800` (fantasma), `#6e4b00`, `#b87d00`, `#ffb000` y `#ffcc66`. Son los de BLOQUE BUSTER y el `#241900` de la rejilla de SERPENTINA.

### Qué distingue cada pieza en RETRO

Cada pieza lleva dentro una marca de 3×3 cuadros de 6 unidades, distinta en las 8, y un brillo de borde y de relleno propio. Las dos parejas de piezas espejo (S y Z, J y L) cambian de marca y de brillo a la vez.

| Pieza | Marca | Cómo se ve |
| --- | --- | --- |
| I | `bar` (−) | Borde muy claro y una barra horizontal media. |
| O | `solid` (■) | El bloque más claro: borde muy claro y relleno claro entero. |
| T | `plus` (+) | Borde claro y una cruz muy clara. |
| S | `pipe` (\|) | Borde claro y una barra vertical media. |
| Z | `diag` (\\) | Borde oscuro y una diagonal clara. |
| J | `dot` (·) | Borde medio y un punto muy claro en el centro. |
| L | `corners` | Borde muy claro con las cuatro esquinas engrosadas en tono medio. |
| Tuerca | `hollow` | Borde muy claro y el interior vacío, como la propia tuerca. |
| Fantasma | `hollow` | Solo un contorno en `#3a2800`, más oscuro que el borde de cualquier pieza. |

### Efectos

- **Bloque `tube` (CLÁSICO, NEÓN).** Como hoy: relleno a `blockFillAlpha` de 24×24 a 3 unidades del borde de la celda, contorno de `blockBorder` centrado en ese cuadrado y franja de brillo de 2 unidades (`shine`). Con `blockCore`, una línea de 1 unidad en el centro del contorno (tubo de neón).
- **Bloque `pixel` (RETRO).** Cuadrado de 26×26 a 2 unidades del borde de la celda (el mismo hueco que deja hoy el contorno de CLÁSICO), borde opaco de `blockBorder` por dentro y, en el hueco de 18×18, la marca del patrón en cuadros de 6. Sin transparencias.
- **Fantasma.** Sin `ghost`, la pieza a `ghostAlpha` y sin halo, como hoy. Con `ghost`, ese estilo para todas las piezas.
- **Rejilla.** Líneas de `gridWidth` en los bordes de las celdas. En RETRO, de 2 unidades, caen justo en el hueco de 4 entre bloques.
- **Marco.** Cerrado, como hoy (2 unidades por fuera a los lados y por dentro arriba y abajo, más la línea exterior a `frameEchoAlpha`). En RETRO, solo las paredes laterales de 4 unidades por fuera del tablero: el tablero ocupa todo el alto del canvas, y un marco de 4 arriba y abajo taparía la primera y la última fila.
- **Paneles.** SIGUIENTE y LÍNEAS con los colores `label` y `value`, y la caja de la siguiente pieza con un borde de `boxWidth` en la misma posición que hoy. Tipografía sin cambios.
- **Estela (NEÓN).** En cada caída instantánea, sobre cada columna de la pieza, un rectángulo de 24 de ancho desde donde estaba la pieza hasta donde cayó, con un degradado de `from` arriba al color de la pieza abajo. Su opacidad baja de `alpha` a 0 en `time` segundos. Va bajo los bloques fijados, así que nunca tapa ninguno.
- **Destello (NEÓN).** Al completar líneas, cada fila completada se cubre de `color` a opacidad `alpha` y se estrecha hacia su centro hasta desaparecer en `time` segundos. Va sobre los bloques fijados y bajo el fantasma y la pieza que cae.
- **Brillo.** `shadowBlur` solo en la pieza que cae y en la siguiente, en las tres skins. En NEÓN, 24 (< 2 × 14). La estela, el destello, los bloques fijados y el fantasma nunca llevan `shadowBlur`. RETRO no lleva ninguno.
- **Alineado (RETRO).** Todas las posiciones y tamaños son enteros, así que con `devicePixelRatio` 1 o 2 cada borde cae en un píxel del canvas. En el tablero, todo cae además en múltiplos de 2 unidades.

### Vista previa

- En la pantalla de inicio (`idle`), el motor dibuja el tablero con una pila fija en las filas 15 a 19, una T en la fila de arriba pegada a la pared izquierda (columna 0, fila 0), su fantasma sobre la tuerca (filas 15 y 16), SIGUIENTE con la tuerca y LÍNEAS a 0, todo con la skin activa.
- La pila tiene las otras 7 piezas en orientaciones reales y ninguna fila completa:

  ```
  fila 15  .......Z..
  fila 16  ....SSZZL.
  fila 17  NNNSSJZ.L.
  fila 18  N.NOOJJJLL
  fila 19  NNNOOIIII.
  ```

  (`N` es la tuerca.)
- La vista previa es fija y no usa `Math.random`, así que el sorteo de la partida no cambia. `start()` empieza como hoy, con el tablero vacío.
- En escritorio, la T queda sobre el texto de la pantalla de inicio, y el fantasma y la pila, debajo. A 375 px el texto ocupa más alto: la T se ve arriba y la pila asoma bajo «PULSA PARA EMPEZAR».

### Convenciones

- La jugabilidad de la SPEC 07 no cambia. La lógica solo añade llamadas de dibujo, que ninguna regla del juego lee: `afterglow.drop()` en `hardDrop()` (antes de mover la pieza), `afterglow.flash(fullRows(board))` en `lockPiece()` (entre `merge()` y `clearLines()`), `afterglow.update(dt)` en `update()` y `afterglow.reset()` en `start()`.
- La estela y el destello son estado de dibujo en `lib/games/caida/afterglow.ts` (clase `Afterglow`, una por motor). Solo se graban si la paleta activa los tiene, avanzan con `dt` y empiezan vacíos en cada partida.
- El orden de dibujo de CLÁSICO no cambia: fondo, rejilla, bloques fijados, marco, fantasma, pieza que cae y paneles. La estela va entre la rejilla y los bloques fijados, y el destello entre los bloques fijados y el marco.
- Los colores del juego solo están en `skins.ts`. El resto del código del juego no contiene `#rgb`, `#rrggbb`, `rgb(`, `rgba(` ni `hsl(`.
- El motor sigue sin React, sin listeners y sin estado a nivel de módulo.
- El reproductor, el selector y el guardado de la SPEC 11 no cambian: el selector aparece porque el módulo declara `skins`.

---

## Plan de implementación

Antes de escribir código, consultar en `node_modules/next/dist/docs/` lo que se use de Next, como indica AGENTS.md (esta spec no usa APIs de Next). Usar `/frontend-design` en los pasos visuales (3 a 6), como indica CLAUDE.md. Antes del paso 1:

- Capturar CASCADA: pantalla de inicio en escritorio y a 375 px, y unos segundos de partida.
- Tomar las huellas del canvas de CASCADA en CLÁSICO con un arnés determinista: `requestAnimationFrame` manual a 60 Hz, `Math.random` controlado y una huella FNV-1a del canvas entero, con 5 lecturas previas en la pantalla de inicio y 3 al empezar. Tres partidas: semilla 42 hasta llenar el tablero (33 huellas), semilla 7 con las piezas llevadas a la izquierda (22 huellas) y una con piezas escogidas que hace un tetris y una doble y termina con FIN (38 huellas).
- Tomar las huellas de la vista previa de BLOQUE BUSTER y de SERPENTINA en sus tres skins.
- Tomar la suma SHA-1 de `lib/games/types.ts`, `lib/games/skin-storage.ts`, `lib/games/registry.ts`, `components/player/*`, `app/globals.css` y las carpetas de BLOQUE BUSTER y SERPENTINA.

1. **Paletas.** Crear `lib/games/caida/skins.ts` con `CAIDA_SKINS`, los tipos, `PALETTES` con las tablas de «Colores» y `paletteFor()`. Todavía no se usa. Verificación: `npx eslint lib/games/caida --max-warnings 0` y `npx tsc --noEmit --incremental false` pasan. Quitar temporalmente `retro` de `PALETTES`, o una pieza de una paleta, hace fallar `tsc`.
2. **Motor con paleta (modo `tube`).** En `entities.ts`, quitar `COLORS` y `GHOST_ALPHA` y añadir `landingRow()` y `fullRows()`. En `engine.ts`, guardar la paleta activa, añadir `setSkin()`, dibujar fondo, rejilla, bloques, fantasma, marco y paneles con la paleta, y quitar `PALETTE`, `BLOCK_FILL_ALPHA` y `GLOW_BLUR`. `ghostY()` llama a `landingRow()`. El módulo aún no declara `skins`. Verificación:
   - `npm run build` pasa.
   - `grep -nE "#[0-9a-fA-F]{3,8}\b|rgba?\(|hsla?\(" lib/games/caida` solo encuentra `skins.ts`.
   - Las 93 huellas de CLÁSICO coinciden con las de antes.
3. **RETRO (modo `pixel`).** En `engine.ts`, el bloque `pixel` con las marcas de 3×3, el estilo fijo del fantasma, las paredes del marco abierto y los grosores de rejilla y caja. En `index.ts`, declarar `skins: CAIDA_SKINS` con `GameModuleWithSkins`. Verificación: la pantalla de inicio muestra ASPECTO; una partida en RETRO se ve con los tonos de la tabla; las 93 huellas de CLÁSICO siguen coincidiendo.
4. **Vista previa.** En `engine.ts`, la pila, la T, su fantasma y los paneles de la sección «Vista previa», dibujados en `idle`. Verificación: capturas de la pantalla de inicio en las tres skins, en escritorio y a 375 px; elegir una skin la redibuja sin arrancar; las huellas de CLÁSICO siguen coincidiendo.
5. **Efectos de NEÓN.** Crear `lib/games/caida/afterglow.ts` con `Afterglow` (`drop`, `flash`, `update`, `reset`, `drawTrails`, `drawFlashes`) y añadir sus llamadas en `engine.ts`. Verificación: capturas en NEÓN de una estela a media vida y de un tetris a medio destello, con el arnés; las huellas de CLÁSICO siguen coincidiendo.
6. **Revisión visual de las tres skins.** Con `/frontend-design`, capturas de la vista previa y de una partida en cada skin, en escritorio y a 375 px. Si algún valor cambia, se cambia también en las tablas de esta spec. Verificación: en RETRO, las 8 piezas y el fantasma se distinguen en las dos anchuras.
7. **Cierre.** Ejecutar `npm run lint` y `npm run build`. Recorrer los criterios de aceptación en escritorio y a 375 px, en las tres skins. Comprobar que las huellas de BLOQUE BUSTER y SERPENTINA y las sumas SHA-1 no cambian. No guardar puntuaciones en Supabase.

---

## Criterios de aceptación

**Código**

- [x] `npm run build` y `npm run lint` terminan sin errores ni avisos.
- [x] Quitar `retro` de `CAIDA_SKINS` o de `PALETTES`, o una pieza de una paleta, hace fallar la comprobación de tipos (`npx tsc --noEmit`, la misma que hace `npm run build`).
- [x] `grep -nE "#[0-9a-fA-F]{3,8}\b|rgba?\(|hsla?\(" lib/games/caida` solo encuentra líneas de `skins.ts`.
- [x] Las sumas SHA-1 de `lib/games/types.ts`, `lib/games/skin-storage.ts`, `lib/games/registry.ts`, `components/player/*`, `app/globals.css` y las carpetas de BLOQUE BUSTER y SERPENTINA son las mismas que antes del cambio.
- [x] En `lib/games/caida/`, las constantes de juego (`WIDTH`, `HEIGHT`, `COLS`, `ROWS`, `BLOCK`, `BOARD_X`, `BOARD_Y`, `PIECES`, `LINE_SCORES`, `KICKS`, `SOFT_DROP_POINTS`, `HARD_DROP_POINTS`, `dropInterval`, `levelFor`, `REPEAT_DELAY`, `REPEAT_INTERVAL` y `SOFT_DROP_INTERVAL`) no cambian, y la lógica solo añade las cuatro llamadas a `afterglow` y el uso de `landingRow()` en `ghostY()`.

**Selector y guardado**

- [x] La pantalla de inicio de CASCADA muestra ASPECTO con CLÁSICO, NEÓN y RETRO, en ese orden, y CLÁSICO marcada si no hay nada guardado.
- [x] Elegir una skin con el ratón la marca (solo ella con `aria-pressed="true"`), redibuja la vista previa y no arranca la partida. Después, Espacio la arranca.
- [x] El selector no aparece en partida, en pausa ni con el modal de fin.
- [x] Elegir RETRO guarda `av_skin:caida` = `retro`. Al recargar, RETRO sigue marcada y la partida se dibuja en RETRO.
- [x] Con `av_skin:caida` = `lava`, se usa CLÁSICO.
- [x] Cambiar la skin de CASCADA no cambia `av_skin:bloque-buster` ni `av_skin:serpentina`, y cambiar la de BLOQUE BUSTER no cambia `av_skin:caida`.
- [x] Recargar con una skin guardada no deja errores de hidratación en la consola.

**CASCADA en CLÁSICO**

- [x] Las 93 huellas de partida del arnés coinciden con las de antes del cambio.
- [x] La pantalla de inicio muestra, detrás del velo, la pila con las 8 piezas, la T con su fantasma, SIGUIENTE con la tuerca y LÍNEAS a 0.

**CASCADA en NEÓN**

- [x] Fondo `#05000c`, piezas con los colores de la tabla, contorno con una línea blanca en el centro y halo de 24 en la pieza que cae y en la siguiente.
- [x] Tras una caída instantánea, cada columna de la pieza deja una estela de su color desde donde estaba hasta donde cayó, y desaparece en 0,25 s.
- [x] Al completar líneas, cada fila completada destella en blanco y se estrecha hasta desaparecer en 0,25 s.
- [x] La estela y el destello no tapan nunca la pieza que cae ni su fantasma, y no llevan `shadowBlur`.

**CASCADA en RETRO**

- [x] El tablero y la caja de SIGUIENTE solo usan los 7 tonos ámbar de la tabla, sin halo, degradados ni transparencias.
- [x] Las 8 piezas tienen marcas distintas, y el fantasma es un contorno vacío en `#3a2800`.
- [x] Los bordes de las piezas miden 4 unidades, la rejilla 2 y las paredes 4, y los bloques del tablero caen en múltiplos de 2 unidades.
- [x] En la vista previa, las 8 piezas y el fantasma se distinguen entre sí, en escritorio y a 375 px.

**Jugabilidad sin cambios**

- [x] La partida de piezas escogidas del arnés da la misma secuencia de puntuaciones en las tres skins (la de antes del cambio, terminando en 1591).
- [x] En las tres skins se juega unos segundos con la consola sin errores.
- [x] P pausa y reanuda, y JUGAR DE NUEVO empieza otra partida con la misma skin.
- [x] FIN abre el modal de fin de partida en las tres skins.

**Otros juegos**

- [x] Las huellas de la vista previa de BLOQUE BUSTER y de SERPENTINA en sus tres skins son las mismas que antes del cambio.

**Móvil**

- [x] A 375 px no hay desplazamiento horizontal, el selector cabe y la vista previa se ve alrededor del texto de la pantalla de inicio.

---

## Decisiones

- **Sí:** spec definida e implementada por el agente `skin-designer`, sin fase de preguntas al usuario; el usuario aprobó este flujo el 2026-12-17.
- **Sí:** solo CASCADA, como pidió el encargo. **No:** ASTEROIDES, que tiene su propia spec (SPEC 13) y se implementa a la vez en la misma carpeta.
- **Sí:** `skins` sigue opcional en el contrato y `GameModuleWithoutSkins` se queda. **No:** borrarlo aquí: ASTEROIDES aún no ha terminado su spec y su build se rompería, y `lib/games/types.ts` es un archivo compartido con la SPEC 13. Lo hará una pasada posterior, cuando los dos juegos tengan skins, como dicen las SPEC 11, 12 y 13.
- **Sí:** seguir el sistema de la SPEC 11 tal como está. **No:** tocar el contrato, el reproductor, el selector, el guardado o sus estilos: basta con declarar `skins`.
- **Sí:** 8 piezas en las paletas, con la tuerca. El encargo hablaba de 7, pero la SPEC 07 conservó la tuerca del original, y también se tiene que distinguir.
- **Sí:** RETRO en ámbar, como BLOQUE BUSTER y SERPENTINA, para que RETRO sea el mismo fósforo en toda la plataforma. Además, un juego de piezas que caen en fósforo verde recuerda a una consola portátil comercial concreta, y las reglas piden no imitar el aspecto de un juego comercial. **No:** verde.
- **Sí:** los tonos ámbar de BLOQUE BUSTER y el `#241900` de SERPENTINA, copiados en el `skins.ts` de CASCADA. **No:** un archivo de fósforo compartido, que cambiaría los otros dos juegos y dejaría colores fuera de `skins.ts`.
- **Sí:** en RETRO, una marca de 3×3 cuadros distinta en cada pieza, más un brillo de borde y relleno propio. Ni el brillo solo ni la forma sola bastan: la forma de la pieza se pierde al fijarla, y 8 brillos de un mismo tono no se distinguen. **No:** los patrones de 4 unidades de BLOQUE BUSTER: a 375 px sus cuadros medirían 1,6 píxeles. Los de 6 unidades miden 2,4.
- **Sí:** las parejas espejo (S y Z, J y L) cambian a la vez de marca y de brillo, porque son las que más se confunden.
- **Sí:** el bloque de RETRO ocupa 26×26, lo mismo que se ve hoy en CLÁSICO con el contorno incluido, así que los huecos entre bloques no cambian. Es solo dibujo: las celdas y las colisiones siguen siendo de 30.
- **Sí:** el fantasma de RETRO es un contorno vacío en `#3a2800`, más oscuro que cualquier pieza y sin marca. Es tan tenue como el fantasma de CLÁSICO al 20 %, así que no da ventaja ni desventaja. **No:** la pieza con transparencia, que crea tonos fuera de la paleta. **No:** un tramado, que a 375 px se vería como un relleno plano.
- **Sí:** en RETRO, solo las paredes laterales del marco. El tablero ocupa todo el alto del canvas, y un marco cerrado de 4 unidades taparía parte de la primera y la última fila. **No:** un marco de 2, que rompería los trazos gruesos de RETRO.
- **Sí:** dos modos de bloque en la paleta, `tube` y `pixel`, como `ballShape` en BLOQUE BUSTER. **No:** una sola geometría con parámetros: el contorno centrado de CLÁSICO y el borde por dentro de RETRO la volverían ilegible, y CLÁSICO tiene que quedar idéntico.
- **Sí:** la estela de la caída instantánea como efecto de luz propio de NEÓN: la pieza deja una cascada de luz, como dice el nombre del juego. **Sí:** también el destello de las líneas completadas, que celebra la jugada que da puntos. **No:** destellos en los bloques fijados o un pulso al fijar, que serían muchos y no pueden llevar `shadowBlur`.
- **Sí:** el destello va sobre los bloques fijados, pero dura 0,25 s, se apaga y se estrecha, y nunca tapa la pieza que cae ni su fantasma. **No:** retrasar la limpieza de líneas para animarla, que cambiaría el ritmo del juego.
- **Sí:** la estela es un degradado, que NEÓN sí puede tener. Su color de partida (`from`, el fondo transparente) está en la paleta, para que ningún color quede fuera de `skins.ts`.
- **Sí:** la estela y el destello solo se graban si la paleta activa los tiene, así que una partida en CLÁSICO hace exactamente lo de antes.
- **Sí:** las filas del destello se leen con `fullRows()` antes de `clearLines()`. **No:** tocar `clearLines()`.
- **Sí:** presupuesto de brillo de NEÓN: 24 en la pieza que cae y en la siguiente, por debajo del doble de CLÁSICO (14), y en nada más.
- **Sí:** contorno de 3 unidades con núcleo blanco de 1 en NEÓN. **No:** contorno de 2 con núcleo, donde casi no se vería el color de la pieza.
- **Sí:** el blanco lavanda `#e4dcff` para la tuerca en NEÓN, más saturado que el `#e6e9ff` de CLÁSICO, como hicieron los grises de BLOQUE BUSTER y SERPENTINA.
- **Sí:** vista previa con una pila fija con las 8 piezas, una T arriba y su fantasma, porque así se ve cada pieza y el fantasma con la skin elegida. Cambia la pantalla de inicio de CLÁSICO, que antes era un tablero vacío; la partida no cambia. **No:** el tablero vacío de hoy, donde elegir una skin apenas se notaría. **No:** sortear la vista previa, que cambiaría el sorteo de la partida.
- **Sí:** la T de la vista previa pegada a la pared izquierda, con su fantasma sobre la tuerca. Primero estaba en su columna de salida (la 4), pero en el paso 4 su fantasma quedaba tapado por «PULSA PARA EMPEZAR». Así, además, en RETRO el fantasma vacío y tenue queda justo encima de la tuerca, vacía y clara, y se ve que no se confunden.
- **Sí:** la tuerca en SIGUIENTE de la vista previa, porque es la pieza propia de CASCADA.
- **Sí:** en el paso 6, relleno de NEÓN al 50 % (primero 40 %) y rejilla al 12 % (primero 9 %): detrás del velo de la pantalla de inicio, NEÓN casi no se distinguía de CLÁSICO. El brillo no cambia.
- **Sí:** destello al 85 % (primero 60 %): con las líneas del CRT encima, al 60 % se veía como franjas grises y no como un destello.
- **Sí:** la tipografía de los paneles no cambia con la skin: solo cambian sus colores.
- **Sí:** comprobar CLÁSICO con huellas del canvas en un arnés determinista, y la jugabilidad con la misma partida de piezas escogidas en las tres skins. **No:** comparar capturas a ojo, que no ve un cambio de un tono.
- **Sí:** las comprobaciones negativas de tipos con `npx tsc --noEmit --incremental false`, la misma comprobación que hace `npm run build`, para no ocupar la build compartida con la SPEC 13 en cada prueba.
- **Sí:** comprobar con sumas SHA-1 que los archivos compartidos, BLOQUE BUSTER y SERPENTINA no cambian. **No:** `git diff`, porque las SPEC 11, 12 y 13 aún no están en un commit. **No:** comparar ASTEROIDES, que cambia a la vez con la SPEC 13.
- **No:** sonido, skins en el leaderboard, desbloqueo con puntos ni guardado en una cuenta. No cambian el aspecto del canvas y cada uno necesitaría su propia spec.

---

## Riesgos identificados

| Riesgo | Mitigación |
| --- | --- |
| A 375 px las marcas de RETRO se emborronan. | Cuadros de 6 unidades, y cada pieza tiene además su brillo de borde y relleno. La pieza que cae y la siguiente se distinguen también por su forma. |
| El destello tapa los bloques fijados durante la jugada siguiente. | Dura 0,25 s, se apaga y se estrecha desde el primer fotograma, y la pieza que cae y su fantasma se dibujan encima. |
| Los degradados de la estela cuestan en móvil. | Como mucho 4 por caída, sin `shadowBlur`, y desaparecen en 0,25 s. |
| El texto de la pantalla de inicio tapa la vista previa. | La T queda encima del texto, y el fantasma y la pila, debajo. A 375 px el texto ocupa más alto y solo asoman la T y las últimas filas de la pila; la partida se ve entera. |
| La vista previa cambia el sorteo de la partida. | No usa `Math.random`. Las huellas de CLÁSICO lo comprueban. |
| Las huellas cambian según cuántas veces el arnés lee el canvas (SPEC 12). | El mismo guion antes y después, con las mismas lecturas previas. |
| El texto de los paneles en RETRO tiene bordes suavizados con tonos intermedios. | Es el suavizado del navegador. La auditoría de tonos mira el tablero y la caja, no el texto. |
| La otra instancia (SPEC 13) usa a la vez el servidor, el navegador y la build. | Un candado compartido para el navegador y la build, y solo se tocan archivos de `lib/games/caida/` y esta spec. |
| Al recargar se ve un fotograma en CLÁSICO antes de la skin guardada. | `setSkin` va en el `useLayoutEffect` de la SPEC 11 y redibuja antes de pintar. |

---

## Qué **no** entra en esta spec

- Skins de ASTEROIDES, y volver obligatorio `skins`.
- Cambios en el sistema de skins de la SPEC 11 o en los documentos compartidos.
- Cambios de jugabilidad, de controles o de puntuación.
- Cambiar la skin en partida, en pausa o en el fin.
- Sonido, skins en el leaderboard, desbloqueo con puntos y guardado en una cuenta.
- Cambios en el HUD, el marco CRT, el modal o el resto de la página.
