# SPEC 01 — POR UN PELO, cruzar a ras de parachoques (game jam «Cruza la carretera y el río sin convertirte en papilla»)

> **Estado:** Borrador
> **Depende de:** SPEC 05, SPEC 06
> **Fecha:** 2026-12-17
> **Objetivo:** Crear desde cero POR UN PELO, un juego de cruzar carreteras y ríos de ida y vuelta en el que pasar rozando los vehículos multiplica los puntos, jugable en `/juegos/por-un-pelo/jugar` y con sus puntuaciones en el leaderboard.

---

## Por qué existe esta spec

El tema de la game jam es «Cruza la carretera y el río sin convertirte en papilla». El catálogo ya reserva un hueco para ese género: la ficha `ranaria`, en la posición 7. Hoy `/juegos/ranaria/jugar` muestra PRÓXIMAMENTE, porque `ranaria` no tiene módulo en `lib/games/registry.ts`. Además, su texto describe un clásico comercial concreto: una rana, troncos a la deriva, nenúfares como meta y un tiempo límite.

No hay referencia en `references/started-games/`. El juego se diseña desde cero con las mecánicas del género: saltar de celda en celda entre carriles con tráfico y cruzar un río sobre lo que flota. El giro es propio:

- Se cruza en horizontal, de orilla a orilla, una y otra vez. Una ardilla lleva bellotas del roble a su nido.
- Cada travesía genera un mapa nuevo, con tramos de carretera y de río alternos separados por medianas.
- Las carreteras son de doble sentido. Cada río fluye en un solo sentido, con columnas lentas y rápidas alternas.
- Pasar a un pelo de un vehículo es un **rozón**. Cada rozón sube una racha de ×1 a ×5 que multiplica todos los puntos, baja si pasan 5 s sin otro rozón y se pierde al morir.

Así el tema se juega, no solo se ve: cuanto más cerca está la ardilla de acabar hecha papilla, más puntos suma.

La protagonista no es una rana y el juego no es el que describe la ficha `ranaria`. Por eso esta spec crea la ficha `por-un-pelo`, que sustituye a `ranaria` en la posición 7, como ASTEROIDES sustituyó a ROCAS en la SPEC 05. El catálogo sigue teniendo 8 juegos.

---

## Alcance

**Dentro:**

*Juego:*

- Motor de POR UN PELO en TypeScript en `lib/games/por-un-pelo/` que implementa `GameModule`.
- Campo de 20×15 celdas de 40 unidades que ocupa todo el espacio de 800×600. La columna 0 es la orilla del nido y la 19, la del roble.
- Mapa generado al azar en cada travesía. Las columnas 1–18 se reparten en tramos alternos de carretera y de río, de 2 a 6 carriles según el nivel, con una mediana después de cada tramo.
- Carreteras con coches, furgonetas y camiones. Ríos con balsas y flotadores.
- Ardilla que salta una celda por pulsación en 4 direcciones. Muere aplastada por un vehículo, al caer al agua o si la corriente la saca por el borde.
- Travesías de ida y vuelta: llegar a la otra orilla sube el nivel y regenera el mapa. La dificultad sube hasta el nivel 11.
- Rozones y racha de ×1 a ×5.
- 3 vidas. Al morir, la ardilla reaparece en la orilla de salida con el mismo mapa.
- Estética neón con la paleta de Arcade Vault y arte vectorial propio.
- Controles de teclado (flechas) y 4 botones táctiles.
- Registro en `lib/games/registry.ts`, que activa el reproductor en `/juegos/por-un-pelo/jugar`.

*Tablero de puntuaciones:*

- Catálogo: fila nueva `por-un-pelo` en la posición 7, que sustituye a la reserva `ranaria`. Portada nueva `.cover-por-un-pelo` en lugar de `.cover-rana`. «Ranaria» pasa a «Por un pelo» en `lib/home-data.ts`.
- Puntuación entera donde más es mejor: avance, rozones y travesías, multiplicados por la racha.
- Guardado de la partida en `public.scores` desde el modal de fin.
- Leaderboard del juego en la ficha (top 10, «Mejor global», «Partidas»), en su tarjeta de `/games` («MEJOR PUNTUACIÓN») y en su pestaña de `/salon-de-la-fama` (podio y top 12), con estado vacío «SÉ EL PRIMERO».

**Fuera de alcance (para specs futuras):**

- Carriles que cambian de velocidad durante la travesía (atascos) y ríos que cambian de sentido (mareas).
- Vehículos de emergencia con aviso, trenes, cambios de carril, lanchas, remolinos y plataformas que se hunden.
- Bellotas u objetos que recoger en los carriles, power-ups y vidas extra.
- Temporizador por travesía, casillas de meta y niveles diseñados a mano.
- Pixel art: la ardilla, los vehículos y las plataformas se dibujan con formas vectoriales.
- Selector de nivel, récords locales y HUD propio en el canvas.
- Entrada de puntero (SPEC 08) y gestos de deslizar.
- Teclas alternativas (WASD).
- Sonido, pantalla completa y mando.
- Cambios en el código del reproductor, el modal de fin, `saveScore`, `lib/catalog.ts` o las vistas. El tablero de POR UN PELO usa el genérico de la SPEC 06 y aquí se verifica.
- Redirigir `/juegos/ranaria` al juego nuevo.
- Actualizar `README.md`, `CLAUDE.md`, `references/implemented-games.md` y `references/game-suggestions-todo.md`.
- Otros juegos del catálogo.
- Tests automatizados.

---

## Modelo de datos

### Catálogo

Migración `supabase/migrations/<YYYYMMDDHHMMSS>_por-un-pelo_jugable.sql`, con la fecha y hora de su creación. Borra la reserva `ranaria` y crea la fila `por-un-pelo` en su misma posición:

```sql
delete from public.games where id = 'ranaria';

insert into public.games (id, title, short_description, long_description, category, cover, color, position) values
  ('por-un-pelo', 'POR UN PELO',
   'Cruza carreteras y ríos rozando los parachoques.',
   'Una ardilla de neón va y viene entre su nido y el roble cargando bellotas, a través de carreteras y ríos que cambian en cada viaje. Pasar a un pelo de los coches multiplica tus puntos. Un salto en falso y acabas hecha papilla.',
   'ARCADE', 'cover-por-un-pelo', 'magenta', 7);
```

| Columna | Valor |
| --- | --- |
| `id` | `por-un-pelo` |
| `title` | `POR UN PELO` |
| `short_description` | Cruza carreteras y ríos rozando los parachoques. |
| `long_description` | Una ardilla de neón va y viene entre su nido y el roble cargando bellotas, a través de carreteras y ríos que cambian en cada viaje. Pasar a un pelo de los coches multiplica tus puntos. Un salto en falso y acabas hecha papilla. |
| `category` | `ARCADE` |
| `cover` | `cover-por-un-pelo` |
| `color` | `magenta` |
| `position` | `7` |

- `ranaria` no puede tener filas en `scores`: `saveScore` solo acepta ids del registro y `ranaria` nunca estuvo en él. El paso 1 lo comprueba antes de aplicar la migración.
- El borrado va antes que la inserción en la misma migración, así la posición 7 (`unique`) nunca está ocupada dos veces.
- El esquema no cambia, así que `lib/supabase/database.types.ts` no se regenera.

Portada `.cover-por-un-pelo` en `app/globals.css`, en el bloque «Cover art generators», en lugar de `.cover-rana`. CSS puro con gradientes, como `.cover-asteroides`:

- Fondo `#0a0a18`.
- `::after`: dos franjas verticales de asfalto con su línea discontinua en `--ink-dim`, una franja de agua en `--cyan` al 18 % y un coche magenta sobre el asfalto.
- `::before`: la ardilla, un punto `#ff8200` con `drop-shadow` naranja, pegada al parachoques del coche.

### Módulo

```ts
// lib/games/por-un-pelo/index.ts
export type PorUnPeloAction = "up" | "down" | "left" | "right";
export const porUnPelo: GameModule<PorUnPeloAction>;
```

| Acción | Tecla (`code`) | `keyLabel` | `label` | `touchLabel` |
| --- | --- | --- | --- | --- |
| `up` | `ArrowUp` | ↑ | SUBIR | ▲ |
| `down` | `ArrowDown` | ↓ | BAJAR | ▼ |
| `left` | `ArrowLeft` | ← | IZQUIERDA | ◀ |
| `right` | `ArrowRight` | → | DERECHA | ▶ |

- Las 4 acciones dan un salto por pulsación, al pasar de suelto a pulsado. Mantener una flecha no hace nada más.
- ← y → cruzan. ↑ y ↓ mueven la ardilla a lo largo del carril. En la ida se avanza con → y en la vuelta con ←.
- Una pulsación durante un salto se guarda y se ejecuta al aterrizar. Solo se guarda una: la última.
- Durante el barrido y mientras la ardilla está muerta, las pulsaciones se ignoran y no se guardan.
- Un salto que sacaría a la ardilla del campo se ignora.
- No declara `pointer`.
- En `registry.ts` la clave es `"por-un-pelo": porUnPelo`.

### Mapa (`lib/games/por-un-pelo/lanes.ts`)

```ts
export type LaneKind = "bank" | "median" | "road" | "river";
export type VehicleKind = "car" | "van" | "truck";
export type PlatformKind = "raft" | "ring";

export interface LaneItem {
  kind: VehicleKind | PlatformKind;
  y: number;       // borde superior, dentro del bucle de −120 a 720
  length: number;  // a lo largo del carril
  grazed: boolean; // solo vehículos: ya dio un rozón en esta travesía
}

export interface Lane {
  col: number;       // 0–19
  kind: LaneKind;
  dir: 1 | -1;       // 1 = hacia abajo (la y crece); 1 en orillas y medianas
  speed: number;     // unidades/s; 0 en orillas y medianas
  items: LaneItem[]; // vehículos en "road", plataformas en "river", vacío en el resto
}

/** 20 columnas: orilla, 18 generadas y orilla. Puro: no toca el canvas ni el motor. */
export function generateLanes(level: number, random?: () => number): Lane[];
```

- `random` vale `Math.random` por defecto. Permite comprobar el generador sin el navegador, como `nextFruitKind()` en la SPEC 10.
- El motor guarda el mapa en la instancia y solo actualiza `y` y `grazed`.

Reglas del generador:

1. Las columnas 0 y 19 son `bank`.
2. Las columnas 1–18 se llenan de izquierda a derecha con un tramo de `w` carriles y después una mediana, y así hasta la columna 18.
3. Los tramos alternan carretera y río, y el tipo del primero es al azar.
4. `w` es un entero al azar entre `BLOCK_MIN` y `blockMax(nivel)`, recortado a las columnas que quedan. El último tramo puede quedarse en 1 carril.
5. Si tras un tramo no queda ninguna columna, no hay mediana. Así, una carretera y un río nunca están pegados.
6. **Tramo de carretera.** Los primeros `ceil(w / 2)` carriles circulan en un sentido al azar y el resto en el contrario.
   - Cada carril tiene un solo tipo de vehículo, al azar: coche 50 %, furgoneta 30 %, camión 20 %.
   - Su velocidad es un valor al azar entre `ROAD_SPEED_MIN` y `ROAD_SPEED_MAX`, multiplicado por `speedFactor(nivel)`.
7. **Tramo de río.** Todas sus columnas fluyen en el mismo sentido, al azar.
   - Las columnas alternan entre lenta (`RIVER_SLOW`) y rápida (`RIVER_FAST`), empezando por una de las dos al azar. La velocidad se multiplica por `speedFactor(nivel)`.
   - Cada plataforma es un flotador con probabilidad `ringChance(nivel)`. Si no, es una balsa de 2 o 3 celdas, mitad y mitad.
8. **Relleno de un carril.** El primer elemento va en una `y` al azar del bucle. Cada siguiente va detrás del anterior, separado por un hueco. Se añaden elementos mientras el hueco que queda hasta el primero, al dar la vuelta al bucle, siga siendo al menos el hueco mínimo del carril.
   - Hueco entre vehículos: `max(ROAD_GAP_MIN, velocidad × t)`, con `t` al azar entre `GAP_TIME_MIN` y `gapTimeMax(nivel)`. Su mínimo es `max(ROAD_GAP_MIN, velocidad × GAP_TIME_MIN)`.
   - Hueco de agua entre plataformas: al azar entre `WATER_GAP_MIN` y `waterGapMax(nivel)`. Su mínimo es `WATER_GAP_MIN`.
9. Cada carril de carretera tiene al menos un vehículo y cada columna de río, al menos dos plataformas.

### Estadísticas del HUD

- `score`: avance, rozones y travesías, multiplicados por la racha (ver «Puntuación»).
- `lives`: 3 al empezar. Se resta una al morir.
- `level`: la travesía en curso. Empieza en 1 y sube 1 al llegar a la otra orilla.
- `onGameOver`: al perder la última vida (`lives: 0`), con FIN o al llegar al tope de `SCORE_LIMITS`. Con FIN y con el tope, las vidas que quedaban siguen en el HUD. Antes siempre se emite `onStats` con la puntuación final.

### Reglas

**Movimiento**

- La ardilla ocupa una columna (`col`) y una `y` continua, que es su centro.
- Empieza en la columna 0, en `y = 300`, mirando a la derecha y sin bellota.
- Un salto la mueve exactamente `CELL` en `HOP_TIME`: una columna con ← y →, o 40 unidades en `y` con ↑ y ↓. La ardilla mira hacia donde salta.
- Los saltos que dejarían la columna fuera de 0–19 o el centro fuera de 20–580 se ignoran.
- En el aire no la arrastra la corriente.
- Sobre una plataforma, la ardilla se mueve con ella. Orillas y medianas son seguras.

**Peligros**

- **Papilla.** La caja de choque de la ardilla (`HITBOX` × `HITBOX`, centrada) toca la de un vehículo. Se comprueba en cada frame, también en mitad de un salto, contra todas las columnas que toca la caja.
- **Al agua.** La ardilla aterriza en una columna de río y su centro no queda sobre una plataforma.
- **Arrastrada.** Sobre una plataforma, la corriente lleva su centro fuera de 20–580.

**Travesías**

- La orilla de destino es la 19 en la ida y la 0 en la vuelta.
- Al aterrizar en la orilla de destino, la travesía suma sus puntos y el nivel sube. La ardilla coge una bellota en el roble o la deja en el nido, y empieza el barrido de un mapa nuevo.
- **Barrido.** Durante `SWEEP_TIME`, las columnas del mapa nuevo aparecen una a una desde la orilla donde está la ardilla. La ardilla no puede saltar y el salto guardado se descarta. También hay barrido al empezar la partida.
- **Muerte.** Dura `DEATH_TIME` y se resta una vida. Después, la ardilla reaparece en la orilla de salida de la travesía en curso, en `y = 300` y mirando hacia el destino, con el mismo mapa. Si reaparece en el roble, lleva bellota.
- Los vehículos y las plataformas siguen moviéndose durante el barrido y la muerte.

**Rozones y racha**

- La racha `r` va de 1 a `STREAK_MAX`. Empieza en 1 y vuelve a 1 al morir.
- Solo los saltos hacia la orilla de destino pueden dar rozón, y solo con vehículos.
- **Rozón de salida.** Al empezar el salto, la ardilla está en una carretera y un vehículo de esa columna se le acerca con `t ≤ GRAZE_TIME`. Se cobra al aterrizar, si la ardilla sigue viva.
- **Rozón de llegada.** Al aterrizar en una carretera, un vehículo de esa columna se aleja de la ardilla con `t ≤ GRAZE_TIME`.
- `t` es el hueco entre la caja del vehículo y la de la ardilla, a lo largo del carril, dividido por la velocidad del carril. En el de salida es lo que el vehículo tardaría en tocarla. En el de llegada, lo que hace que la habría tocado.
- Un salto puede dar los dos rozones. Cada vehículo da como mucho un rozón por travesía (`grazed`).
- Cada rozón sube `r` en 1, hasta 5, y suma sus puntos. Sobre la ardilla aparece «¡ROZÓN!», o «¡DOBLE ROZÓN!» si el salto dio dos.
- Si pasan `STREAK_TIME` sin rozón, `r` baja 1 y el plazo vuelve a empezar. El plazo se detiene durante el barrido.

### Puntuación

| Acción | Puntos |
| --- | --- |
| Columna nueva: aterrizar más lejos de la orilla de salida que nunca en esta travesía | `10 × r` |
| Rozón | `25 × r`, con `r` ya subida |
| Travesía: aterrizar en la orilla de destino | `100 × min(nivel, 20) × r`, con el nivel de la travesía que termina |

- La orilla de destino también cuenta como columna nueva.
- Al aterrizar, primero se cobran la columna nueva y la travesía con la racha que había, y después los rozones del salto.
- Volver a una columna ya alcanzada en la travesía no suma, tampoco después de morir.
- Ejemplo: la primera travesía, sin rozones, suma 19 × 10 + 100 = 290 puntos.
- Una buena partida de 20 travesías suma decenas de miles de puntos.
- Máximo: una travesía da como mucho unos 21 500 puntos. Son 12 carriles de carretera con 7 vehículos rozados a ×5 (10 500), más el avance (950) y la travesía (10 000) a ×5 con el tope de nivel. Pasar de 10 000 000 exigiría más de 450 travesías perfectas seguidas.
- Aun así, toda suma pasa por el tope `SCORE_LIMITS.score.max` (`lib/score-schema.ts`). Al alcanzarlo, la puntuación se queda en 10 000 000 y la partida termina. No cambian ni el esquema Zod ni el CHECK.

### Constantes

| Constante | Valor | Motivo |
| --- | --- | --- |
| `WIDTH`, `HEIGHT` | `800`, `600` | Espacio lógico del reproductor. |
| `CELL` | `40` unidades | 20×15 celdas llenan el 4:3 sin paneles. A 375 px, una celda mide unos 17 px. |
| `COLS`, `ROWS` | `20`, `15` | 18 carriles entre las dos orillas. |
| `START_Y` | `300` | Centro de la fila 7. |
| `HOP_TIME` | `0,1` s | Salto rápido pero visible. |
| `HITBOX` | `24` unidades | La ardilla se dibuja de unas 32: la caja perdona los bordes del dibujo. |
| `LIVES` | `3` | |
| `DEATH_TIME` | `1` s | |
| `SWEEP_TIME` | `0,6` s | |
| `LOOP_TOP`, `LOOP_BOTTOM` | `−120`, `720` | Bucle de 840 unidades: lo que sale por un borde vuelve por el otro y los huecos se mantienen. Cabe el camión entero fuera de la pantalla. |
| `VEHICLE_WIDTH` | `30` unidades | |
| Largo de vehículo | coche `40`, furgoneta `80`, camión `120` | 1, 2 y 3 celdas. |
| `ROAD_SPEED_MIN`, `ROAD_SPEED_MAX` | `60`, `150` unidades/s | |
| `ROAD_GAP_MIN` | `80` unidades | 2 celdas: la ardilla siempre cabe entre dos vehículos. |
| `GAP_TIME_MIN` | `0,7` s | El hueco se mide en tiempo para que un carril rápido siga dejando pasar. |
| `PLATFORM_WIDTH` | `34` unidades | |
| Largo de plataforma | flotador `40`, balsa `80` o `120` | |
| `RIVER_SLOW` | `30`–`45` unidades/s | |
| `RIVER_FAST` | `70`–`95` unidades/s | Dos columnas contiguas se separan al menos 25 unidades/s, así las plataformas vecinas se alinean pronto. |
| `WATER_GAP_MIN` | `40` unidades | |
| `BLOCK_MIN` | `2` carriles | |
| `GRAZE_TIME` | `0,3` s | |
| `STREAK_MAX` | `5` | |
| `STREAK_TIME` | `5` s | |
| `POINTS_ADVANCE` | `10` | |
| `POINTS_GRAZE` | `25` | |
| `POINTS_CROSSING` | `100` | |
| `CROSSING_LEVEL_CAP` | `20` | |
| `NEST_ACORNS_MAX` | `5` | Bellotas que se dibujan en el nido. |

Curva de dificultad, con `n` el nivel. La dificultad deja de subir en el nivel 11:

| Función | Fórmula | Nivel 1 | Nivel 5 | Nivel 11 y más |
| --- | --- | --- | --- | --- |
| `speedFactor(n)` | `min(1 + 0.06 × (n − 1), 1.6)` | 1,00 | 1,24 | 1,60 |
| `blockMax(n)` | `min(3 + floor((n − 1) / 3), 6)` | 3 | 4 | 6 (desde el 10) |
| `gapTimeMax(n)` | `max(1.2, 2.4 − 0.12 × (n − 1))` s | 2,4 | 1,92 | 1,2 |
| `ringChance(n)` | `min(0.2 + 0.03 × (n − 1), 0.5)` | 0,20 | 0,32 | 0,50 |
| `waterGapMax(n)` | `min(100 + 5 × (n − 1), 150)` unidades | 100 | 120 | 150 |

### Colores

| Elemento | Color | Origen |
| --- | --- | --- |
| Ardilla | `#ff8200` | naranja de acento (llama de Asteroides) |
| Bellota | `#f5ff00` | `--yellow` |
| Coche | `#ff006e` | `--magenta` (color de la ficha) |
| Furgoneta | `#e6e9ff` | `--ink` |
| Camión | `#00f5ff` | `--cyan` |
| Faros | `#e6e9ff` | `--ink` |
| Pilotos | `#ff3b5c` | rojo neón (CASCADA) |
| Balsa y flotador | `#00ff88` | `--green`: lo verde se pisa |
| Orillas y medianas | `#00ff88` al 10 % (relleno) y al 25 % (hierba) | `--green` |
| Asfalto | `#8a8fb5` al 6 % | `--ink-dim` |
| Líneas entre carriles | `#8a8fb5` al 35 % | `--ink-dim` |
| Línea entre sentidos | `#f5ff00` al 40 % | `--yellow` |
| Agua | `#00f5ff` al 8 % (relleno) y al 25 % (ondas) | `--cyan` |
| Nido | `#ff8200` al 60 % | naranja de acento |
| Roble | `#00ff88` al 45 % | `--green` |
| «¡ROZÓN!» e insignia de racha | `#f5ff00` | `--yellow` |
| Papilla | `#ff8200` y `#ff006e` | naranja de acento y `--magenta` |
| Salpicadura | `#00f5ff` | `--cyan` |

### Convenciones

- Espacio de juego de 800×600 unidades. La rejilla de 20×15 lo ocupa entero. No hay paneles laterales.
- La columna `c` ocupa `x` de `c × CELL` a `(c + 1) × CELL`. Su centro está en `c × CELL + 20`.
- La `y` es continua, con origen arriba. `dir = 1` es hacia abajo.
- Los únicos indicadores del canvas son la racha, el aviso de rozón, las bellotas del nido y el latido de la orilla de destino. Puntos, vidas y nivel solo se ven en el HUD.
- El motor no importa React, no escucha eventos de `window` ni `document`, y no tiene estado a nivel de módulo.
- Todo lo que depende del tiempo usa `dt`, con un tope de 50 ms por frame.

---

## Plan de implementación

Antes de escribir código, consultar en `node_modules/next/dist/docs/` lo que se use de Next, como indica AGENTS.md. Un juego no necesita APIs nuevas de Next. Usar `/frontend-design` en los pasos visuales (1, por la portada, y 7), como indica CLAUDE.md. Implementación de referencia: `lib/games/asteroides/`.

Los pasos van marcados con su bloque. Los dos bloques son obligatorios.

1. **[PUNTUACIONES] Catálogo.**
   - Comprobar con `execute_sql` que `scores` no tiene filas con `game_id = 'ranaria'`. Si hubiera alguna, parar y preguntar al usuario antes de borrar nada.
   - Crear `supabase/migrations/<YYYYMMDDHHMMSS>_por-un-pelo_jugable.sql` con el `delete` y el `insert` de «Catálogo». Aplicarla con el MCP de Supabase (`apply_migration`) y revisar `get_advisors` (seguridad).
   - Comprobar con `execute_sql` que `ranaria` ya no existe y que `por-un-pelo` tiene los valores de la tabla «Catálogo».
   - Sustituir `.cover-rana` por `.cover-por-un-pelo` en `app/globals.css`.
   - Cambiar «Ranaria» por «Por un pelo» en `lib/home-data.ts`.
   - Reiniciar `next dev` por el `cacheLife("hours")` de `getGames()`.
   - Verificación: `/games` muestra POR UN PELO en la séptima tarjeta, con su portada. `/juegos/por-un-pelo` muestra su ficha, `/juegos/por-un-pelo/jugar` sigue en PRÓXIMAMENTE y `/juegos/ranaria` muestra la 404 arcade.
2. **[JUEGO] Entidades.** Crear `lib/games/por-un-pelo/entities.ts` con `WIDTH`, `HEIGHT`, `CELL`, `COLS`, `ROWS`, las constantes de la tabla, `COLORS` y el dibujo de cada elemento: ardilla, vehículo, plataforma, columnas (orilla, mediana, carretera y río), nido, roble, aviso de rozón e insignia de racha. Verificación: `npm run lint` pasa.
3. **[JUEGO] Generador del mapa.** Crear `lib/games/por-un-pelo/lanes.ts` con los tipos de «Mapa», las 5 funciones de la curva de dificultad y `generateLanes()`. Todavía no se usa en el juego. Verificación: `npm run lint` pasa, y un script desechable con Node genera 1 000 mapas en los niveles 1, 5, 11 y 30 y comprueba que:
   - Hay 20 columnas, y la 0 y la 19 son orillas.
   - Una carretera y un río nunca están pegados.
   - Ningún tramo pasa de `blockMax(nivel)` carriles, y en los niveles 5 y 11 aparecen tramos de 4 y de 6.
   - Cada carretera tiene sus dos sentidos repartidos como dice la regla 6, y cada río va en un solo sentido con columnas lentas y rápidas alternas.
   - Cada carril de carretera tiene al menos un vehículo y cada columna de río, al menos dos plataformas.
   - Ningún hueco, tampoco el de la vuelta del bucle, es menor que su mínimo.
4. **[JUEGO] Motor.** Crear `lib/games/por-un-pelo/engine.ts` con `PorUnPeloEngine implements GameEngine<PorUnPeloAction>`:
   - Estado en la instancia (`idle`, `sweep`, `playing`, `dead`, `gameover`): mapa, ardilla, salto en curso, salto guardado, puntos, vidas, nivel, columna más lejana de la travesía y bellotas entregadas.
   - Bucle con `requestAnimationFrame`, `dt` con tope de 50 ms y sin simular el tiempo en pausa (`lastTime = null` al reanudar).
   - Vehículos y plataformas en su bucle, saltos, arrastre sobre las plataformas, peligros, travesías, barrido, muerte y reaparición, con las reglas de «Reglas».
   - Puntos de avance y de travesía con `r = 1`. La racha llega en el paso 6.
   - `onStats` solo cuando cambian los puntos, las vidas o el nivel. Al terminar, `onStats` final y después `onGameOver`, una vez por partida.
   - Al terminar, el bucle se detiene cuando acaba la animación de muerte.
   - Resolución con `devicePixelRatio` hasta 2. El constructor dibuja el fondo negro con las dos orillas.
   - Verificación: `npm run build` pasa.
5. **[JUEGO] Módulo y registro.** Crear `lib/games/por-un-pelo/index.ts` con los 4 controles y `create()`, y añadir `"por-un-pelo": porUnPelo` a `MODULES` en `lib/games/registry.ts`. Verificación: `/juegos/por-un-pelo/jugar` muestra el reproductor con ↑, ↓, ←, → y P. Con teclado se puede cruzar, morir aplastada y en el agua, llegar al NIVEL 03 y perder los 3 ♥.
6. **[JUEGO] Rozones y racha.** Añadir al motor la racha y su plazo, los dos rozones con `GRAZE_TIME`, la marca `grazed`, el aviso «¡ROZÓN!» y la insignia. Multiplicar por `r` los puntos de avance y de travesía. Hacer pasar toda suma por el tope de `SCORE_LIMITS`. Verificación en el navegador:
   - Con racha ×1, salir de un carril hacia una columna nueva justo antes de que llegue un coche muestra «¡ROZÓN!» y la insignia ×2. El salto suma 60 puntos: 10 de la columna y 50 del rozón.
   - Un salto hacia atrás o a lo largo del carril nunca da rozón.
   - A los 5 s sin rozones la insignia baja un punto, y al morir desaparece.
7. **[JUEGO] Estética.** Con los colores de la tabla:
   - Fondo negro.
   - Orillas y medianas con su relleno y marcas de hierba de 3 unidades en posiciones fijas por columna, que no cambian entre frames.
   - Carretera con su asfalto. Entre carriles del mismo sentido, línea discontinua. Entre los dos sentidos, línea continua amarilla.
   - Río con su relleno y ondas de 10 unidades que se mueven con la corriente.
   - Vehículos vistos desde arriba: rectángulo redondeado de 30 de ancho, relleno de su color al 18 % y borde de 2 unidades. Llevan parabrisas, dos faros delante y dos pilotos detrás. El camión tiene la cabina separada del remolque.
   - Balsa de 34 de ancho con tablones transversales cada 10 unidades. Flotador: anillo de radio 15 y grosor 6.
   - Ardilla vista desde arriba, de unas 32 unidades: cuerpo ovalado, cabeza con dos orejas, ojo negro y una cola grande en forma de pluma curvada. Gira hacia donde salta y se estira un 15 % en mitad del salto. Con bellota, lleva un óvalo amarillo en la boca.
   - Nido en la columna 0 y roble en la 19, los dos en `y = 300`. El nido muestra las bellotas entregadas, hasta 5. El roble lleva tres bellotas.
   - La orilla de destino late: su relleno va del 10 % al 22 % cada 1 s.
   - «¡ROZÓN!»: texto de 12 unidades en `monospace` que sube 20 unidades y se desvanece en 0,6 s.
   - Insignia de racha, solo con `r ≥ 2`: «×r» y un anillo de radio 14 que se vacía en `STREAK_TIME`. Va 30 unidades por debajo de la ardilla, o por encima si está en la fila inferior.
   - Papilla: la ardilla queda como una mancha naranja de 36×14 a lo largo del carril, con 10 salpicaduras naranjas y magenta, y se desvanece en `DEATH_TIME`. Al agua: tres anillos cyan que crecen de 6 a 28 unidades y se desvanecen.
   - `shadowBlur` solo en la ardilla, el aviso de rozón, la insignia y el icono de la orilla de destino. Sin brillo en vehículos, plataformas, columnas ni salpicaduras.
   - Ajustar con `/frontend-design` hasta que la ardilla, los tres vehículos, las balsas y los flotadores se distingan en escritorio y a 375 px.
   - Verificación: en pantalla, con los colores de la spec.
8. **[PUNTUACIONES] Tablero de puntuaciones.** Con el contrato actual no requiere código nuevo: la fila `por-un-pelo` y el módulo registrado activan `saveScore` y el leaderboard. Verificación, pieza por pieza:
   - Sin puntuaciones: la ficha muestra «SÉ EL PRIMERO» y «—» en «Mejor global» y «Partidas». La tarjeta de `/games` muestra «—», y la pestaña del Salón muestra el podio con «---».
   - Guardar una partida desde el modal inserta exactamente una fila con `game_id = 'por-un-pelo'` y `user_id` nulo (`execute_sql`).
   - Sin recompilar, la fila aparece en la tabla de la ficha, en «Mejor global», en «Partidas», en la tarjeta de `/games` y en `/salon-de-la-fama?juego=por-un-pelo`.
   - Guardar con el mismo nombre una marca más baja y otra más alta deja una sola fila en el leaderboard, con la más alta.
9. **Cierre.** Ejecutar `npm run build` y `npm run lint`, borrar las filas de prueba de `scores` con `game_id = 'por-un-pelo'` y recorrer los criterios de aceptación en escritorio y a 375 px, con emulación táctil.

---

## Criterios de aceptación

**Catálogo y rutas**

- [ ] `npm run build` y `npm run lint` terminan sin errores.
- [ ] `/juegos/por-un-pelo/jugar` muestra el reproductor y no PRÓXIMAMENTE.
- [ ] `/games` sigue mostrando 8 tarjetas en el orden de `position`, con POR UN PELO en la séptima.
- [ ] La ficha de POR UN PELO muestra sus dos textos, la categoría ARCADE, el color magenta y la portada `cover-por-un-pelo`.
- [ ] `/juegos/ranaria` y `/juegos/ranaria/jugar` muestran la 404 arcade.
- [ ] «Ranaria» no aparece en ninguna pantalla, y el inicio dice «Por un pelo».
- [ ] `app/globals.css` tiene `.cover-por-un-pelo` y ya no tiene `.cover-rana`.

**Partida**

- [ ] Al entrar aparecen ↑, ↓, ←, → y P, y la partida no avanza hasta pulsar Espacio, hacer clic o tocar el CRT.
- [ ] Ninguna tecla del juego desplaza la página durante la partida.
- [ ] Al empezar, las columnas aparecen una a una desde la orilla izquierda en 0,6 s, y la ardilla espera allí, en el centro, mirando a la derecha.
- [ ] Cada flecha da un salto de una celda. Mantenerla pulsada no da más saltos.
- [ ] Pulsar → durante un salto hace que la ardilla salte otra vez al aterrizar.
- [ ] La ardilla nunca sale del campo.
- [ ] Las columnas 0 y 19 son orillas, y entre una carretera y un río siempre hay una mediana.
- [ ] El script del paso 3 confirma que en el nivel 1 ningún tramo pasa de 3 carriles, que en el nivel 5 hay tramos de 4 y que en el nivel 11 hay tramos de 6.
- [ ] En cada carretera, una parte de los carriles circula en un sentido y el resto en el contrario, separados por la línea amarilla.
- [ ] Todas las columnas de un río fluyen en el mismo sentido, y sus columnas alternan entre lentas y rápidas.
- [ ] Tocar un vehículo, también en mitad de un salto, deja a la ardilla hecha papilla y resta un ♥. Al cabo de 1 s reaparece en la orilla de la que salió, con el mismo mapa.
- [ ] Caer al agua fuera de una balsa o un flotador resta un ♥, con salpicadura.
- [ ] Sobre una balsa o un flotador, la ardilla se mueve con la corriente. Si la corriente la lleva hasta el borde superior o inferior, cae al agua.
- [ ] En las orillas y las medianas no pasa nada.
- [ ] Llegar a la orilla del roble sube el HUD a NIVEL 02, la ardilla coge una bellota y el mapa se regenera con el barrido. Volver al nido deja la bellota, que se ve en el nido.
- [ ] La primera travesía, sin rozones, suma 290 puntos.
- [ ] Volver a una columna ya alcanzada en la travesía no suma, tampoco después de morir.
- [ ] Saltar hacia la meta fuera de un carril justo antes de que llegue un vehículo, o dentro justo después de que pase, muestra «¡ROZÓN!», sube la racha y suma 25 × la racha nueva.
- [ ] Los saltos hacia atrás o a lo largo del carril nunca dan rozón.
- [ ] El mismo vehículo no da dos rozones en una travesía.
- [ ] Con racha ×2 o más, la insignia aparece junto a la ardilla y su anillo se vacía en 5 s. Al vaciarse, la racha baja un punto.
- [ ] Morir devuelve la racha a ×1.
- [ ] Con racha ×3, cada columna nueva suma 30 puntos.
- [ ] Al empezar, el HUD muestra ♥ ♥ ♥ y NIVEL 01.
- [ ] La ardilla es naranja, los coches magenta, las furgonetas blancas, los camiones cyan, y las balsas y los flotadores verdes, sobre fondo negro.
- [ ] Puntos, vidas y nivel solo se ven en el HUD, no en el canvas.
- [ ] El juego no reproduce sonidos ni carga imágenes.

**Pausa y salida**

- [ ] P congela la partida y muestra «EN PAUSA». P o REANUDAR la continúan.
- [ ] Cambiar de pestaña o de ventana pausa la partida, y volver no la reanuda sola.
- [ ] Tras 30 segundos en pausa, vehículos, plataformas y ardilla continúan desde la misma posición, y el anillo de la racha conserva el tiempo que le quedaba.
- [ ] Entrar y salir 5 veces no acelera el juego ni deja errores en consola.

**Fin de partida**

- [ ] Perder el tercer ♥ abre el modal con la puntuación del HUD, y el HUD muestra «—» en vidas.
- [ ] FIN abre el modal con los puntos actuales.
- [ ] En el código, toda suma de puntos pasa por un único método que aplica el tope de `SCORE_LIMITS.score.max` y, al alcanzarlo, termina la partida.
- [ ] JUGAR DE NUEVO empieza otra partida con un mapa nuevo, 0 puntos, ♥ ♥ ♥, NIVEL 01, racha ×1 y la ardilla en la orilla izquierda, sin bellota.

**Tablero de puntuaciones**

- [ ] `public.games` tiene la fila `por-un-pelo` con título POR UN PELO, categoría `ARCADE`, color `magenta`, portada `cover-por-un-pelo` y posición 7, y ya no tiene la fila `ranaria`.
- [ ] Sin puntuaciones, `/juegos/por-un-pelo` muestra «SÉ EL PRIMERO» y «—» en «Mejor global» y «Partidas», y su tarjeta de `/games` muestra «—».
- [ ] GUARDAR PUNTUACIÓN inserta exactamente una fila en `scores` con `game_id = 'por-un-pelo'` y `user_id` nulo, y muestra «▸ PUNTUACIÓN GUARDADA_».
- [ ] La puntuación guardada aparece sin recompilar en la tabla de `/juegos/por-un-pelo`, en «Mejor global», en «Partidas» y en la tarjeta de `/games`.
- [ ] `/salon-de-la-fama?juego=por-un-pelo` abre la pestaña POR UN PELO con la puntuación en el podio y en la tabla.
- [ ] Con 12 puntuaciones guardadas, la ficha muestra 10 filas y el Salón 12, de mayor a menor.
- [ ] El mismo nombre con dos marcas aparece una sola vez, con la más alta.
- [ ] Al terminar, no quedan filas de prueba de `por-un-pelo` en `scores`.

**Móvil**

- [ ] Con emulación táctil aparecen 4 botones (▲ ▼ ◀ ▶) bajo el CRT. Con ratón no aparecen.
- [ ] Cada toque en un botón da un solo salto, igual que la flecha del teclado.
- [ ] Tocar ▲ y enseguida ▶ con dos dedos da los dos saltos: el segundo, al aterrizar el primero.
- [ ] A 375 px no hay desplazamiento horizontal y el CRT mantiene la proporción 4:3.
- [ ] A 375 px se distinguen la ardilla, los tres tipos de vehículo, las balsas y los flotadores.

---

## Decisiones

- **Sí:** definición automática del agente game-jam a partir del tema «Cruza la carretera y el río sin convertirte en papilla», sin fase de preguntas al usuario.
- **Sí:** juego diseñado desde cero con las mecánicas del género: cruzar carriles con tráfico y un río saltando sobre lo que flota.
- **No:** recrear el clásico comercial que el usuario dio como referencia. Ni su nombre, ni una rana, ni su aspecto, ni su estructura: cinco casillas de meta arriba, filas fijas de carretera y luego de río, troncos y tortugas que se hunden y un temporizador para llegar a la meta.
- **No:** avance vertical sin fin con un depredador que caza a quien se para, que es la firma de otro juego comercial del género.
- **No:** el giro de la sugerencia S-005 de `references/game-suggestions-todo.md` (subida sin fin perseguida por la oscuridad), que se acerca a ese mismo juego. De S-005 solo se toma la idea general.
- **Sí:** cruzar en horizontal, con carriles verticales y de ida y vuelta entre dos orillas. Aprovecha el ancho del 4:3, con 18 carriles entre orillas, y se distingue a simple vista del clásico. **No:** cruce vertical.
- **Sí:** ficha nueva `por-un-pelo` que sustituye a la reserva `ranaria` en su posición 7, como ASTEROIDES sustituyó a ROCAS en la SPEC 05. Siguen siendo 8 juegos.
- **No:** conservar el id `ranaria` con textos nuevos, como se hizo con `caida` en la SPEC 07. La protagonista no es una rana, y el id seguiría en la URL.
- **No:** añadir una novena ficha y dejar RANARIA en PRÓXIMAMENTE. Habría dos juegos de cruzar la carretera en el catálogo, y uno describiría el clásico.
- **Sí:** borrar `ranaria` en la misma migración. No puede tener puntuaciones, y el paso 1 lo comprueba antes. **No:** redirigir `/juegos/ranaria`, que nunca fue jugable, como `/juegos/rocas` en la SPEC 05.
- **Sí:** título POR UN PELO. Nombra el giro del juego (pasar a un pelo de los coches) y a una protagonista con pelo. **No:** un nombre que recuerde al clásico.
- **Sí:** color magenta, el de los coches. **No:** el verde de `ranaria`, porque habría tres fichas verdes y magenta solo lo usa CASCADA.
- **Sí:** cambiar «Ranaria» por «Por un pelo» en `lib/home-data.ts`, como «Caída» en la SPEC 07.
- **Sí:** una ardilla que lleva bellotas del roble al nido. Da sentido a la ida y vuelta y deja claro adónde va en cada travesía. **No:** que la bellota dé puntos aparte; la puntuación ya premia cada travesía.
- **Sí:** mapa nuevo en cada travesía, generado al azar con tramos alternos y medianas. **No:** niveles diseñados a mano, que acercarían el juego a una estructura fija y costarían más.
- **Sí:** al morir se conserva el mapa de la travesía, para que se pueda aprender. **No:** regenerarlo en cada muerte.
- **Sí:** carreteras de doble sentido repartidas por mitades. **No:** sentidos alternos carril a carril.
- **Sí:** todas las columnas de un río fluyen en el mismo sentido, con columnas lentas y rápidas alternas, como la corriente de un río. **No:** sentidos alternos por columna.
- **Sí:** huecos entre vehículos medidos en tiempo, con un mínimo de 2 celdas. Así ningún carril rápido queda cerrado.
- **Sí:** adaptar el juego al contrato de la SPEC 05. **No:** ampliar el contrato: 4 acciones de una pulsación bastan.
- **Sí:** 3 vidas y el nivel como número de travesía, en el HUD. **No:** `lives: 1`, porque una sola vida castigaría demasiado el riesgo que pide el juego.
- **Sí:** rozones con una racha de ×1 a ×5 que multiplica todos los puntos, baja tras 5 s sin rozón y se pierde al morir. Es lo que hace que el tema se juegue: el riesgo paga.
- **No:** bonificación por tiempo, que obligaría a poner un temporizador.
- **Sí:** solo los saltos hacia la meta dan rozón, y cada vehículo como mucho uno por travesía. Así no se pueden sacar rozones entrando y saliendo del mismo carril.
- **Sí:** el rozón de salida se cobra al aterrizar. Si el vehículo alcanza a la ardilla durante el salto, no hay rozón: hay papilla.
- **Sí:** 10 puntos por columna nueva, 25 por rozón y 100 × nivel por travesía, todo × la racha y con el nivel limitado a 20 en la travesía.
- **Sí:** tope de seguridad en `SCORE_LIMITS.score.max`, que termina la partida. **No:** subir el límite: harían falta más de 450 travesías perfectas para llegar.
- **Sí:** salto en rejilla de 0,1 s con una pulsación guardada. **No:** movimiento continuo, que no es del género.
- **Sí:** las 4 flechas con direcciones absolutas y 4 botones táctiles. **No:** WASD, porque el contrato admite un `code` por acción. **No:** puntero (SPEC 08) ni deslizar: los botones bastan.
- **Sí:** barrido de 0,6 s al empezar y en cada mapa nuevo, para que el cambio se vea.
- **Sí:** indicadores propios en el canvas (racha, aviso de rozón y bellotas del nido), como el «3x» de Asteroides. **No:** puntos ni texto de GAME OVER en el canvas.
- **Sí:** brillo solo en la ardilla, el aviso, la insignia y la orilla de destino. **No:** en vehículos y plataformas, que pueden ser más de 60.
- **Sí:** arte vectorial propio, visto desde arriba. **No:** pixel art por ahora. **No:** imágenes o sprites de terceros.
- **No:** sonido, pantalla completa y mando. Quedaron fuera en la SPEC 05.

---

## Riesgos identificados

| Riesgo | Mitigación |
| --- | --- |
| `getGames()` usa `cacheLife("hours")`: tras la migración, la web puede mostrar todavía RANARIA. | Reiniciar `next dev`. En producción, el despliegue compila con el catálogo nuevo. |
| Borrar `ranaria` borraría en cascada sus puntuaciones, si las hubiera. | El paso 1 comprueba antes que no hay ninguna. Si hubiera alguna, se para y se pregunta. |
| El generador crea un carril imposible de cruzar. | Huecos medidos en tiempo con un mínimo de 2 celdas, medianas entre tramos y un script que comprueba 1 000 mapas por nivel. |
| La ardilla espera mucho en una balsa porque la columna de al lado va casi a su misma velocidad. | Columnas lentas y rápidas alternas, separadas al menos 25 unidades/s. La ardilla también puede moverse por su balsa con ↑ y ↓. |
| Se sacan rozones sin fin entrando y saliendo de un carril. | Solo dan rozón los saltos hacia la meta, cada vehículo una vez por travesía, y la racha baja sola. |
| La puntuación no tiene un máximo natural, porque no hay un último nivel. | Tope de `SCORE_LIMITS.score.max` en el único método que suma puntos. |
| Con `dt` de 50 ms, un vehículo atraviesa a la ardilla sin tocarla. | Lo más rápido es un vehículo a 240 unidades/s (12 por frame) y la ardilla saltando (20 por frame). Las dos cosas son menores que lo que miden juntas sus cajas, así que el choque siempre se detecta. |
| `shadowBlur` en decenas de vehículos baja los FPS en móviles. | Sin brillo en vehículos ni plataformas. |
| A 375 px una celda mide unos 17 px, y los vehículos o la ardilla se confunden. | Siluetas y colores distintos por tipo. El paso 7 los ajusta mirando la captura a 375 px. |
| Una tecla queda «pulsada» si la ventana pierde el foco. | El reproductor suelta todas las acciones al pausar y en `blur`. Las acciones son de una pulsación, así que no hay movimiento continuo que cortar. |
| La puntuación se puede falsificar llamando a `saveScore`. | Se acepta, como en la SPEC 06. El control de trampas va en otra spec. |

---

## Qué **no** entra en esta spec

- Atascos, mareas, vehículos de emergencia, trenes, lanchas, remolinos y plataformas que se hunden.
- Bellotas que recoger en los carriles, power-ups y vidas extra.
- Temporizador, casillas de meta y niveles hechos a mano.
- Pixel art, puntero, deslizar y teclas alternativas.
- Sonido, pantalla completa y mando.
- Cambios en el reproductor, el modal, `saveScore` o el leaderboard genérico.
- Redirigir `/juegos/ranaria`.
- Documentación del repo y la tabla de sugerencias.
- El resto de juegos del catálogo.
