# SPEC 12 — Skins de SERPENTINA

> **Estado:** Implementado
> **Depende de:** SPEC 09, SPEC 10, SPEC 11
> **Fecha:** 2026-12-17
> **Objetivo:** Dar a SERPENTINA sus tres skins obligatorias, CLÁSICO, NEÓN y RETRO, con el sistema de skins de la SPEC 11 y sin cambiar su jugabilidad.

---

## Por qué existe esta spec

La SPEC 11 creó el sistema de skins (contrato, selector ASPECTO y guardado por juego) y se lo dio a BLOQUE BUSTER. SERPENTINA sigue con un único aspecto. Sus colores están en `COLORS` de `lib/games/serpentina/entities.ts` y en `PALETTE` de `lib/games/serpentina/fruits.ts`. Su módulo no declara `skins`, así que la pantalla de inicio no muestra el selector. `references/game-with-themes.md` la marca con ✗ en las tres skins.

Las frutas de la SPEC 10 son el caso especial. Son matrices de píxeles con un color por carácter. Las matrices no cambian, pero sus colores pasan a las paletas. En RETRO, con un solo tono, cada fruta se tiene que seguir distinguiendo de las demás y de la serpiente.

ASTEROIDES y CASCADA quedan para otra spec y no cambian aquí.

---

## Alcance

**Dentro:**

- Paletas de CLÁSICO, NEÓN y RETRO en `lib/games/serpentina/skins.ts`. CLÁSICO tiene los valores de hoy.
- Colores de las frutas en las paletas, por parte (cuerpo, hoja, tallo, brillo, corteza, pepitas). `fruits.ts` conserva las matrices, el sorteo y qué parte es cada carácter. `PALETTE`, `colors` y `glow` desaparecen de `fruits.ts`.
- Motor y entidades que dibujan con la paleta activa. `COLORS` y las constantes de dibujo desaparecen de `entities.ts`.
- `setSkin(id)` en el motor y `skins` en el módulo, que pasa a `GameModuleWithSkins`. Así el reproductor muestra ASPECTO.
- Vista previa en la pantalla de inicio: la grilla, una serpiente de 4 celdas y las 6 frutas en fila en la parte baja, con la skin elegida, detrás del velo.
- NEÓN: colores más saturados, halos más intensos, un núcleo de tubo de neón a lo largo del cuerpo y el bocado: el color de la fruta comida recorre el cuerpo de la cabeza a la cola.
- RETRO: fósforo ámbar, sin halo, segmentos cuadrados de 16, borde de 4, ojos y puntos de 4, todo en múltiplos de 2 unidades. Las frutas se distinguen por su silueta y por el brillo de sus partes.
- Regla de pixel art con paleta en `.agents/skills/add-game/integration.md`.
- Las skins de SERPENTINA en `references/implemented-games.md` y `references/game-with-themes.md`.

**Fuera de alcance (para specs futuras):**

- Skins de ASTEROIDES y CASCADA. Van en otra spec, que también vuelve obligatorio `skins` en el contrato.
- Cambios en el sistema de la SPEC 11: `lib/games/types.ts`, `lib/games/skin-storage.ts`, `components/player/` y los estilos `.player-skins*`.
- Cualquier cambio de jugabilidad: grilla, velocidades, cola de giros, choques, sorteo de frutas, puntuación, vidas, nivel o controles.
- Cambiar la forma de las matrices de las frutas o añadir frutas.
- Cambiar la skin durante la partida, en pausa o en el modal de fin.
- Que la skin cambie el HUD, el marco CRT, los overlays, el modal de fin o el resto de la página.
- Sonido.
- Skins en el leaderboard, en `scores` o en el Salón de la Fama.
- Desbloquear skins con puntos o guardarlas en una cuenta o en Supabase.
- Skins más allá de las tres obligatorias.
- Cambiar la portada `.cover-snake` o la ficha del catálogo.
- Tests automatizados.

---

## Modelo de datos

### Módulo y motor

```ts
// lib/games/serpentina/index.ts
export const serpentina: GameModuleWithSkins<SerpentinaAction>; // skins: SERPENTINA_SKINS

// lib/games/serpentina/engine.ts
export class SerpentinaEngine implements SkinnableGameEngine<SerpentinaAction> {
  /** Cambia el aspecto sin tocar la partida; redibuja al momento si el bucle está parado. */
  setSkin(skin: string): void;
  // …lo de la SPEC 09…
}
```

- Controles, acciones y `create()` no cambian.
- `setSkin` con un id que el juego no tiene usa CLÁSICO.

### Frutas (`lib/games/serpentina/fruits.ts`)

```ts
export interface FruitSprite {
  /** 10 strings de 10 caracteres, sin cambios (SPEC 10). */
  pixels: readonly string[];
  /** Carácter → parte de la fruta. El cuerpo va primero: es la única parte con halo. */
  parts: Readonly<Record<string, string>>;
}

export const FRUIT_SPRITES; // as const satisfies Readonly<Record<FruitKind, FruitSprite>>

/** Las partes de una fruta, p. ej. "body" | "leaf" | "stem" | "shine" en la manzana. */
export type FruitPart<K extends FruitKind>;
```

| Fruta | Partes (carácter → parte) |
| --- | --- |
| Manzana | `r` → `body`, `g` → `leaf` (hoja), `s` → `stem` (tallo), `w` → `shine` (brillo) |
| Cereza | `c` → `body`, `g` → `stem` (rabitos), `w` → `shine` |
| Limón | `y` → `body`, `w` → `shine` |
| Naranja | `o` → `body`, `g` → `leaf`, `w` → `shine` |
| Sandía | `p` → `body` (pulpa), `g` → `rind` (corteza), `k` → `seed` (pepitas) |
| Uva | `u` → `body`, `g` → `stem`, `w` → `shine` |

- `pixels`, `FruitKind`, `FRUIT_KINDS` y `nextFruitKind()` no cambian.
- Las partes siguen el orden de los colores de hoy, con el cuerpo primero.
- El halo de una fruta tiene el color de su cuerpo, como hoy.

### Paletas (`lib/games/serpentina/skins.ts`)

```ts
export const SERPENTINA_SKINS = { clasico: "CLÁSICO", neon: "NEÓN", retro: "RETRO" } as const satisfies GameSkins;
export type SerpentinaSkin = keyof typeof SERPENTINA_SKINS;

/** El color de cada parte de cada fruta. Falta una fruta o una parte y no compila. */
export type FruitColors = { readonly [K in FruitKind]: Readonly<Record<FruitPart<K>, string>> };

/** Línea por los centros de las celdas, de la cola a la cabeza (tubo de neón). */
export interface BodyCore { color: string; width: number }

/**
 * Tras cada bocado, el color de la fruta recorre el cuerpo de la cabeza a la cola: el segmento
 * del frente a tamaño completo y los de detrás cada vez más pequeños, sin mezclar colores.
 */
export interface BiteWave {
  /** Segmentos por segundo. */
  speed: number;
  /** Segmentos iluminados, del frente hacia atrás. */
  length: number;
}

export interface SerpentinaPalette {
  background: string;
  gridDot: string;
  gridDotSize: number;
  border: string;
  borderWidth: number;
  body: string;
  segmentSize: number;
  segmentRadius: number;
  bodyCore: BodyCore | null;
  head: string;
  headGlowColor: string;
  headGlow: number;
  crashed: string;
  eye: string;
  eyeSize: number;
  fruits: FruitColors;
  fruitGlowMin: number;
  fruitGlowMax: number;
  biteWave: BiteWave | null;
}

export const PALETTES: Readonly<Record<SerpentinaSkin, SerpentinaPalette>>;
/** La paleta de un id de skin; CLÁSICO si el juego no la tiene. */
export function paletteFor(skin: string): SerpentinaPalette;
```

- Las tres paletas tienen las mismas claves: falta una clave, una skin, una fruta o una parte y no compila.
- Tamaños y grosores en unidades de juego. `shadowBlur` en unidades de juego, escalado por el `devicePixelRatio`, como hoy.

### Colores

General:

| Clave | CLÁSICO | NEÓN | RETRO |
| --- | --- | --- | --- |
| `background` | `#000` | `#05000c` | `#0c0800` |
| `gridDot` | `rgba(138, 143, 181, 0.15)` (`--ink-dim` al 15 %) | `rgba(157, 140, 255, 0.22)` | `#241900` |
| `gridDotSize` | `2` | `2` | `4` |
| `border` | `rgba(0, 255, 136, 0.35)` (`--green` al 35 %) | `rgba(0, 255, 106, 0.6)` | `#6e4b00` |
| `borderWidth` | `2` | `2` | `4` |

Serpiente:

| Clave | CLÁSICO | NEÓN | RETRO |
| --- | --- | --- | --- |
| `body` | `#00ff88` (`--green`, color de la ficha) | `#00ff6a` | `#ffb000` |
| `segmentSize` | `18` | `18` | `16` |
| `segmentRadius` | `4` | `4` | `0` |
| `bodyCore` | `null` | `#f2fff7`, `4` unidades | `null` |
| `head` | `#9dffd0` (`--green` aclarado) | `#eafff3` | `#ffcc66` |
| `headGlowColor` | `#9dffd0` | `#00ff6a` | `#ffcc66` |
| `headGlow` | `14` | `24` | `0` |
| `crashed` | `#ff3b5c` (rojo neón, CASCADA) | `#ff1744` | `#6e4b00` |
| `eye` | `#000` | `#05000c` | `#0c0800` |
| `eyeSize` | `3` | `3` | `4` |
| `biteWave` | `null` | `30` segmentos/s, `4` segmentos | `null` |

Frutas:

| Clave | CLÁSICO | NEÓN | RETRO |
| --- | --- | --- | --- |
| `fruits.apple.body` | `#ff3b5c` (rojo neón, CASCADA) | `#ff1744` | `#ffb000` |
| `fruits.apple.leaf` | `#00ff88` (`--green`) | `#00ff6a` | `#b87d00` |
| `fruits.apple.stem` | `#8a8fb5` (`--ink-dim`) | `#9d8cff` | `#6e4b00` |
| `fruits.apple.shine` | `#e6e9ff` (`--ink`) | `#ffffff` | `#ffcc66` |
| `fruits.cherry.body` | `#ff006e` (`--magenta`) | `#ff0080` | `#b87d00` |
| `fruits.cherry.stem` | `#00ff88` | `#00ff6a` | `#ffb000` |
| `fruits.cherry.shine` | `#e6e9ff` | `#ffffff` | `#ffcc66` |
| `fruits.lemon.body` | `#f5ff00` (`--yellow`) | `#fbff00` | `#ffcc66` |
| `fruits.lemon.shine` | `#e6e9ff` | `#ffffff` | `#b87d00` |
| `fruits.orange.body` | `#ff8200` (naranja de acento) | `#ff6a00` | `#b87d00` |
| `fruits.orange.leaf` | `#00ff88` | `#00ff6a` | `#ffcc66` |
| `fruits.orange.shine` | `#e6e9ff` | `#ffffff` | `#ffb000` |
| `fruits.watermelon.body` | `#ff3b5c` | `#ff1744` | `#ffb000` |
| `fruits.watermelon.rind` | `#00ff88` | `#00ff6a` | `#ffcc66` |
| `fruits.watermelon.seed` | `#000` | `#05000c` | `#0c0800` |
| `fruits.grape.body` | `#b14dff` (morado neón, solo de este juego) | `#a51fff` | `#b87d00` |
| `fruits.grape.stem` | `#00ff88` | `#00ff6a` | `#ffcc66` |
| `fruits.grape.shine` | `#e6e9ff` | `#ffffff` | `#ffcc66` |
| `fruitGlowMin` | `8` | `12` | `0` |
| `fruitGlowMax` | `16` | `28` | `0` |

Origen de CLÁSICO: `COLORS` de `entities.ts` (SPEC 09), `PALETTE` de `fruits.ts` (SPEC 10) y las constantes de dibujo `SEGMENT`, `SEGMENT_RADIUS`, `EYE_SIZE`, `HEAD_GLOW`, `GRID_DOT`, `BORDER_WIDTH`, `FRUIT_GLOW_MIN` y `FRUIT_GLOW_MAX`, sin cambios.

Los tonos ámbar de RETRO, de más oscuro a más claro: `#0c0800` (fondo), `#241900` (puntos de la grilla), `#6e4b00`, `#b87d00`, `#ffb000` y `#ffcc66`. Son los de BLOQUE BUSTER, salvo `#241900`, más oscuro que su `#3a2800`, para que la grilla quede por debajo de cualquier entidad.

### Qué distingue cada cosa en RETRO

| Elemento | Cómo se distingue |
| --- | --- |
| Cabeza | El tono más claro (`#ffcc66`), con dos ojos de 4×4 del color del fondo. |
| Cuerpo | Cuadrados lisos de 16×16 en `#ffb000`, con 4 unidades de hueco entre ellos. |
| Cabeza al chocar | Se apaga a `#6e4b00`. |
| Manzana | Redonda, con el cuerpo claro (`#ffb000`), un tallo oscuro y una hoja media. |
| Cereza | Dos bolas medias (`#b87d00`) con rabitos claros. |
| Limón | Óvalo plano con el cuerpo más claro (`#ffcc66`) y un brillo oscuro. |
| Naranja | Redonda como la manzana, pero con el cuerpo medio (`#b87d00`), sin tallo y con la hoja más clara. |
| Sandía | Cuña de pulpa clara con la corteza más clara y pepitas del color del fondo. |
| Uva | Racimo estrecho de cuerpo medio (`#b87d00`) con 6 brillos y el tallo en el tono más claro. |

El cuerpo de una fruta nunca baja de `#b87d00`, para que se vea sin halo sobre el fondo.

### Efectos

- **Segmentos.** Cuadrados de `segmentSize` con esquinas de `segmentRadius`, centrados en su celda de 20. Los choques siguen usando la celda.
- **Núcleo (NEÓN).** Con `bodyCore`, una línea de `width` unidades por los centros de las celdas, de la cola a la cabeza, con uniones y extremos redondos. Va sobre el cuerpo y bajo la cabeza, en un solo trazo.
- **Bocado (NEÓN).** Con `biteWave`, al comer una fruta su color de cuerpo en la paleta activa recorre la serpiente desde la cabeza a `speed` segmentos/s. Pinta `length` segmentos de color liso: el del frente a tamaño completo y los de detrás cada vez más pequeños, hasta el 40 % (`BITE_MIN_SCALE`). Va bajo el núcleo, se borra al pasar la cola y varios bocados seguidos se dibujan a la vez.
- **Cabeza.** Halo de `headGlow` en `headGlowColor`. Al chocar, la cabeza y su halo pasan a `crashed`, como hoy.
- **Ojos.** Cuadrados de `eyeSize`, en las posiciones de hoy.
- **Frutas.** Matriz de la SPEC 10 con los colores de `fruits`. El halo del cuerpo late entre `fruitGlowMin` y `fruitGlowMax` cada 0,8 s, como hoy. Con los dos a `0` no hay halo.
- **Grilla.** Un punto de `gridDotSize` centrado en cada esquina interior y un borde de `borderWidth` por dentro del perímetro.
- **Alineado (RETRO).** Con segmentos de 16, ojos, puntos y borde de 4, todo cae en múltiplos de 2 unidades, como los píxeles de las frutas. No hace falta redondear posiciones: todo está en la grilla.
- **Brillo.** `shadowBlur` solo en la cabeza y en el cuerpo de la fruta, en las tres skins. En NEÓN, como mucho el doble que en CLÁSICO: cabeza 24 (< 2 × 14) y fruta hasta 28 (< 2 × 16). Cuerpo, núcleo, bocado, grilla y detalles de las frutas nunca llevan `shadowBlur`. RETRO no lleva ninguno.

### Vista previa

- En la pantalla de inicio (`idle`), el motor dibuja la grilla, una serpiente de 4 celdas y las 6 frutas, todo con la skin activa.
- Serpiente en la fila 27, mirando a la derecha: cabeza en la columna 12 y cuerpo en las columnas 11, 10 y 9.
- Frutas en la fila 27, columnas 15, 18, 21, 24, 27 y 30, en el orden de `FRUIT_KINDS`: manzana, cereza, limón, naranja, sandía y uva.
- La fila 27 ocupa y 540–560, bajo el texto de la pantalla de inicio también a 375 px. Las columnas 9 a 30 ocupan x 180–620, centradas en el canvas.
- La vista previa es fija y no usa `Math.random`, así que el sorteo de frutas de la partida no cambia.
- `start()` empieza como hoy: serpiente de 3 celdas en el centro y una fruta al azar.

### Convenciones

- La jugabilidad de las SPEC 09 y 10 no cambia. `step()` solo añade la llamada que marca el bocado (`snake.bite(kind)`), y `update()` la que lo hace avanzar (`snake.update(dt, wave)`). Ninguna regla del juego los lee.
- El bocado es estado de dibujo dentro de la instancia (en `Snake`). Avanza con `dt` y empieza vacío en cada partida.
- `Snake` acepta sus celdas iniciales (`new Snake(cells?)`) para la vista previa. Sin argumento es la serpiente inicial de la SPEC 09.
- Los colores del juego solo están en `skins.ts`. El resto del código del juego no contiene `#rgb`, `#rrggbb`, `rgb(`, `rgba(` ni `hsl(`.
- El motor sigue sin React, sin listeners y sin estado a nivel de módulo.
- El reproductor, el selector y el guardado de la SPEC 11 no cambian: el selector aparece porque el módulo declara `skins`.

---

## Plan de implementación

Antes de escribir código, consultar en `node_modules/next/dist/docs/` lo que se use de Next, como indica AGENTS.md (esta spec no usa APIs de Next). Usar `/frontend-design` en los pasos visuales (3 y 4), como indica CLAUDE.md. Antes del paso 1:

- Capturar cada juego jugable: pantalla de inicio y unos segundos de partida.
- Tomar las huellas del canvas de SERPENTINA en CLÁSICO con un arnés determinista: `requestAnimationFrame` manual a 60 Hz, `Math.random` con semilla y una huella FNV-1a del canvas entero. Una partida con giros que termina contra el borde (25 huellas) y 8 partidas cortas con semillas distintas, cerradas con FIN (32 huellas).
- Tomar la suma SHA-1 de los archivos que no deben cambiar: `lib/games/types.ts`, `lib/games/skin-storage.ts`, `lib/games/registry.ts`, `components/player/*`, `app/globals.css` y las carpetas de BLOQUE BUSTER, ASTEROIDES y CASCADA.

1. **Partes de las frutas y paletas.** En `fruits.ts`, añadir `parts` a cada fruta y el tipo `FruitPart`. `colors` y `glow` se quedan hasta el paso 2. Crear `skins.ts` con `SERPENTINA_SKINS`, los tipos, `PALETTES` con las tablas de «Colores» y `paletteFor()`. Verificación: `npm run lint` y `npm run build` pasan. Quitar temporalmente `retro` de `PALETTES`, o una parte de una fruta, hace fallar `npm run build`.
2. **Motor con paleta.** En `entities.ts`, `drawGrid`, `Snake.draw` y `Fruit.draw` reciben la paleta y usan sus colores, tamaños y halos. Quitar `COLORS` y las constantes de dibujo, y dar a `Snake` sus celdas opcionales. En `fruits.ts`, quitar `PALETTE`, `colors` y `glow`. En `engine.ts`, guardar la paleta activa, añadir `setSkin()` y la vista previa en `idle`. En `index.ts`, declarar `skins` con `GameModuleWithSkins`. Verificación:
   - `npm run build` pasa.
   - `grep -nE "#[0-9a-fA-F]{3,8}\b|rgba?\(|hsla?\(" lib/games/serpentina` solo encuentra `skins.ts`.
   - Las huellas de CLÁSICO coinciden con las de antes en todos los fotogramas de partida.
   - La pantalla de inicio muestra ASPECTO, y elegir NEÓN o RETRO cambia la vista previa sin arrancar.
3. **Efectos de NEÓN.** En `Snake`, el núcleo y el bocado (`bite()`, `update()` y su dibujo). En `engine.ts`, `snake.bite(kind)` al comer en `step()` y `snake.update(dt, palette.biteWave)` en `update()`. Ajustarlos con `/frontend-design` mirando capturas. Verificación: capturas en NEÓN de la vista previa y de un bocado a medio recorrido, y las huellas de CLÁSICO siguen coincidiendo.
4. **Revisión visual de las tres skins.** Con `/frontend-design`, capturas de la vista previa y de una partida en cada skin, en escritorio y a 375 px. Si algún valor cambia, se cambia también en las tablas de esta spec. Verificación: en RETRO, las 6 frutas, la cabeza y el cuerpo se distinguen en las dos anchuras.
5. **Documentación.** Añadir la regla de pixel art con paleta a la sección «Skins (obligatorio)» de `integration.md`. Poner las skins de SERPENTINA en `references/implemented-games.md`. Verificación: los dos archivos citan `lib/games/serpentina/skins.ts`.
6. **Cierre.** Ejecutar `npm run lint` y `npm run build`. Recorrer los criterios de aceptación en escritorio y a 375 px, en las tres skins. Comprobar que BLOQUE BUSTER, ASTEROIDES y CASCADA se ven igual que en las capturas de antes y que las sumas SHA-1 no cambian. Marcar SERPENTINA en `references/game-with-themes.md`. No guardar puntuaciones en Supabase.

---

## Criterios de aceptación

**Código**

- [x] `npm run build` y `npm run lint` terminan sin errores ni avisos.
- [x] Quitar `retro` de `SERPENTINA_SKINS` o de `PALETTES`, o una parte de una fruta de una paleta, hace fallar `npm run build`.
- [x] `grep -nE "#[0-9a-fA-F]{3,8}\b|rgba?\(|hsla?\(" lib/games/serpentina` solo encuentra líneas de `skins.ts`.
- [x] Las sumas SHA-1 de `lib/games/types.ts`, `lib/games/skin-storage.ts`, `lib/games/registry.ts`, `components/player/*`, `app/globals.css` y las carpetas de BLOQUE BUSTER, ASTEROIDES y CASCADA son las mismas que antes del cambio.
- [x] En `lib/games/serpentina/`, las constantes de juego (`WIDTH`, `HEIGHT`, `CELL`, `COLS`, `ROWS`, `START_LENGTH`, `START_SPEED`, `SPEED_STEP`, `MAX_SPEED`, `POINTS_PER_FRUIT`, `GROWTH` y `TURN_QUEUE`) y las 60 filas de las matrices de las frutas no cambian, y `step()` solo añade `snake.bite()`.

**Selector y guardado**

- [x] La pantalla de inicio de SERPENTINA muestra ASPECTO con CLÁSICO, NEÓN y RETRO, en ese orden, y CLÁSICO marcada si no hay nada guardado.
- [x] Elegir una skin con el ratón la marca (solo ella con `aria-pressed="true"`), redibuja la vista previa y no arranca la partida. Después, Espacio la arranca.
- [x] El selector no aparece en partida, en pausa ni con el modal de fin.
- [x] Elegir RETRO guarda `av_skin:serpentina` = `retro`. Al recargar, RETRO sigue marcada y la partida se dibuja en RETRO.
- [x] Con `av_skin:serpentina` = `lava`, se usa CLÁSICO.
- [x] Cambiar la skin de SERPENTINA no cambia `av_skin:bloque-buster`, y cambiar la de BLOQUE BUSTER no cambia `av_skin:serpentina`.
- [x] Recargar con una skin guardada no deja errores de hidratación en la consola.

**SERPENTINA en CLÁSICO**

- [x] Las 57 huellas de partida del arnés coinciden con las de antes del cambio.
- [x] La pantalla de inicio muestra, detrás del velo, la grilla, la serpiente de 4 celdas y las 6 frutas en fila en la parte baja.

**SERPENTINA en NEÓN**

- [x] Fondo `#05000c`, serpiente `#00ff6a` con un núcleo claro de la cola a la cabeza, cabeza casi blanca con halo verde, y frutas con los colores de la tabla.
- [x] Al comer una fruta, su color recorre el cuerpo de la cabeza a la cola y desaparece al pasar la cola.
- [x] El halo de la cabeza es de 24 y el de la fruta late entre 12 y 28.

**SERPENTINA en RETRO**

- [x] Fondo, grilla, borde, serpiente y frutas solo usan los 6 tonos ámbar de la tabla, sin halo ni degradados.
- [x] Los segmentos son cuadrados de 16×16, el borde mide 4, los ojos y los puntos son de 4×4, y todo cae en múltiplos de 2 unidades.
- [x] En la vista previa, las 6 frutas se distinguen entre sí y de la serpiente, en escritorio y a 375 px.
- [x] La cabeza se distingue del cuerpo, y al chocar se apaga a `#6e4b00`.

**Jugabilidad sin cambios**

- [x] En las tres skins se juega unos segundos con la consola sin errores, y comer una fruta suma 10 puntos.
- [x] P pausa y reanuda, y JUGAR DE NUEVO empieza otra partida con la misma skin.
- [x] FIN abre el modal de fin de partida en las tres skins.

**Otros juegos**

- [x] BLOQUE BUSTER sigue mostrando ASPECTO con sus tres skins y, en CLÁSICO, se ve igual que en las capturas de antes.
- [x] ASTEROIDES y CASCADA no muestran el selector, y su pantalla de inicio y su partida se ven igual que en las capturas de antes, sin errores en consola.

**Móvil**

- [x] A 375 px no hay desplazamiento horizontal, el selector cabe y la vista previa se ve bajo el texto de la pantalla de inicio.

---

## Decisiones

- **Sí:** spec definida e implementada por el agente `skin-designer`, sin fase de preguntas al usuario; el usuario aprobó este flujo el 2026-12-17.
- **Sí:** solo SERPENTINA, como pidió el usuario. **No:** ASTEROIDES y CASCADA aquí. Van en otra spec.
- **Sí:** `skins` sigue opcional en el contrato y `GameModuleWithoutSkins` se queda, porque ASTEROIDES y CASCADA aún no tienen skins. Como dice la SPEC 11, la spec que dé skins al último juego lo borra y vuelve obligatorios `skins` y `setSkin`.
- **Sí:** seguir el sistema de la SPEC 11 tal como está. **No:** tocar el contrato, el reproductor, el selector, el guardado o sus estilos: basta con declarar `skins`.
- **Sí:** RETRO en ámbar. CLÁSICO ya es verde (serpiente, borde y color de la ficha), así que un fósforo verde se parecería demasiado a CLÁSICO. Además, RETRO usa así el mismo fósforo en BLOQUE BUSTER y en SERPENTINA. **No:** verde.
- **Sí:** los tonos ámbar de BLOQUE BUSTER copiados en el `skins.ts` de SERPENTINA, más `#241900` para la grilla. **No:** un archivo de fósforo compartido, que dejaría colores fuera de `skins.ts` y cambiaría BLOQUE BUSTER.
- **Sí:** las matrices se quedan en `fruits.ts`, con un carácter por parte, y los colores pasan a las paletas por parte. **No:** una matriz por skin, que triplicaría el arte y podría cambiar la forma. **No:** colores por carácter en la paleta, que no dicen qué es cada píxel.
- **Sí:** `FruitColors` tipado por fruta, con sus propias partes. **No:** las mismas partes para las 6 frutas, que obligaría a dar color a partes que una fruta no tiene, como la hoja del limón.
- **Sí:** el morado de la uva (`#b14dff`) pasa de `fruits.ts` a la paleta CLÁSICO. Sustituye ese punto de la SPEC 10, porque ahora ningún color vive fuera de `skins.ts`.
- **Sí:** en RETRO, las frutas se distinguen por su silueta (SPEC 10) y por el brillo de su cuerpo y sus detalles. **No:** patrones dentro de las frutas, que con píxeles de 2 unidades se emborronan a 375 px. **No:** cambiar las matrices.
- **Sí:** manzana clara y naranja media en RETRO, porque son las dos frutas redondas. La manzana además tiene tallo, y la naranja, la hoja más clara.
- **Sí:** el cuerpo de una fruta en RETRO nunca baja de `#b87d00`, para que se encuentre igual de rápido sin halo. **No:** frutas en `#6e4b00`, con poco contraste sobre el fondo.
- **Sí:** en RETRO, la cabeza que choca se apaga (`#6e4b00`). **No:** un patrón para el choque: el último fotograma solo marca dónde terminó la partida.
- **Sí:** segmentos cuadrados de 16 en RETRO, con 4 unidades de hueco. Son tamaños de dibujo y los choques siguen usando la celda de 20. **No:** redondear posiciones, que no hace falta porque todo está en la grilla.
- **Sí:** los tamaños de dibujo (segmento, esquina, ojos, puntos y borde) en la paleta, porque RETRO los cambia. Las constantes de juego siguen en `entities.ts`.
- **Sí:** el bocado del color de la fruta como efecto de luz de NEÓN: se ve cómo la serpiente se la traga. Sin `shadowBlur`, porque el cuerpo puede tener cientos de segmentos. **No:** una estela en la celda que deja la cola, que haría parecer ocupada una celda libre. **No:** destellos con `shadowBlur` en el cuerpo.
- **Sí:** el bocado en color liso, encogiendo hacia atrás. **No:** fundirlo con transparencia sobre el verde, como se probó primero en el paso 3: salían tonos turbios (oliva, verde azulado) que no eran el color de ninguna fruta.
- **Sí:** el núcleo de tubo de NEÓN por los centros de las celdas, en un solo trazo, para que la serpiente parezca un tubo de luz continuo. Opaco (`#f2fff7`): con transparencia apenas se veía sobre el verde.
- **Sí:** el bocado avanza con `dt` a 30 segmentos/s, no por fotogramas, para que mida lo mismo a 60 y a 120 Hz. A esa velocidad siempre va más rápido que la serpiente (20 pasos/s como mucho).
- **Sí:** vista previa con una serpiente de 4 celdas y las 6 frutas en la fila 27, bajo el texto de inicio. Primero fue la fila 26, pero a 375 px quedaba pegada a «PULSA PARA EMPEZAR» (paso 4). Así se ve la skin al elegirla y, en RETRO, qué aspecto tiene cada fruta. Cambia la pantalla de inicio de CLÁSICO, que antes era negra; la partida no cambia. **No:** el estado inicial real, con la serpiente en el centro bajo el texto y una fruta sorteada antes de tiempo. **No:** la pantalla negra, donde elegir una skin no se notaría.
- **Sí:** la vista previa no usa `Math.random`, para que el sorteo de la partida sea el mismo que antes.
- **Sí:** comprobar CLÁSICO con huellas del canvas en un arnés determinista. **No:** comparar capturas a ojo, que no ve un cambio de un tono.
- **Sí:** presupuesto de brillo de NEÓN: cabeza 24 y fruta hasta 28, por debajo del doble de CLÁSICO (14 y 16), y solo en la cabeza y en la fruta.
- **Sí:** comprobar con sumas SHA-1 que el sistema de la SPEC 11 y los otros juegos no cambian. **No:** `git diff`, porque la SPEC 11 aún no está en un commit.
- **No:** sonido, skins en el leaderboard, desbloqueo con puntos ni guardado en una cuenta. No cambian el aspecto del canvas y cada uno necesitaría su propia spec.

---

## Riesgos identificados

| Riesgo | Mitigación |
| --- | --- |
| La vista previa pinta 6 frutas con `shadowBlur`. | Es un único fotograma fijo en la pantalla de inicio. En partida solo hay una fruta. |
| El bocado se alarga con una serpiente de cientos de segmentos. | Ilumina como mucho 4 segmentos por bocado, sin `shadowBlur`, y se borra al pasar la cola. |
| La manzana y la naranja se confunden en RETRO. | Cuerpos de brillo distinto (`#ffb000` y `#b87d00`), tallo solo en la manzana y hoja más clara en la naranja. |
| Los puntos de 4×4 de RETRO compiten con las entidades. | Van en `#241900`, más oscuro que cualquier entidad. |
| A 375 px el texto de inicio tapa la vista previa. | La fila 27 queda bajo el texto. El cierre lo comprueba a 375 px. |
| La vista previa cambia el sorteo de frutas de la partida. | No usa `Math.random`. Las huellas de CLÁSICO lo comprueban. |
| Al recargar se ve un fotograma en CLÁSICO antes de la skin guardada. | `setSkin` va en el `useLayoutEffect` de la SPEC 11 y redibuja antes de pintar. |
| El bocado o el núcleo cambian el juego. | Son estado de dibujo. Ninguna regla los lee y el bocado empieza vacío en cada partida. |
| Las huellas cambian según cuántas veces el arnés lee el canvas, sin que cambie el juego. En el cierre, con el mismo código y la misma partida, el fotograma 10 de la partida larga salió distinto al quitar la lectura de la pantalla de inicio. Encadenar las 8 partidas cortas tras la larga también cambia las huellas, porque el reloj del arnés llega con otra base y `t += 1000/60` redondea distinto. | Repetir la toma de antes tal cual: una lectura de la pantalla de inicio antes de la partida larga, y las 8 cortas en una página nueva con el reloj en 1000. Así coinciden las 57. |

---

## Qué **no** entra en esta spec

- Skins de ASTEROIDES y CASCADA, y volver obligatorio `skins`.
- Cambios en el sistema de skins de la SPEC 11.
- Cambios de jugabilidad, de controles, de puntuación o de las matrices de las frutas.
- Cambiar la skin en partida, en pausa o en el fin.
- Sonido, skins en el leaderboard, desbloqueo con puntos y guardado en una cuenta.
- Cambios en el HUD, el marco CRT, el modal o el resto de la página.
