# SPEC 11 — Skins de los juegos, con BLOQUE BUSTER como referencia

> **Estado:** Aprobado
> **Depende de:** SPEC 05, SPEC 08
> **Fecha:** 2026-12-17
> **Objetivo:** Crear el sistema de skins del reproductor (contrato, selector y guardado) y dar a BLOQUE BUSTER sus tres skins obligatorias, CLÁSICO, NEÓN y RETRO, sin cambiar su jugabilidad.

---

## Por qué existe esta spec

Hoy cada juego tiene un único aspecto, fijado en la constante `COLORS` de su `entities.ts`. La plataforma quiere que todo juego jugable tenga al menos tres skins: CLÁSICO (el aspecto de hoy), NEÓN (el de hoy subido de tono) y RETRO (fósforo de un monitor CRT antiguo). El jugador la elige en la pantalla de inicio y el navegador la recuerda por juego.

No existe nada de skins: ni en el contrato (`lib/games/types.ts`), ni en el reproductor (`components/player/`), ni en los juegos. Esta spec crea el sistema y lo estrena con BLOQUE BUSTER, como pidió el usuario. ASTEROIDES, CASCADA y SERPENTINA quedan para una spec posterior y no cambian aquí.

Todas las skins compiten en el mismo leaderboard. Por eso una skin solo cambia cómo se dibuja el canvas, nunca la jugabilidad.

---

## Alcance

**Dentro:**

*Sistema de skins:*

- Contrato en `lib/games/types.ts`: ids de las tres skins obligatorias, `skins` en el módulo y `setSkin(id)` en el motor. Un juego que declara skins y no tiene las tres no compila.
- Guardado por juego en `localStorage`, con la clave `av_skin:<gameId>`, en `lib/games/skin-storage.ts`, y el hook `useGameSkin` en `components/player/use-game-skin.ts`.
- Selector ASPECTO en la pantalla de inicio del reproductor (`components/player/skin-picker.tsx` y `components/player/game-player.tsx`), solo para juegos que declaran skins.
- Regla para juegos nuevos en `.agents/skills/add-game/integration.md` y `.agents/skills/add-game/game-spec-template.md`.

*BLOQUE BUSTER:*

- Paletas de CLÁSICO, NEÓN y RETRO en `lib/games/bloque-buster/skins.ts`. CLÁSICO tiene los valores de hoy.
- Motor y entidades que dibujan con la paleta activa. `COLORS` desaparece de `entities.ts`.
- Vista previa en la pantalla de inicio: el nivel 01, la pala y la pelota, dibujados con la skin elegida detrás del velo.
- NEÓN: colores más saturados, bloques con núcleo de tubo, pala con núcleo claro y destello al golpear, y pelota blanca con halo y estela magenta.
- RETRO: fósforo ámbar en 5 niveles de brillo, sin halo, trazos de 4 unidades, bloques con patrones, pelota cuadrada y dibujo alineado a 2 unidades.

**Fuera de alcance (para specs futuras):**

- Skins de ASTEROIDES, CASCADA y SERPENTINA. Van en una spec posterior, que también vuelve obligatorio `skins` en el contrato.
- Cualquier cambio de jugabilidad: tamaños de colisión, velocidades, tiempos, aleatoriedad, puntuación, vidas, niveles o controles.
- Cambiar la skin durante la partida, en pausa o en el modal de fin.
- Que la skin cambie el HUD, el marco CRT, los overlays, el modal de fin o el resto de la página.
- Sonido.
- Skins en el leaderboard, en `scores` o en el Salón de la Fama.
- Desbloquear skins con puntos o guardarlas en una cuenta o en Supabase.
- Skins más allá de las tres obligatorias.
- Cambiar la portada `.cover-bricks` o la ficha del catálogo.
- Tests automatizados.

---

## Modelo de datos

### Contrato (`lib/games/types.ts`)

```ts
/** Skins every game must have. "clasico" is the default: today's look of the game. */
export type RequiredSkinId = "clasico" | "neon" | "retro";
export const DEFAULT_SKIN: RequiredSkinId = "clasico";

/** Skin id → name on screen, in the selector's order. The three required ones are mandatory. */
export type GameSkins = Readonly<Record<RequiredSkinId, string>> & Readonly<Record<string, string>>;

export interface GameEngine<Action extends string = string> {
  // …lo de las SPEC 05 y 08…
  /** Optional while some games have no skins. Switches the look without recreating the engine. */
  setSkin?(skin: string): void;
}

export interface SkinnableGameEngine<Action extends string = string> extends GameEngine<Action> {
  setSkin(skin: string): void;
}

/** A game without skins yet. Removed once every game has them. */
export interface GameModuleWithoutSkins<Action> { controls; pointer?; skins?: undefined; create(…): GameEngine<Action> }
/** A game with skins: the three required ones and an engine that can switch them. */
export interface GameModuleWithSkins<Action> { controls; pointer?; skins: GameSkins; create(…): SkinnableGameEngine<Action> }

export type GameModule<Action extends string = string> = GameModuleWithoutSkins<Action> | GameModuleWithSkins<Action>;
```

- Un módulo con `skins` al que le falte una de las tres claves no compila. Tampoco compila si su motor no tiene `setSkin`.
- Un módulo sin `skins` (ASTEROIDES, CASCADA y SERPENTINA) compila sin cambios.
- `setSkin` recibe cualquier id. Si el juego no lo tiene, el motor usa CLÁSICO.
- Si el motor está parado (pantalla de inicio), `setSkin` redibuja el canvas al momento.

### Guardado

| Clave | Valor | Ejemplo |
| --- | --- | --- |
| `av_skin:<gameId>` | Id de la skin, texto plano | `av_skin:bloque-buster` = `neon` |

- `lib/games/skin-storage.ts` exporta `readSkin(gameId, skins)`, `writeSkin(gameId, skin)` y `subscribeSkins(listener)`, como `lib/session.ts`.
- `readSkin` devuelve CLÁSICO si la clave falta, si su valor no es una skin del juego o si `localStorage` no está disponible.
- Si `localStorage` falla al escribir, la elección se guarda en memoria hasta salir de la página.
- `subscribeSkins` avisa al escribir y con el evento `storage` de las claves `av_skin:`.
- `useGameSkin(gameId, skins)` usa `useSyncExternalStore` con una instantánea de servidor fija en CLÁSICO, como `components/session-provider.tsx`. Devuelve `[skin, chooseSkin]`. Sin `skins`, siempre CLÁSICO.

### Selector

- Solo aparece si el módulo declara `skins` y la fase es `ready`, entre la lista de controles y «PULSA PARA EMPEZAR».
- Es un grupo (`role="group"`) etiquetado por el texto visible ASPECTO, con un botón por skin en el orden de `skins`. La activa lleva `aria-pressed="true"` y se ve en vídeo inverso (fondo cyan, texto oscuro), como el menú en pantalla de un monitor.
- El grupo corta la propagación del clic, así que elegir una skin no arranca la partida.
- Tras elegir con ratón o dedo, el foco vuelve al CRT y Espacio arranca la partida. Con teclado (Enter o Espacio sobre el botón), el foco se queda en el botón.
- El reproductor llama a `engine.setSkin(skin)` en un `useLayoutEffect` declarado después del que crea el motor, y solo en `ready`. JUGAR DE NUEVO conserva la skin de la partida anterior.

### Paletas de BLOQUE BUSTER (`lib/games/bloque-buster/skins.ts`)

```ts
export const BLOQUE_BUSTER_SKINS = { clasico: "CLÁSICO", neon: "NEÓN", retro: "RETRO" } as const satisfies GameSkins;
export type BloqueBusterSkin = keyof typeof BLOQUE_BUSTER_SKINS;

export type BrickPattern = "solid" | "hstripes" | "vstripes" | "dots";
export interface BrickStyle { stroke: string; fill: string; pattern: BrickPattern }
export interface BallTrail { color: string; alpha: number; time: number }

export interface BloqueBusterPalette {
  background: string;
  bricks: Readonly<Record<BlockColor, BrickStyle>>;
  brickFillAlpha: number;
  brickBorder: number;
  brickCore: string | null;
  paddle: string;
  paddleGlow: number;
  paddleHitGlow: number;
  paddleCore: string | null;
  ball: string;
  ballGlowColor: string;
  ballGlow: number;
  ballShape: "circle" | "square";
  ballTrail: BallTrail | null;
  pixelSnap: number;
}

export const PALETTES: Readonly<Record<BloqueBusterSkin, BloqueBusterPalette>>;
/** The palette of a skin id; CLÁSICO if the game does not have it. */
export function paletteFor(skin: string): BloqueBusterPalette;
```

- Las tres paletas tienen las mismas claves: falta una clave o una skin y no compila.
- `lib/games/bloque-buster/index.ts` declara `skins: BLOQUE_BUSTER_SKINS`.

### Colores

General:

| Clave | CLÁSICO | NEÓN | RETRO |
| --- | --- | --- | --- |
| `background` | `#000` | `#05000c` | `#0c0800` |
| `pixelSnap` | `0` (posición exacta) | `0` | `2` unidades |

Bloques. Cada celda dice borde (`stroke`), relleno (`fill`) y patrón (`pattern`):

| `bricks.<color>` | CLÁSICO | NEÓN | RETRO |
| --- | --- | --- | --- |
| `red` | `#ff3b5c`, `#ff3b5c`, liso | `#ff1744`, `#ff1744`, liso | `#ffb000`, `#6e4b00`, liso |
| `yellow` | `#f5ff00`, `#f5ff00`, liso | `#fbff00`, `#fbff00`, liso | `#ffcc66`, `#3a2800`, liso |
| `cyan` | `#00f5ff`, `#00f5ff`, liso | `#00fbff`, `#00fbff`, liso | `#ffb000`, `#b87d00`, rayas horizontales |
| `magenta` | `#ff006e`, `#ff006e`, liso | `#ff0080`, `#ff0080`, liso | `#b87d00`, `#6e4b00`, puntos |
| `hotpink` | `#ff8200`, `#ff8200`, liso | `#ff6a00`, `#ff6a00`, liso | `#ffcc66`, `#ffb000`, puntos |
| `green` | `#00ff88`, `#00ff88`, liso | `#00ff6a`, `#00ff6a`, liso | `#ffb000`, `#b87d00`, rayas verticales |
| `gray` | `#8a8fb5`, `#8a8fb5`, liso | `#9d8cff`, `#9d8cff`, liso | `#6e4b00`, `#3a2800`, liso |

| Clave | CLÁSICO | NEÓN | RETRO |
| --- | --- | --- | --- |
| `brickFillAlpha` | `0.25` | `0.38` | `1` |
| `brickBorder` | `2` | `3` | `4` |
| `brickCore` | `null` | `rgba(255,255,255,0.7)` | `null` |

Pala y pelota:

| Clave | CLÁSICO | NEÓN | RETRO |
| --- | --- | --- | --- |
| `paddle` | `#00f5ff` | `#00fbff` | `#ffcc66` |
| `paddleGlow` | `18` | `26` | `0` |
| `paddleHitGlow` | `0` | `10` | `0` |
| `paddleCore` | `null` | `#e8ffff` | `null` |
| `ball` | `#e6e9ff` | `#ffffff` | `#ffcc66` |
| `ballGlowColor` | `#e6e9ff` | `#ff2bd6` | `#ffcc66` |
| `ballGlow` | `14` | `22` | `0` |
| `ballShape` | `circle` | `circle` | `square` |
| `ballTrail` | `null` | `#ff2bd6`, opacidad `0.45`, `0.1` s | `null` |

Origen de CLÁSICO: los valores de `COLORS` y de las constantes de brillo de `entities.ts` (SPEC 08), sin cambios. Los niveles de ámbar de RETRO, de más oscuro a más claro: `#0c0800` (fondo), `#3a2800`, `#6e4b00`, `#b87d00`, `#ffb000` y `#ffcc66`.

### Efectos

- **Bloques.** Se dibujan 2 unidades más pequeños que su celda (1 por lado), como hoy, en las tres skins. Relleno a `brickFillAlpha` y borde de `brickBorder` por dentro. Con `brickCore`, una línea de 1 unidad en el centro del borde (tubo de neón).
- **Patrones (RETRO).** Dentro del borde, en cuadros de 4 unidades centrados en el hueco: `hstripes` (rayas horizontales), `vstripes` (rayas verticales), `dots` (ajedrez de cuadros) o `solid` (relleno entero).
- **Pala.** Halo de `paddleGlow`. Al rebotar la pelota en la pala, el halo sube `paddleHitGlow` y vuelve al valor base en 0,18 s (`PADDLE_HIT_TIME`). Con `paddleCore`, una franja de 2 unidades en su centro, sin halo.
- **Pelota.** Círculo de radio 8 o cuadrado de 16×16, los dos dentro de su caja de colisión. Con `ballTrail`, una estela con las posiciones de los últimos `time` segundos: círculos del color de la estela que encogen y se apagan, sin `shadowBlur`. La estela se borra en cada saque.
- **Explosiones.** Igual en las tres skins (4 pasos, crece hasta un 30 % y su opacidad baja de 1 a 0,25), con el estilo de su bloque en la skin activa.
- **Alineado (RETRO).** Con `pixelSnap`, la pala, la pelota, la estela y las explosiones se dibujan en múltiplos de 2 unidades. La física no se redondea.
- **Brillo.** `shadowBlur` solo en la pala y la pelota. En NEÓN, como mucho el doble que en CLÁSICO: pala 26 + 10 = 36 (2 × 18) y pelota 22 (< 2 × 14). Bloques, estela y explosiones nunca llevan `shadowBlur`.

### Convenciones

- La física, las colisiones, las constantes, los niveles y la puntuación de la SPEC 08 no cambian. `step()` solo añade la llamada que marca el golpe en la pala (`paddle.hit()`), que no lee la física.
- La estela y el destello de la pala son estado de dibujo dentro de la instancia. Ninguna regla del juego los lee.
- En la pantalla de inicio (`idle`), el motor dibuja el nivel 01, la pala centrada y la pelota en su sitio de saque, con la skin activa. `start()` lo reinicia todo, como hoy.
- Los colores del juego solo están en `skins.ts`. El resto del código del juego no contiene `#rgb`, `#rrggbb`, `rgb(`, `rgba(` ni `hsl(`.
- El motor sigue sin React, sin listeners y sin estado a nivel de módulo.

---

## Plan de implementación

Antes de escribir código, consultar en `node_modules/next/dist/docs/` lo que se use de Next, como indica AGENTS.md (esta spec no usa APIs nuevas de Next; `useSyncExternalStore` es de React). Usar `/frontend-design` en los pasos visuales (5 y 6), como indica CLAUDE.md. Antes del paso 1, capturar cada juego jugable (pantalla de inicio y unos segundos de partida) y tomar muestras de píxeles del canvas de BLOQUE BUSTER para comparar CLÁSICO al final.

1. **Contrato.** Añadir en `lib/games/types.ts` `RequiredSkinId`, `DEFAULT_SKIN`, `GameSkins`, `GameEngine.setSkin?`, `SkinnableGameEngine`, `GameModuleWithoutSkins`, `GameModuleWithSkins` y el nuevo `GameModule`. Verificación: `npm run build` pasa sin tocar ningún juego.
2. **Guardado.** Crear `lib/games/skin-storage.ts` (`readSkin`, `writeSkin`, `subscribeSkins`) y `components/player/use-game-skin.ts` (`useGameSkin`). Todavía no se usan. Verificación: `npm run lint` pasa.
3. **Paletas.** Crear `lib/games/bloque-buster/skins.ts` con `BLOQUE_BUSTER_SKINS`, los tipos, `PALETTES` con las tablas de «Colores» y `paletteFor()`. Verificación: `npm run lint` pasa, y quitar temporalmente `retro` de `PALETTES` hace fallar `npm run build`.
4. **Motor con paleta.** Cambiar `entities.ts` para que `draw(ctx, palette)` use fondo, colores, relleno, borde y halos de la paleta, y quitar `COLORS` y las constantes de brillo. En `engine.ts`, guardar la paleta activa, añadir `setSkin()` (redibuja si el bucle está parado) y la vista previa en `idle`. Declarar `skins` en `index.ts`. Verificación: `npm run build` pasa, `grep -nE "#[0-9a-fA-F]{3,8}\b|rgba?\(|hsla?\(" lib/games/bloque-buster` solo encuentra `skins.ts`, y las muestras de píxeles de una partida en CLÁSICO coinciden con las de antes.
5. **Selector.** Crear `components/player/skin-picker.tsx` y usarlo en la pantalla de inicio de `game-player.tsx` con `useGameSkin`. Añadir el `useLayoutEffect` que llama a `setSkin` en `ready`. Añadir los estilos `.player-skins*` en `app/globals.css`, junto a las reglas del reproductor, con `/frontend-design`. Verificación: elegir NEÓN o RETRO cambia la vista previa sin arrancar, la elección sobrevive a la recarga y ASTEROIDES no muestra el selector.
6. **Efectos de NEÓN y RETRO.** Implementar en `entities.ts` el núcleo de los bloques, los patrones, la pala con núcleo y destello, la pelota cuadrada, la estela y el alineado a `pixelSnap`, y en `engine.ts` las llamadas a `paddle.hit()`, `paddle.update(dt)` y `ball.trace(dt, …)`. Ajustarlos con `/frontend-design` mirando capturas en escritorio y a 375 px. Verificación: una captura por skin en partida, con los efectos de la sección «Efectos».
7. **Regla para juegos nuevos.** Añadir la sección «Skins (obligatorio)» a `integration.md` (contrato, `skins.ts`, las tres skins, presupuesto de brillo y RETRO) y el bloque de skins a `game-spec-template.md` (alcance, tabla de colores por skin, paso del plan y criterios fijos). Verificación: los dos archivos piden las tres skins desde la primera spec de un juego.
8. **Cierre.** Ejecutar `npm run lint` y `npm run build`. Recorrer los criterios de aceptación en escritorio y a 375 px con emulación táctil, en las tres skins. Comprobar que ASTEROIDES, CASCADA y SERPENTINA se ven igual que en las capturas de antes. No guardar puntuaciones en Supabase.

---

## Criterios de aceptación

**Código**

- [x] `npm run build` y `npm run lint` terminan sin errores ni avisos.
- [x] Quitar `retro` de `BLOQUE_BUSTER_SKINS` o de `PALETTES` hace fallar `npm run build`.
- [x] `grep -nE "#[0-9a-fA-F]{3,8}\b|rgba?\(|hsla?\(" lib/games/bloque-buster` solo encuentra líneas de `skins.ts`.
- [x] `git diff --stat lib/games/asteroides lib/games/caida lib/games/serpentina` no muestra cambios.
- [x] En `lib/games/bloque-buster/`, ninguna constante de tamaño, velocidad, tiempo de juego, puntos, vidas o niveles cambia, y `step()` solo añade `paddle.hit()`.

**Selector**

- [x] La pantalla de inicio de BLOQUE BUSTER muestra ASPECTO con CLÁSICO, NEÓN y RETRO, en ese orden, y CLÁSICO marcada si no hay nada guardado.
- [x] Elegir una skin con el ratón la marca (solo ella con `aria-pressed="true"`), redibuja la vista previa y no arranca la partida.
- [x] Tras elegir una skin con el ratón, Espacio arranca la partida.
- [x] Con el teclado, Tab llega a las tres skins, y Enter o Espacio sobre una la elige sin arrancar la partida.
- [ ] Con emulación táctil, tocar una skin la elige sin arrancar, y tocar el CRT fuera del selector arranca.
  - **Sin verificar con emulación táctil real**: el MCP de Playwright no emula dispositivos (`hasTouch`, `pointer: coarse`) y el proyecto no tiene Playwright instalado. Se comprobó con toques sintéticos (`pointerdown` y `pointerup` con `pointerType: "touch"` y luego `click`) a 375 px, con las reglas de `@media (pointer: coarse)` inyectadas en la página de prueba. Tocar NEÓN la elige sin arrancar (PAUSA sigue desactivado y el overlay sigue). Tocar el CRT fuera del selector arranca. El selector cabe con los botones táctiles visibles. Falta probarlo en un móvil o con emulación de dispositivo.
- [x] El selector no aparece en partida, en pausa ni con el modal de fin.
- [x] A 375 px el selector cabe en la pantalla de inicio sin desplazamiento horizontal, y cada botón mide al menos 32 px de alto.

**Guardado**

- [x] Elegir NEÓN guarda `av_skin:bloque-buster` = `neon`. Al recargar, NEÓN sigue marcada y la partida se dibuja en NEÓN.
- [x] Sin la clave, o con `av_skin:bloque-buster` = `lava`, se usa CLÁSICO.
- [x] Cambiar la skin de BLOQUE BUSTER no cambia `av_skin:caida`, y cambiar `av_skin:caida` no cambia la de BLOQUE BUSTER.
- [x] Recargar con una skin guardada no deja errores de hidratación en la consola.

**BLOQUE BUSTER en CLÁSICO**

- [x] Una partida en CLÁSICO se ve igual que antes: las muestras de píxeles del fondo, de los bordes y rellenos de las 6 filas del nivel 01 y de la pala coinciden con las de antes del cambio.
- [x] La pantalla de inicio muestra, detrás del velo, el nivel 01, la pala centrada y la pelota en su sitio de saque.

**BLOQUE BUSTER en NEÓN**

- [x] Fondo `#05000c` y bloques con los colores de la tabla, relleno al 38 % y una línea blanca en el centro del borde.
- [x] La pala tiene un núcleo claro, y su halo crece al rebotar la pelota y vuelve en 0,18 s.
- [x] La pelota es blanca con halo magenta y deja una estela magenta de 0,1 s.

**BLOQUE BUSTER en RETRO**

- [x] Fondo, bloques, pala y pelota solo usan los 6 tonos ámbar de la tabla, sin halo ni degradados.
- [x] Los 7 tipos de bloque tienen en RETRO combinaciones distintas de borde, relleno y patrón, así que dos filas vecinas con colores distintos en CLÁSICO también se distinguen en RETRO.
- [x] La pelota es un cuadrado de 16×16, los bordes miden 4 unidades y la pala y la pelota se dibujan en múltiplos de 2 unidades.

**Jugabilidad sin cambios**

- [x] En las tres skins se juega unos segundos con la consola sin errores, y romper un bloque suma 10 puntos.
- [x] P pausa y reanuda, y JUGAR DE NUEVO empieza otra partida con la misma skin.
- [x] FIN abre el modal de fin de partida en las tres skins.

**Otros juegos**

- [x] ASTEROIDES, CASCADA y SERPENTINA no muestran el selector, y su pantalla de inicio y su partida se ven igual que en las capturas de antes, sin errores en consola.

**Juegos nuevos**

- [x] `integration.md` y `game-spec-template.md` piden las tres skins desde la primera spec de cada juego.

---

## Decisiones

- **Sí:** spec definida e implementada por el agente `skin-designer`, sin fase de preguntas al usuario; el usuario aprobó este flujo el 2026-12-17.
- **Sí:** una spec del sistema con BLOQUE BUSTER como juego de referencia, porque el usuario pidió solo BLOQUE BUSTER. **No:** los otros tres juegos aquí. Van en una spec posterior, que así queda pequeña: solo paletas y efectos.
- **Sí:** `skins` opcional mientras haya juegos sin skins, con `GameModule` como unión de `GameModuleWithoutSkins` y `GameModuleWithSkins`. Así ASTEROIDES, CASCADA y SERPENTINA compilan sin cambios, y un juego que declara skins debe tener las tres y `setSkin`. **No:** `skins` obligatorio ya, que rompería la build de tres juegos fuera de alcance.
- **Sí:** la spec que dé skins al último juego sin ellas borra `GameModuleWithoutSkins`, deja `skins` obligatorio y `setSkin` obligatorio en `GameEngine`. A partir de ahí, un juego sin skins no compila.
- **Sí:** `skins` como objeto id → nombre, con las tres claves obligatorias en el tipo. **No:** una lista de `{ id, name }`, cuyo tipo no puede exigir las tres sin fijar su orden.
- **Sí:** `setSkin(id)` en el motor, llamado en un `useLayoutEffect` tras crearlo, antes de pintar. **No:** pasar la skin a `create()`: cambiarla obligaría a recrear el motor.
- **Sí:** el reproductor solo llama a `setSkin` en `ready`. Si otra pestaña cambia la skin a mitad de partida, la partida no cambia de aspecto.
- **Sí:** vista previa del nivel 01 en la pantalla de inicio, para que el jugador vea la skin al elegirla. Cambia la pantalla de inicio de CLÁSICO, que antes era negra; la partida no cambia. **No:** pantalla de inicio negra, donde elegir una skin no se notaría.
- **Sí:** mantener el velo de la pantalla de inicio (`rgba(0,0,0,0.6)`). El texto queda sobre los bloques a 375 px y tiene que seguir leyéndose. **No:** aclararlo para estos juegos.
- **Sí:** botones con `aria-pressed` en un grupo etiquetado. **No:** un `radiogroup`: sus flechas competirían con ← y →, que son controles del juego y el reproductor ya captura en `ready`.
- **Sí:** la skin activa en vídeo inverso, como el menú en pantalla de un monitor CRT, sin animación. **No:** halos o pulsos en el selector, que competirían con «PULSA PARA EMPEZAR».
- **Sí:** el texto ASPECTO. **No:** SKIN, un anglicismo. **No:** TEMA, que se confunde con el tema de la web.
- **Sí:** devolver el foco al CRT tras elegir con ratón o dedo, como los botones del HUD (SPEC 05), para que Espacio arranque. Con teclado el foco se queda, para no perder el sitio.
- **Sí:** RETRO en ámbar para BLOQUE BUSTER. Se aleja más de CLÁSICO, que ya tiene bloques verdes y cyan, y del cyan del marco y el HUD. **No:** verde.
- **Sí:** en RETRO, 5 niveles de ámbar y 4 patrones para que los 7 tipos de bloque se distingan. **No:** un solo tono plano, donde las filas se confundirían.
- **Sí:** pelota cuadrada en RETRO, del tamaño exacto de su caja de colisión. El círculo de la SPEC 08 era una decisión de dibujo, y la caja no cambia.
- **Sí:** alinear el dibujo de RETRO a 2 unidades. El desfase máximo es de 1 unidad, solo en el dibujo, y no da ventaja.
- **Sí:** estela medida en tiempo (0,1 s), no en fotogramas, para que mida lo mismo a 60 y a 120 Hz.
- **Sí:** destello de la pala al golpear como efecto de luz de NEÓN, junto a la estela. **No:** destellos en los bloques o en las explosiones, que son muchos y no pueden llevar `shadowBlur`.
- **Sí:** presupuesto de brillo de NEÓN: como mucho el doble de `shadowBlur` que CLÁSICO y solo en la pala y la pelota.
- **Sí:** `COLORS` desaparece y sus valores pasan tal cual a la paleta CLÁSICO. **No:** dejarlo como alias, que dejaría colores fuera de `skins.ts`.
- **Sí:** una clave por juego (`av_skin:<gameId>`) con el id en texto plano. **No:** un único objeto JSON para todos los juegos, que dos pestañas podrían pisarse.
- **Sí:** el guardado en `lib/games/skin-storage.ts`, porque la skin es de cada juego. **No:** en `lib/session.ts`, que es la sesión del usuario.
- **No:** sonido, skins en el leaderboard, desbloqueo con puntos ni guardado en una cuenta. No cambian el aspecto del canvas y cada uno necesitaría su propia spec.

---

## Riesgos identificados

| Riesgo | Mitigación |
| --- | --- |
| El servidor no conoce `localStorage` y la hidratación no coincide. | Instantánea de servidor fija en CLÁSICO, como la sesión. El motor se crea y recibe la skin en efectos, después de hidratar. |
| Al recargar se ve un fotograma en CLÁSICO antes de la skin guardada. | `setSkin` va en un `useLayoutEffect` y redibuja antes de pintar. Si aun así se nota, es un solo fotograma de la pantalla de inicio, nunca de la partida. |
| La unión de tipos da errores de compilación poco claros. | `bloqueBuster` se anota como `GameModuleWithSkins`, que da el error exacto (falta `retro`, falta `setSkin`). |
| Los patrones de RETRO se emborronan a 375 px. | Los 7 tipos se distinguen también por el brillo de su borde y de su relleno. |
| Las rayas horizontales de RETRO chocan con las líneas de barrido del CRT. | Rayas de 4 unidades, el doble que las líneas del CRT. |
| La estela o el destello cambian el juego. | Son estado de dibujo. Ninguna regla los lee y la estela se borra en cada saque. |
| Elegir una skin arranca la partida por el clic del overlay. | El grupo corta la propagación del clic. |

---

## Qué **no** entra en esta spec

- Skins de ASTEROIDES, CASCADA y SERPENTINA, y volver obligatorio `skins`.
- Cambios de jugabilidad, de controles o de puntuación.
- Cambiar la skin en partida, en pausa o en el fin.
- Sonido, skins en el leaderboard, desbloqueo con puntos y guardado en una cuenta.
- Cambios en el HUD, el marco CRT, el modal o el resto de la página.
