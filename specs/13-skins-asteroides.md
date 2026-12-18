# SPEC 13 — Skins de ASTEROIDES

> **Estado:** Implementado
> **Depende de:** SPEC 05, SPEC 11, SPEC 12
> **Fecha:** 2026-12-17
> **Objetivo:** Dar a ASTEROIDES sus tres skins obligatorias, CLÁSICO, NEÓN y RETRO, con el sistema de skins de la SPEC 11 y sin cambiar su jugabilidad.

---

## Por qué existe esta spec

La SPEC 11 creó el sistema de skins (contrato, selector ASPECTO y guardado por juego) con BLOQUE BUSTER, y la SPEC 12 lo llevó a SERPENTINA. ASTEROIDES sigue con un único aspecto. Sus colores están en `COLORS` de `lib/games/asteroides/entities.ts`, y sus brillos y grosores, sueltos en cada `draw()`. Su módulo no declara `skins`, así que la pantalla de inicio no muestra el selector. `references/game-with-themes.md` la marca con ✗ en las tres skins.

ASTEROIDES es un juego vectorial: todo son contornos que giran (nave, asteroides, rombo del power-up) y chispas. Hay dos casos que BLOQUE BUSTER y SERPENTINA no tenían:

- La llama de la nave parpadea con `Math.random()` dentro de `draw()`. Ninguna skin puede cambiar cuántos números aleatorios se sacan ni en qué orden, porque entonces cambiarían los asteroides y los power-ups de la partida.
- En RETRO, con un solo tono, la nave, las rocas, las balas y el power-up se tienen que seguir distinguiendo aunque giren.

CASCADA tiene su propia spec (SPEC 14) y no cambia aquí.

---

## Alcance

**Dentro:**

- Paletas de CLÁSICO, NEÓN y RETRO en `lib/games/asteroides/skins.ts`. CLÁSICO tiene los valores de hoy.
- Motor y entidades que dibujan con la paleta activa. `COLORS` desaparece de `entities.ts`, y los brillos y grosores de dibujo pasan a la paleta.
- `setSkin(id)` en el motor y `skins` en el módulo, que pasa a `GameModuleWithSkins`. Así el reproductor muestra ASPECTO.
- Vista previa en la pantalla de inicio (`lib/games/asteroides/preview.ts`): un instante fijo de partida alrededor del texto de inicio, con la skin elegida, detrás del velo.
- NEÓN: colores más saturados, halos más intensos, tubos de neón con núcleo claro en la nave y las rocas, llama con núcleo, balas trazadoras con cola y una onda expansiva en cada explosión.
- RETRO: fósforo ámbar, sin halo y sin degradados, trazos de 3 unidades con esquinas biseladas, esquinas en múltiplos de 2 unidades, nave rellena, balas cuadradas y chispas de píxel que se apagan por niveles.

**Fuera de alcance (para specs futuras):**

- Skins de CASCADA (SPEC 14).
- Volver obligatorios `skins` y `setSkin` y borrar `GameModuleWithoutSkins`. Lo hará una pasada posterior, cuando ASTEROIDES y CASCADA tengan skins.
- Cambios en el sistema de la SPEC 11: `lib/games/types.ts`, `lib/games/skin-storage.ts`, `lib/games/registry.ts`, `components/player/` y los estilos `.player-skins*`.
- Cualquier cambio de jugabilidad: tamaños de colisión, velocidades, rozamiento, tiempos, aleatoriedad, puntuación, vidas, niveles, power-up o controles.
- Cambiar la silueta de la nave, de las rocas o del power-up, o añadir entidades.
- Cambiar la skin durante la partida, en pausa o en el modal de fin.
- Que la skin cambie el HUD, el marco CRT, los overlays, el modal de fin o el resto de la página.
- Sonido.
- Skins en el leaderboard, en `scores` o en el Salón de la Fama.
- Desbloquear skins con puntos o guardarlas en una cuenta o en Supabase.
- Skins más allá de las tres obligatorias.
- Cambiar la portada `.cover-asteroides` o la ficha del catálogo.
- Tests automatizados.

---

## Modelo de datos

### Módulo y motor

```ts
// lib/games/asteroides/index.ts
export const asteroides: GameModuleWithSkins<AsteroidesAction>; // skins: ASTEROIDES_SKINS

// lib/games/asteroides/engine.ts
export class AsteroidesEngine implements SkinnableGameEngine<AsteroidesAction> {
  /** Cambia el aspecto sin tocar la partida; redibuja al momento si el bucle está parado. */
  setSkin(skin: string): void;
  // …lo de la SPEC 05…
}
```

- Controles, acciones y `create()` no cambian.
- `setSkin` con un id que el juego no tiene usa CLÁSICO.

### Paletas (`lib/games/asteroides/skins.ts`)

```ts
export const ASTEROIDES_SKINS = { clasico: "CLÁSICO", neon: "NEÓN", retro: "RETRO" } as const satisfies GameSkins;
export type AsteroidesSkin = keyof typeof ASTEROIDES_SKINS;

/** Lo que explotó: da el color de las chispas y de la onda. */
export type SparkSource = "ship" | "asteroid";

/** Cola de una bala: los últimos `time` segundos de su vuelo, de `head` (junto a la bala) a `tail`. */
export interface BulletTrail { head: string; tail: string; time: number; width: number }

/** Anillo que crece y se apaga donde algo explota. Radios en fracciones del radio de lo que explotó. */
export interface ShockwaveStyle { time: number; from: number; to: number; alpha: number; width: number }

export interface AsteroidesPalette {
  background: string;
  lineWidth: number;            // contornos de nave, llama y rocas
  lineJoin: CanvasLineJoin;
  pixelSnap: number;            // 0 = posición exacta
  ship: string;
  shipFill: string | null;
  shipGlow: number;
  shipCore: string | null;
  flame: string;
  flameGlow: number;
  flameCore: string | null;
  asteroid: string;
  asteroidGlow: number;
  asteroidCore: string | null;
  bullet: string;
  bulletGlow: number;
  bulletShape: "circle" | "square";
  bulletTrail: BulletTrail | null;
  powerUp: string;
  powerUpGlow: number;
  powerUpLineWidth: number;
  /** Un tono: la chispa se apaga con opacidad, como hoy. Varios: baja por la lista, sin transparencias. */
  sparks: Readonly<Record<SparkSource, readonly string[]>>;
  sparkShape: "streak" | "pixel";
  sparkSize: number;            // grosor de la raya o lado del píxel
  shockwave: ShockwaveStyle | null;
}

export const PALETTES: Readonly<Record<AsteroidesSkin, AsteroidesPalette>>;
/** La paleta de un id de skin; CLÁSICO si el juego no la tiene. */
export function paletteFor(skin: string): AsteroidesPalette;
```

- Las tres paletas tienen las mismas claves: falta una clave o una skin y no compila.
- Tamaños y grosores en unidades de juego. `shadowBlur` en unidades de juego, escalado por el `devicePixelRatio`, como hoy.

### Colores

General:

| Clave | CLÁSICO | NEÓN | RETRO |
| --- | --- | --- | --- |
| `background` | `#000` | `#05000c` | `#0c0800` |
| `lineWidth` | `1.5` | `2.25` | `3` |
| `lineJoin` | `round` | `round` | `bevel` |
| `pixelSnap` | `0` (posición exacta) | `0` | `2` unidades |

Nave:

| Clave | CLÁSICO | NEÓN | RETRO |
| --- | --- | --- | --- |
| `ship` | `#00f5ff` (`--cyan`) | `#00fbff` | `#ffcc66` |
| `shipFill` | `null` | `null` | `#6e4b00` |
| `shipGlow` | `10` | `18` | `0` |
| `shipCore` | `null` | `#e8ffff` | `null` |
| `flame` | `#ff8200` (naranja de acento) | `#ff6a00` | `#ffb000` |
| `flameGlow` | `10` | `16` | `0` |
| `flameCore` | `null` | `#fff3b0` | `null` |

Asteroides, balas y power-up:

| Clave | CLÁSICO | NEÓN | RETRO |
| --- | --- | --- | --- |
| `asteroid` | `#ff006e` (`--magenta`) | `#ff0080` | `#b87d00` |
| `asteroidGlow` | `10` | `14` | `0` |
| `asteroidCore` | `null` | `rgba(255, 255, 255, 0.7)` | `null` |
| `bullet` | `#f5ff00` (`--yellow`) | `#fbff00` | `#ffcc66` |
| `bulletGlow` | `8` | `14` | `0` |
| `bulletShape` | `circle` | `circle` | `square` |
| `bulletTrail` | `null` | `rgba(251, 255, 0, 0.75)` → `rgba(251, 255, 0, 0)`, `0.05` s, `2` | `null` |
| `powerUp` | `#00ff88` (`--green`) | `#00ff6a` | `#ffcc66` |
| `powerUpGlow` | `12` | `20` | `0` |
| `powerUpLineWidth` | `2` | `2.5` | `3` |

Chispas y onda:

| Clave | CLÁSICO | NEÓN | RETRO |
| --- | --- | --- | --- |
| `sparks.ship` | `#00f5ff` | `#00fbff` | `#ffcc66`, `#ffb000`, `#b87d00` |
| `sparks.asteroid` | `#ff006e` | `#ff0080` | `#b87d00`, `#6e4b00`, `#3a2800` |
| `sparkShape` | `streak` (raya) | `streak` | `pixel` |
| `sparkSize` | `1.5` | `2` | `4` |
| `shockwave` | `null` | `0.3` s, de `0.4` a `1.5` radios, opacidad `0.8`, `2` | `null` |

Origen de CLÁSICO: `COLORS` de `entities.ts` (SPEC 05) y los brillos (`10`, `10`, `8`, `12`, `10`) y grosores (`1.5`, `2`) escritos hoy en cada `draw()`, sin cambios. Las chispas toman hoy el color de lo que explotó (`COLORS.ship` o `COLORS.asteroid`), que es el único tono de `sparks` en CLÁSICO.

Los tonos ámbar de RETRO, de más oscuro a más claro: `#0c0800` (fondo), `#3a2800`, `#6e4b00`, `#b87d00`, `#ffb000` y `#ffcc66`. Son los de BLOQUE BUSTER.

### Qué distingue cada cosa en RETRO

| Elemento | Cómo se distingue |
| --- | --- |
| Nave | El único contorno relleno: placa `#6e4b00` con el borde en el tono más claro (`#ffcc66`). |
| Llama | Uve abierta en `#ffb000` detrás de la nave. |
| Rocas | Polígonos irregulares huecos en ámbar medio (`#b87d00`). El tamaño separa grande, mediano y pequeño, como en CLÁSICO. |
| Balas | Cuadrados de 4×4 en el tono más claro, los únicos puntos sueltos que se mueven rápido. |
| Power-up | Rombo hueco regular con «3x» dentro, en el tono más claro, que late y parpadea como hoy. |
| Chispas | Píxeles de 4×4 que bajan tres niveles de brillo. Las de la nave empiezan en el tono más claro; las de una roca, en el de la roca. |

Las rocas van más oscuras que la nave y las balas, como en CLÁSICO (el magenta es más oscuro que el cyan y el amarillo).

### Efectos

- **Contornos.** Nave, llama y rocas con `lineWidth` y `lineJoin`. El rombo del power-up con `powerUpLineWidth`.
- **Núcleo (NEÓN).** Con `shipCore` o `asteroidCore`, el contorno se vuelve a trazar con una línea de 1 unidad (`TUBE_CORE_WIDTH`) de ese color, sin halo: un tubo de neón.
- **Llama.** La de hoy: una uve desde la cola de la nave, de 6 a 14 unidades al azar, que aparece en el 65 % de los fotogramas con propulsión. Con `flameCore`, una uve interior al 55 % de largo y de la mitad de ancho, sin halo. El parpadeo saca los mismos números aleatorios, en el mismo orden, en las tres skins.
- **Nave rellena (RETRO).** Con `shipFill`, el casco se rellena antes de trazar su contorno.
- **Balas.** Círculo de radio 2 o cuadrado de 4×4, los dos dentro de su radio de colisión. Con `bulletTrail`, una raya en degradado desde la bala hacia atrás, del largo de los últimos `time` segundos de vuelo (26 unidades a 520 unidades/s). Una bala recién disparada tiene una cola más corta, que nunca entra en la nave. Sin `shadowBlur`.
- **Chispas.** Raya de hoy (`streak`) o píxel cuadrado (`pixel`) de `sparkSize`. Con un tono, su opacidad baja de 1 a 0 como hoy. Con varios, pasa al siguiente tono de la lista en cada tramo de su vida, siempre opaca. Sin `shadowBlur`.
- **Onda (NEÓN).** Con `shockwave`, cada explosión (roca o nave) deja un anillo del color de lo que explotó que crece de `from` a `to` veces su radio en `time` segundos, frenando al final, mientras su opacidad baja de `alpha` a 0. Sin `shadowBlur`.
- **Alineado (RETRO).** Con `pixelSnap`, cada esquina de la nave, la llama, las rocas y el rombo, el centro de las balas y el de las chispas se redondean a múltiplos de 2 unidades después de girar. La física no se redondea.
- **Brillo.** `shadowBlur` solo en la nave, la llama, las rocas, las balas y el power-up, como hoy. En NEÓN, como mucho el doble que en CLÁSICO: nave 18 (< 2 × 10), llama 16 (< 2 × 10), rocas 14 (< 2 × 10), balas 14 (< 2 × 8) y power-up 20 (< 2 × 12). Núcleos, colas, chispas y ondas nunca llevan `shadowBlur`. RETRO no lleva ninguno.

### Vista previa

- En la pantalla de inicio (`idle`), el motor dibuja un instante fijo de partida con la skin activa, sin el contador `3x` del disparo triple.
- Abajo, en la franja libre bajo «PULSA PARA EMPEZAR» (y de 528 a 600 a 375 px): la nave en (140, 564) mirando a la derecha con la llama encendida, dos balas en vuelo, una roca pequeña que acaba de explotar (chispas y, en NEÓN, la onda), el power-up que soltó, una roca pequeña y una mediana.
- Arriba, una roca grande cortada por la esquina izquierda y una mediana en la derecha. En los márgenes laterales, dos rocas pequeñas que a 375 px quedan junto al borde.
- Las rocas tienen formas fijas y las balas se crean con `new Bullet()`, que no saca números aleatorios. La vista previa no usa `Math.random`, así que la partida sortea lo mismo que sin ella.
- `start()` empieza como hoy: nave en el centro y 4 rocas grandes al azar.

### Convenciones

- La jugabilidad de la SPEC 05 no cambia. Las constantes de juego (`WIDTH`, `HEIGHT`, `POWERUP_DURATION`, `POWERUP_TTL`, `TRIPLE_SPREAD`, `RADII`, `SPEEDS`, `POINTS`, las velocidades, el rozamiento, el enfriamiento del disparo y los radios de colisión) no cambian.
- `hitAsteroids()` y `killShip()` pasan a `explode()` lo que explotó (`"asteroid"` o `"ship"`) y su radio en vez de un color. `explode()` es solo de dibujo: crea las chispas como hoy y, si la paleta tiene `shockwave`, el anillo.
- Las ondas son estado de dibujo dentro de la instancia (`rings`). Avanzan con `dt`, se borran al empezar partida y al cambiar de nivel, y ninguna regla del juego las lee. El bucle tras el fin de partida se para cuando no quedan chispas ni ondas.
- Los colores del juego solo están en `skins.ts`. El resto del código del juego no contiene `#rgb`, `#rrggbb`, `rgb(`, `rgba(` ni `hsl(`.
- El motor sigue sin React, sin listeners y sin estado a nivel de módulo.
- El reproductor, el selector y el guardado de la SPEC 11 no cambian: el selector aparece porque el módulo declara `skins`.

---

## Plan de implementación

Antes de escribir código, consultar en `node_modules/next/dist/docs/` lo que se use de Next, como indica AGENTS.md (esta spec no usa APIs de Next). Usar `/frontend-design` en los pasos visuales (3, 4 y 5), como indica CLAUDE.md. Antes del paso 1:

- Capturar ASTEROIDES, BLOQUE BUSTER y SERPENTINA: pantalla de inicio y unos segundos de partida. CASCADA cambia a la vez en la SPEC 14 y no se compara.
- Tomar las huellas del canvas de ASTEROIDES en CLÁSICO con un arnés determinista: `requestAnimationFrame` manual a 60 Hz, `Math.random` con semilla (mulberry32) y una huella FNV-1a del canvas entero. Tres partidas en páginas nuevas, con giros, propulsión y disparos por teclado: semilla 1 (720 fotogramas, 24 huellas), semilla 2 (1800 fotogramas, 30 huellas) y semilla 3 (1800 fotogramas con propulsión continua hasta el fin de partida, 30 huellas). Repetir la semilla 1 para comprobar que el arnés es repetible.
- Tomar las huellas de la vista previa de BLOQUE BUSTER y de SERPENTINA en sus tres skins, en una página nueva sin skin guardada y pulsando CLÁSICO, NEÓN y RETRO en ese orden. Al repetirlas, en el mismo orden (ver «Riesgos»).
- Tomar la suma SHA-1 de los archivos que no deben cambiar: `lib/games/types.ts`, `lib/games/skin-storage.ts`, `lib/games/registry.ts`, `components/player/*`, `app/globals.css` y las carpetas de BLOQUE BUSTER y SERPENTINA.

1. **Paletas.** Crear `skins.ts` con `ASTEROIDES_SKINS`, los tipos, `PALETTES` con las tablas de «Colores» y `paletteFor()`. Todavía no se usan. Verificación: `npx eslint lib/games/asteroides --max-warnings 0` y `npm run build` pasan. Quitar temporalmente `retro` de `PALETTES` hace fallar `npm run build`.
2. **Motor con paleta.** En `entities.ts`, las entidades dibujan con `draw(ctx, palette)`: fondo, colores, brillos y grosores de la paleta, y las chispas con el tono de `sparks` según lo que explotó. El dibujo de la nave, las rocas, el power-up y las chispas pasa a funciones (`drawShip`, `drawAsteroid`, `drawPowerUp`, `drawSpark`) que la vista previa también usa. La llama saca su número aleatorio antes de dibujar, en el mismo orden que hoy. Quitar `COLORS`. En `engine.ts`, guardar la paleta activa, añadir `setSkin()` y pasar a `explode()` lo que explotó. Crear `preview.ts` con la vista previa y dibujarla en `idle`. En `index.ts`, declarar `skins` con `GameModuleWithSkins`. Verificación:
   - `npm run build` pasa.
   - `grep -nE "#[0-9a-fA-F]{3,8}\b|rgba?\(|hsla?\(" lib/games/asteroides` solo encuentra `skins.ts`.
   - Las 84 huellas de CLÁSICO coinciden con las de antes.
   - La pantalla de inicio muestra ASPECTO, y elegir NEÓN o RETRO cambia la vista previa sin arrancar.
3. **Efectos de NEÓN.** Núcleos de la nave, las rocas y la llama, cola de las balas y ondas (`Shockwave` en `entities.ts`; `rings` en el motor, con su `update`, su dibujo, su borrado y la condición de parada del bucle). Ajustarlos con `/frontend-design` mirando capturas. Verificación: capturas en NEÓN de la vista previa y de una partida con disparos y explosiones, y las huellas de CLÁSICO siguen coincidiendo.
4. **Efectos de RETRO.** Esquinas en la cuadrícula de 2, nave rellena, uniones biseladas, balas cuadradas y chispas de píxel por niveles. Ajustarlos con `/frontend-design` mirando capturas. Verificación: capturas en RETRO de la vista previa y de una partida, y las huellas de CLÁSICO siguen coincidiendo.
5. **Revisión visual de las tres skins.** Con `/frontend-design`, capturas de la vista previa y de una partida en cada skin, en escritorio y a 375 px. Si algún valor o alguna posición de la vista previa cambia, se cambia también en esta spec. Verificación: en RETRO, nave, rocas, balas y power-up se distinguen en las dos anchuras, y la vista previa queda fuera del texto de inicio.
6. **Cierre.** Ejecutar `npm run lint` y `npm run build`. Recorrer los criterios de aceptación en escritorio y a 375 px, en las tres skins. Comprobar que BLOQUE BUSTER y SERPENTINA dan las mismas huellas de vista previa que antes y que las sumas SHA-1 no cambian. No guardar puntuaciones en Supabase. Las filas de ASTEROIDES en `references/game-with-themes.md` y en `references/implemented-games.md` las escribe el agente principal con el texto que le devuelve `skin-designer` (ver «Decisiones»).

---

## Criterios de aceptación

**Código**

- [x] `npm run build` y `npm run lint` terminan sin errores ni avisos.
- [x] Quitar `retro` de `ASTEROIDES_SKINS` o de `PALETTES`, o una clave de una paleta, hace fallar `npm run build`. (Probado: quitar `shockwave` de RETRO hace fallar `npm run build` en «Running TypeScript»; quitar `retro` de `ASTEROIDES_SKINS` o de `PALETTES` da un error de tipos en el mismo paso.)
- [x] `grep -nE "#[0-9a-fA-F]{3,8}\b|rgba?\(|hsla?\(" lib/games/asteroides` solo encuentra líneas de `skins.ts`.
- [x] Las sumas SHA-1 de `lib/games/types.ts`, `lib/games/skin-storage.ts`, `lib/games/registry.ts`, `components/player/*`, `app/globals.css` y las carpetas de BLOQUE BUSTER y SERPENTINA son las mismas que antes del cambio.
- [x] En `lib/games/asteroides/`, las constantes de juego de «Convenciones» no cambian, y `update()` solo añade el avance de las ondas.

**Selector y guardado**

- [x] La pantalla de inicio de ASTEROIDES muestra ASPECTO con CLÁSICO, NEÓN y RETRO, en ese orden, y CLÁSICO marcada si no hay nada guardado.
- [x] Elegir una skin con el ratón la marca (solo ella con `aria-pressed="true"`), redibuja la vista previa y no arranca la partida. Después, Espacio la arranca.
- [x] El selector no aparece en partida, en pausa ni con el modal de fin.
- [x] Elegir RETRO guarda `av_skin:asteroides` = `retro`. Al recargar, RETRO sigue marcada y la partida se dibuja en RETRO.
- [x] Con `av_skin:asteroides` = `lava`, se usa CLÁSICO.
- [x] Cambiar la skin de ASTEROIDES no cambia `av_skin:bloque-buster` ni `av_skin:serpentina`, y cambiar la de BLOQUE BUSTER no cambia `av_skin:asteroides`.
- [x] Recargar con una skin guardada no deja errores de hidratación en la consola.

**ASTEROIDES en CLÁSICO**

- [x] Las 84 huellas de partida del arnés coinciden con las de antes del cambio.
- [x] La pantalla de inicio muestra, detrás del velo, la vista previa: la nave con la llama, las balas, la explosión, el power-up y las rocas, fuera del texto de inicio.

**ASTEROIDES en NEÓN**

- [x] Fondo `#05000c`, y nave, rocas, balas, power-up y llama con los colores de la tabla. La nave y las rocas tienen un núcleo claro, y la llama, una uve interior clara.
- [x] Las balas dejan una cola amarilla que se apaga hacia atrás, y al disparar la cola no entra en la nave.
- [x] Cada explosión de una roca o de la nave deja un anillo de su color que crece y se apaga en 0,3 s.
- [x] Los halos son 18 (nave), 16 (llama), 14 (rocas), 14 (balas) y 20 (power-up), y núcleos, colas, chispas y anillos no llevan `shadowBlur`.

**ASTEROIDES en RETRO**

- [x] Fondo, nave, llama, rocas, balas, power-up y chispas se dibujan solo con los 6 tonos ámbar de la tabla, sin halo ni degradados. Solo el suavizado de las líneas diagonales da tonos intermedios.
- [x] Los contornos miden 3 unidades, las esquinas caen en múltiplos de 2 unidades, las balas son cuadrados de 4×4 y las chispas son píxeles de 4×4 que bajan de tono sin transparencia.
- [x] En la vista previa y en partida, la nave (rellena), las rocas (huecas), las balas y el power-up (rombo con «3x») se distinguen entre sí, en escritorio y a 375 px.

**Jugabilidad sin cambios**

- [x] Con la semilla 1 y las mismas entradas, las tres skins terminan con la misma puntuación, vidas y nivel en el HUD.
- [x] En las tres skins se juega unos segundos con la consola sin errores, y romper una roca grande suma 20 puntos.
- [x] P pausa y reanuda, y JUGAR DE NUEVO empieza otra partida con la misma skin.
- [x] FIN abre el modal de fin de partida en las tres skins.

**Otros juegos**

- [x] BLOQUE BUSTER y SERPENTINA siguen mostrando ASPECTO con sus tres skins, y sus vistas previas dan en cada skin la misma huella que antes del cambio.

**Móvil**

- [x] A 375 px no hay desplazamiento horizontal, el selector cabe y la vista previa se ve alrededor del texto de inicio.

---

## Decisiones

- **Sí:** spec definida e implementada por el agente `skin-designer`, sin fase de preguntas al usuario; el usuario aprobó este flujo el 2026-12-17.
- **Sí:** solo ASTEROIDES, como pidió el encargo. **No:** CASCADA aquí. Va en la SPEC 14, que otra instancia de `skin-designer` escribe e implementa a la vez.
- **Sí:** `skins` sigue opcional en el contrato y `GameModuleWithoutSkins` se queda, porque CASCADA aún no tiene skins mientras se escribe esta spec. Lo borrará, con `skins` y `setSkin` obligatorios, una pasada posterior, cuando ASTEROIDES y CASCADA tengan skins. **No:** borrarlo aquí, que rompería la build de CASCADA a mitad de su spec.
- **Sí:** seguir el sistema de la SPEC 11 tal como está. **No:** tocar el contrato, el reproductor, el selector, el guardado o sus estilos: basta con declarar `skins`.
- **Sí:** las filas de ASTEROIDES en `references/game-with-themes.md` y en `references/implemented-games.md` las escribe el agente principal al final, con el texto que le devuelve este agente. Las dos instancias de `skin-designer` trabajan en paralelo y no tocan archivos compartidos para no pisarse.
- **Sí:** RETRO en ámbar, como BLOQUE BUSTER y SERPENTINA, para que RETRO sea el mismo fósforo en toda la plataforma. ASTEROIDES no tiene ningún motivo para salirse: CLÁSICO no es ámbar ni verde fósforo. **No:** verde.
- **Sí:** los tonos ámbar de BLOQUE BUSTER copiados en el `skins.ts` de ASTEROIDES. **No:** un archivo de fósforo compartido, que dejaría colores fuera de `skins.ts` y cambiaría los otros juegos.
- **Sí:** en RETRO, la nave rellena y las rocas huecas. Con un solo tono, la nave y una roca pequeña girando se parecen. El relleno la separa de un vistazo, y el borde en el tono más claro la deja por encima de las rocas. **No:** un patrón de rayas dentro de las rocas, que gira con ellas y se emborrona a 375 px.
- **Sí:** las rocas de RETRO en ámbar medio (`#b87d00`) y la nave, las balas y el power-up en el tono más claro. Respeta el orden de brillo de CLÁSICO, donde el magenta de las rocas es más oscuro que el cyan, el amarillo y el verde. **No:** rocas en el tono más claro, que competirían con la nave.
- **Sí:** el power-up de RETRO se distingue por su forma (rombo regular con «3x»), su latido y su parpadeo, como en CLÁSICO. **No:** relleno, que lo confundiría con la nave.
- **Sí:** chispas de RETRO que bajan por una lista de tonos de la paleta, siempre opacas. Así un fósforo se apaga por niveles y no salen tonos que no estén en la paleta. **No:** opacidad continua, que daría tonos fuera de la tabla. **No:** opacidad por escalones, que tampoco son tonos de la paleta.
- **Sí:** `sparks` en la paleta por lo que explotó, con un solo tono en CLÁSICO y NEÓN. Repite el color de la nave y de las rocas, pero deja a RETRO su lista sin una clave más.
- **Sí:** las esquinas de RETRO se giran y se redondean a mano en múltiplos de 2 unidades. **No:** redondear la posición y girar con el canvas, que deja las esquinas fuera de la cuadrícula. El desfase máximo es de 1 unidad, solo en el dibujo, y no da ventaja: los choques usan los radios de colisión.
- **Sí:** uniones biseladas en RETRO. **No:** en inglete, que con trazo de 3 alarga la punta de la nave unas 5 unidades más allá de su silueta. **No:** redondeadas, que no parecen de píxel.
- **Sí:** contornos de 3 unidades en RETRO. **No:** 4, como los bordes de BLOQUE BUSTER, que cierra la muesca de la nave y deja las rocas pequeñas (radio 16) casi macizas.
- **Sí:** con la cuadrícula a 0 (CLÁSICO y NEÓN), el dibujo sigue usando `translate` y `rotate` del canvas, como hoy, para que CLÁSICO salga idéntico píxel a píxel.
- **Sí:** la llama saca su número aleatorio antes de dibujar la nave, en el mismo orden que hoy, y lo hace igual en las tres skins. Así la skin nunca cambia la secuencia de `Math.random`, ni por tanto las rocas ni los power-ups de la partida. **No:** una llama sin parpadeo en RETRO, que sacaría menos números aleatorios.
- **Sí:** tres efectos de luz en NEÓN, todos propios de un shooter vectorial: tubos con núcleo, balas trazadoras y onda expansiva. **No:** halos más grandes en las chispas, que son decenas a la vez y no pueden llevar `shadowBlur`.
- **Sí:** la cola de las balas sale de su velocidad y de su edad, sin guardar posiciones. **No:** una lista de posiciones como la estela de BLOQUE BUSTER: la bala va en línea recta, así que bastan su velocidad y su edad, y no hay estado nuevo. Al cruzar un borde, la cola se corta en el borde durante 0,05 s.
- **Sí:** cola y onda medidas en tiempo (0,05 s y 0,3 s), no en fotogramas, para que midan lo mismo a 60 y a 120 Hz.
- **Sí:** la onda dura 0,3 s, menos que la chispa más corta (0,4 s). Aun así el bucle tras el fin de partida espera también a las ondas, para que ninguna se quede congelada.
- **Sí:** presupuesto de brillo de NEÓN: como mucho el doble de `shadowBlur` que CLÁSICO, y solo en las entidades que ya brillan hoy. Las rocas suben menos (14) porque pueden ser más de 30 a la vez.
- **Sí:** vista previa con un instante fijo de partida en la franja de abajo y en las esquinas, fuera del texto de inicio también a 375 px. Así se ve cada entidad en la skin que se elige y, en RETRO, cómo se distingue cada una. Cambia la pantalla de inicio de CLÁSICO, que antes era negra; la partida no cambia. **No:** la nave en el centro, bajo el texto. **No:** la pantalla negra, donde elegir una skin no se notaría.
- **Sí:** la vista previa no usa `Math.random`: rocas con formas fijas, chispas en posiciones fijas y la llama a 10 unidades. **No:** crear `Asteroid`, `PowerUp` o `Particle` para la vista previa, porque sacan números aleatorios al crearse.
- **Sí:** el contador `3x` no sale en la vista previa: diría que el disparo triple está activo antes de jugar.
- **Sí:** comprobar CLÁSICO con huellas del canvas en un arnés determinista. **No:** comparar capturas a ojo, que no ve un cambio de un tono.
- **Sí:** comprobar que las skins no cambian el juego jugando la misma semilla con las mismas entradas en las tres y comparando el HUD.
- **Sí:** comprobar con sumas SHA-1 que el sistema de la SPEC 11 y los otros juegos no cambian. **No:** `git diff`, porque las SPEC 11 y 12 aún no están en un commit.
- **No:** sonido, skins en el leaderboard, desbloqueo con puntos ni guardado en una cuenta. No cambian el aspecto del canvas y cada uno necesitaría su propia spec.

---

## Riesgos identificados

| Riesgo | Mitigación |
| --- | --- |
| Una skin cambia la secuencia de `Math.random` y, con ella, las rocas y los power-ups. | La llama saca sus números igual en las tres skins, y la vista previa y las ondas no sacan ninguno. El criterio de la semilla 1 lo comprueba. |
| Redondear las esquinas en RETRO hace temblar las rocas al girar. | Como mucho 1 unidad; con trazo de 3 se lee como el salto de píxel de un monitor de barrido. |
| La nave y una roca pequeña se confunden en RETRO. | La nave es el único contorno relleno, y su borde va en el tono más claro. |
| Los núcleos de NEÓN duplican el trazado de hasta 30 rocas. | El núcleo va sin `shadowBlur`, que es lo caro. |
| A 375 px el texto de inicio tapa la vista previa. | La fila de abajo va bajo el texto (y de 528 a 600), y el resto en las esquinas. El cierre lo comprueba a 375 px. |
| Al recargar se ve un fotograma en CLÁSICO antes de la skin guardada. | `setSkin` va en el `useLayoutEffect` de la SPEC 11 y redibuja antes de pintar. |
| Las ondas o las colas cambian el juego. | Son estado de dibujo o salen de él. Ninguna regla las lee, y las ondas se borran en cada partida y en cada nivel. |
| Las huellas cambian por el arnés y no por el juego (SPEC 12, «Riesgos»). | Repetir la toma de antes tal cual: mismas semillas, mismas entradas, una página nueva por partida y la misma lectura de la pantalla de inicio. |
| Chrome pasa el canvas a dibujo por software tras unas cuantas lecturas de píxeles (el aviso `willReadFrequently` del arnés), y desde entonces el `shadowBlur` sale algo distinto. Una vista previa con halo da otra huella según cuántas veces se haya leído el canvas. | Leer las vistas previas en el mismo orden que la toma de antes. Comprobado en el cierre: CLÁSICO redibujada tras NEÓN y RETRO, leída una sola vez, da la huella de antes en BLOQUE BUSTER y en SERPENTINA. No hay estado de dibujo que pase de una skin a otra. |

---

## Qué **no** entra en esta spec

- Skins de CASCADA, y volver obligatorio `skins`.
- Cambios en el sistema de skins de la SPEC 11.
- Cambios de jugabilidad, de controles, de puntuación o de las siluetas.
- Cambiar la skin en partida, en pausa o en el fin.
- Sonido, skins en el leaderboard, desbloqueo con puntos y guardado en una cuenta.
- Cambios en el HUD, el marco CRT, el modal o el resto de la página.
