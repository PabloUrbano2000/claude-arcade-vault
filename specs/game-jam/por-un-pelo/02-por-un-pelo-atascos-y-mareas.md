# SPEC 02 — POR UN PELO, atascos y mareas (game jam «Cruza la carretera y el río sin convertirte en papilla»)

> **Estado:** Borrador
> **Depende de:** SPEC 05, SPEC 06, `specs/game-jam/por-un-pelo/01-por-un-pelo-jugable.md`
> **Fecha:** 2026-12-17
> **Objetivo:** Añadir a POR UN PELO carriles de atasco que paran y arrancan, desde el nivel 3, y ríos con marea que cambian de sentido, desde el nivel 4, sin cambiar la puntuación ni el tablero.

---

## Por qué existe esta spec

En la spec 01 de esta carpeta, cada carril conserva su velocidad y su sentido durante toda la travesía. Una vez leído, ya no cambia. Además, la dificultad deja de subir en el nivel 11, así que las partidas largas se vuelven repetitivas.

Esta spec añade dos variantes de carril que cambian con el tiempo, una para cada mitad del tema:

- **Atasco**, en la carretera: los vehículos de un carril circulan, frenan, se paran y arrancan, todos a la vez.
- **Marea**, en el río: la corriente de un río entero frena, se para y se invierte, y luego vuelve.

Obligan a volver a leer el carril en mitad de la travesía. También cambian el riesgo: un vehículo parado no da rozón, así que lo seguro paga poco y lo que paga es cruzar cuando el atasco arranca. Las dos quedaron fuera de alcance en la spec 01 («Carriles que cambian de velocidad durante la travesía (atascos) y ríos que cambian de sentido (mareas)»).

---

## Alcance

**Dentro:**

- Variante `jam` (atasco) en los carriles de carretera, desde el nivel 3 y con probabilidad creciente.
- Variante `tide` (marea) en los tramos de río, desde el nivel 4 y con probabilidad creciente.
- Ciclo de atasco de 4 s, compartido por todos los vehículos del carril y desfasado al azar entre carriles.
- Ciclo de marea de 13 s, compartido por todas las columnas del río y desfasado al azar entre ríos.
- Huecos de los carriles de atasco calculados con su velocidad de marcha.
- Reloj de juego en el motor (`clock`), que no avanza en pausa, para los dos ciclos.
- Rozones calculados con la velocidad actual del carril: un vehículo parado no da rozón.
- Señales en el canvas: asfalto con tinte rojo y luces de freno en los atascos, y flechas en el agua en los ríos con marea.

**Fuera de alcance (para specs futuras):**

- Vehículos de emergencia con aviso, trenes, cambios de carril, lanchas, remolinos y plataformas que se hunden.
- Bellotas que recoger en los carriles, power-ups y vidas extra.
- Pixel art de la ardilla, los vehículos y las plataformas.
- Cambios en la puntuación, la racha, los rozones (salvo usar la velocidad actual), la curva de dificultad de la spec 01, los controles, las vidas o el nivel.
- Cambiar `SCORE_LIMITS`, el esquema Zod o el CHECK de `scores`.
- Cambios en `public.games`, en la portada `.cover-por-un-pelo` o en `app/globals.css`.
- Indicadores nuevos en el HUD.
- Sonido, pantalla completa y mando.
- Cambios en el reproductor, el modal de fin, `saveScore`, `lib/catalog.ts` o las vistas.
- Otros juegos del catálogo.
- Tests automatizados.

---

## Modelo de datos

### Catálogo

Sin cambios en `public.games`. La fila `por-un-pelo` de la spec 01 sigue igual: «carreteras y ríos que cambian en cada viaje» también describe los atascos y las mareas. El esquema no cambia, así que `lib/supabase/database.types.ts` no se regenera.

### Mapa (`lib/games/por-un-pelo/lanes.ts`, añadidos)

```ts
export type LaneVariant = "steady" | "jam" | "tide";

export interface Lane {
  // …lo de la spec 01…
  variant: LaneVariant; // "steady" en orillas, medianas y carriles normales
  phase: number;        // segundos de desfase del ciclo; 0 en "steady"
}

/** Ciclo de atasco: 1 en marcha, 0 parado. Multiplica la velocidad de marcha. */
export function jamFactor(t: number): number;

/** Ciclo de marea: 1 en el sentido de `dir`, −1 en el contrario. Multiplica la velocidad. */
export function tideFactor(t: number): number;

export function jamChance(level: number): number;
export function tideChance(level: number): number;
```

Reglas del generador, además de las de la spec 01:

1. Cada carril de carretera es `jam` con probabilidad `jamChance(nivel)`, por separado.
2. Cada tramo de río es `tide` con probabilidad `tideChance(nivel)`. Si lo es, todas sus columnas son `tide` y comparten la misma `phase`.
3. `phase` es un valor al azar entre 0 y la duración del ciclo.
4. En un carril `jam`, los huecos se calculan con la velocidad de marcha (`speed × JAM_BOOST`), no con `speed`. Así las ventanas para cruzar en marcha duran lo mismo que en un carril normal.
5. `speed` y `dir` siguen siendo los de la spec 01. Las variantes solo cambian cómo se mueve el carril.

### Velocidad de un carril

El motor guarda `clock`, los segundos de juego desde `start()`. No avanza en pausa. La velocidad con signo de cada carril en cada frame es:

| Variante | Velocidad |
| --- | --- |
| `steady` | `dir × speed`, como en la spec 01 |
| `jam` | `dir × speed × JAM_BOOST × jamFactor(clock + phase)` |
| `tide` | `dir × speed × tideFactor(clock + phase)` |

- Todos los elementos de un carril usan esa velocidad, así que los huecos entre ellos no cambian nunca.
- La ardilla sobre una plataforma se mueve con la velocidad de su columna, también durante el giro de la marea.
- Las columnas de un río con marea giran a la vez. En cada momento siguen yendo todas en el mismo sentido, como fija la spec 01.
- En el rozón, `t` usa el valor absoluto de la velocidad actual. Con velocidad 0 no hay rozón. El sentido (se acerca o se aleja) sale del signo de la velocidad actual.
- Un vehículo parado sigue siendo un vehículo: tocarlo es papilla.

### Constantes

| Constante | Valor | Motivo |
| --- | --- | --- |
| `JAM_FROM_LEVEL` | `3` | Los niveles 1 y 2 enseñan lo básico. |
| `JAM_BOOST` | `1,3` | En marcha va más rápido, para que el atasco no sea solo más fácil. |
| `JAM_RUN` | `2` s | En marcha. |
| `JAM_BRAKE` | `0,4` s | Frena de 1 a 0, en línea recta. |
| `JAM_STOP` | `1,2` s | Parado. |
| `JAM_START` | `0,4` s | Arranca de 0 a 1, en línea recta. |
| Ciclo de atasco | `4` s | `JAM_RUN + JAM_BRAKE + JAM_STOP + JAM_START`. |
| `TIDE_FROM_LEVEL` | `4` | Un nivel después del atasco, para no estrenar dos cosas a la vez. |
| `TIDE_FLOW` | `5` s | Fluye en un sentido. |
| `TIDE_TURN` | `1,5` s | Pasa de 1 a −1 (o de −1 a 1) en línea recta. Se para a mitad del giro. |
| Ciclo de marea | `13` s | Flujo, giro, flujo contrario y giro. |

`jamFactor(t)`, con `t` tomado módulo 4:

| `t` (s) | 0–2 | 2–2,4 | 2,4–3,6 | 3,6–4 |
| --- | --- | --- | --- | --- |
| Factor | 1 | de 1 a 0 | 0 | de 0 a 1 |

`tideFactor(t)`, con `t` tomado módulo 13:

| `t` (s) | 0–5 | 5–6,5 | 6,5–11,5 | 11,5–13 |
| --- | --- | --- | --- | --- |
| Factor | 1 | de 1 a −1 | −1 | de −1 a 1 |

Probabilidades, con `n` el nivel:

| Función | Fórmula | Nivel 2 | Nivel 3 | Nivel 4 | Nivel 8 | Nivel 10 y más |
| --- | --- | --- | --- | --- | --- | --- |
| `jamChance(n)` | `0` si `n < 3`; si no, `min(0.15 + 0.05 × (n − 3), 0.4)` | 0 | 0,15 | 0,20 | 0,40 | 0,40 |
| `tideChance(n)` | `0` si `n < 4`; si no, `min(0.2 + 0.05 × (n − 4), 0.5)` | 0 | 0 | 0,20 | 0,40 | 0,50 |

### Colores

| Elemento | Color | Origen |
| --- | --- | --- |
| Tinte del asfalto de un atasco | `#ff3b5c` al 4 % | rojo neón (CASCADA) |
| Luces de freno | `#ff3b5c`, y halo al 35 % | rojo neón (CASCADA) |
| Flechas de la marea | `#00f5ff` al 40 % como máximo | `--cyan` |

### Convenciones

- Las variantes viven en el mapa, que sigue siendo un dato puro generado por `generateLanes()`.
- `jamFactor` y `tideFactor` son funciones puras del tiempo. El motor solo les pasa `clock + phase`.
- El motor sigue sin estado a nivel de módulo: `clock` vive en la instancia y vuelve a 0 en `start()`.
- Sin `shadowBlur` en las luces de freno ni en las flechas, que pueden ser decenas.

---

## Plan de implementación

Antes de escribir código, consultar en `node_modules/next/dist/docs/` lo que se use de Next, como indica AGENTS.md (esta spec no usa APIs nuevas de Next). Usar `/frontend-design` en el paso de las señales (4), como indica CLAUDE.md.

1. **Variantes en el generador.** En `lib/games/por-un-pelo/lanes.ts`, añadir `LaneVariant`, `variant` y `phase` en `Lane`, las constantes, `jamFactor()`, `tideFactor()`, `jamChance()` y `tideChance()`. `generateLanes()` asigna las variantes y las fases con las reglas de «Mapa», y calcula los huecos de los atascos con la velocidad de marcha. El motor todavía no usa las variantes. Verificación: `npm run lint` pasa, y un script desechable con Node comprueba que:
   - En 10 000 mapas de los niveles 1 y 2 no hay ningún `jam`, y en los de los niveles 1 a 3 no hay ningún `tide`.
   - En los niveles 3, 4, 8 y 10, la proporción de carriles `jam` y de tramos `tide` queda a menos de 3 puntos de la tabla.
   - Todas las columnas de un tramo `tide` tienen la misma `phase`.
   - Ningún hueco de un carril `jam` es menor que `max(ROAD_GAP_MIN, speed × JAM_BOOST × GAP_TIME_MIN)`.
   - `jamFactor` vale 1, 1, 0,5, 0, 0, 0,5 y 1 en 0, 2, 2,2, 2,4, 3,6, 3,8 y 4 s, y `tideFactor` vale 1, 1, 0, −1, −1, 0 y 1 en 0, 5, 5,75, 6,5, 11,5, 12,25 y 13 s.
2. **Atascos en el motor.** En `lib/games/por-un-pelo/engine.ts`, añadir `clock` y mover los carriles `jam` con su velocidad de la tabla «Velocidad de un carril». Calcular el `t` de los rozones con la velocidad actual. Dibujar provisionalmente las luces de freno encendidas entre 2 y 3,6 s del ciclo. Verificación en el navegador, desde el NIVEL 03: hay carriles que se paran cada 4 s con todos sus vehículos a la vez, y cruzar delante de un vehículo parado no da rozón.
3. **Mareas en el motor.** Mover las columnas `tide` con su velocidad de la tabla. La ardilla sobre una plataforma se mueve con esa velocidad. Verificación en el navegador, desde el NIVEL 04: hay ríos que frenan, se paran y fluyen al revés cada 6,5 s, con todas sus columnas a la vez. La ardilla subida a una balsa cambia de sentido con ellos.
4. **Señales.** Con los colores de la tabla:
   - Asfalto de los carriles `jam` con el tinte rojo, siempre, para que se reconozcan antes de que frenen.
   - Luces de freno: los pilotos pasan de radio 3 a radio 5 y llevan un halo de radio 7 al 35 % mientras el carril frena o está parado.
   - En cada columna `tide`, tres flechas en `y = 150`, `300` y `450` que apuntan en el sentido de la corriente. Su opacidad sigue a `|tideFactor|`: desaparecen cuando el río se para.
   - Las ondas del agua de la spec 01 se desplazan cada frame con la velocidad actual de su columna, así que también frenan y se invierten.
   - Ajustar con `/frontend-design` hasta que atascos y mareas se reconozcan en escritorio y a 375 px.
   - Verificación: en pantalla, con los colores de la spec.
5. **Cierre.** Ejecutar `npm run build` y `npm run lint`. Guardar una partida y comprobar con `execute_sql` que entra exactamente una fila con `game_id = 'por-un-pelo'` y `user_id` nulo. Comprobar que aparece en la ficha y en `/salon-de-la-fama?juego=por-un-pelo`. Borrar después las filas de prueba y recorrer los criterios de aceptación en escritorio y a 375 px, con emulación táctil.

---

## Criterios de aceptación

**Catálogo**

- [ ] `npm run build` y `npm run lint` terminan sin errores.
- [ ] La ficha de POR UN PELO no cambia: título, textos, ARCADE, magenta y portada `cover-por-un-pelo`.
- [ ] `app/globals.css` no cambia.

**Atascos**

- [ ] En los niveles 01 y 02 no hay atascos: todos los vehículos van siempre a la misma velocidad.
- [ ] Desde el NIVEL 03 aparecen carriles de atasco, con el asfalto teñido de rojo.
- [ ] Un carril de atasco circula 2 s, frena en 0,4 s, se para 1,2 s, arranca en 0,4 s y vuelve a empezar cada 4 s.
- [ ] Todos los vehículos de un carril de atasco frenan y arrancan a la vez, y las distancias entre ellos no cambian.
- [ ] Cada carril de atasco tiene su propia fase: con varios atascos en pantalla, no empiezan a frenar todos en el mismo instante.
- [ ] Mientras el carril frena o está parado, los pilotos de sus vehículos se encienden con su halo.
- [ ] Tocar un vehículo parado también deja a la ardilla hecha papilla.
- [ ] Un vehículo parado no da rozón. En marcha da rozón igual que en la spec 01.

**Mareas**

- [ ] En los niveles 01 a 03 no hay mareas.
- [ ] Desde el NIVEL 04 aparecen ríos con marea, con flechas en el agua.
- [ ] Un río con marea fluye 5 s, gira en 1,5 s (frena, se para y acelera al revés), fluye 5 s al revés y vuelve a girar: un ciclo de 13 s.
- [ ] Todas las columnas de un mismo río giran a la vez y nunca van en sentidos distintos.
- [ ] Las flechas apuntan en el sentido de la corriente y se desvanecen cuando el río se para.
- [ ] La ardilla subida a una balsa se mueve con la corriente, también durante el giro. La corriente puede sacarla por cualquiera de los dos bordes.

**Sin cambios**

- [ ] La columna nueva, el rozón y la travesía suman lo mismo que en la spec 01.
- [ ] Controles, vidas, nivel, barrido, pausa, FIN y JUGAR DE NUEVO funcionan igual que en la spec 01.
- [ ] Tras 30 segundos en pausa, atascos y mareas continúan desde la misma fase de su ciclo.
- [ ] JUGAR DE NUEVO vuelve a empezar los ciclos desde `clock = 0`, con un mapa del NIVEL 01 sin atascos ni mareas.
- [ ] El juego no reproduce sonidos ni carga imágenes.

**Tablero de puntuaciones**

- [ ] GUARDAR PUNTUACIÓN sigue insertando exactamente una fila en `scores` con `game_id = 'por-un-pelo'` y `user_id` nulo, y muestra «▸ PUNTUACIÓN GUARDADA_».
- [ ] La puntuación guardada aparece sin recompilar en `/juegos/por-un-pelo` y en `/salon-de-la-fama?juego=por-un-pelo`.
- [ ] Al terminar, no quedan filas de prueba de `por-un-pelo` en `scores`.

---

## Decisiones

- **Sí:** definición automática del agente game-jam a partir del tema «Cruza la carretera y el río sin convertirte en papilla», sin fase de preguntas al usuario.
- **Sí:** atascos y mareas: una novedad para la carretera y otra para el río, las dos mitades del tema.
- **No:** vehículos de emergencia que avisan con luces antes de pasar. El aviso parpadeante antes de un vehículo muy rápido es la firma de los trenes de otro juego comercial del género.
- **No:** plataformas que se hunden, que recuerdan a las tortugas del clásico de referencia.
- **Sí:** un ciclo por carril en los atascos. **No:** un ciclo por vehículo, que cambiaría los huecos y podría montar unos vehículos sobre otros.
- **Sí:** un ciclo por río en las mareas, con todas sus columnas a la vez. Respeta la decisión de la spec 01 de que un río va siempre en un solo sentido.
- **Sí:** desfase al azar por carril y por río, para que no se pare toda la carretera a la vez.
- **Sí:** atasco a 1,3× en marcha, con los huecos calculados a esa velocidad. **No:** la misma velocidad que un carril normal, porque entonces el atasco solo sería más fácil.
- **Sí:** atascos desde el nivel 3 y mareas desde el 4, con probabilidad creciente. **No:** las dos desde el nivel 1, que mezclaría demasiadas cosas en la primera travesía.
- **Sí:** el vehículo parado no da rozón. El rozón premia el riesgo, y pasar delante de un coche parado no lo tiene.
- **Sí:** el rozón usa la velocidad actual del carril. En los carriles normales es la misma regla de la spec 01, porque su velocidad no cambia.
- **Sí:** los ciclos usan el reloj de juego del motor (`clock`), no la hora del sistema. La pausa no adelanta los ciclos.
- **Sí:** asfalto teñido y flechas siempre visibles, para leer los carriles antes de que cambien. **No:** un aviso con cuenta atrás.
- **Sí:** sin cambios en la puntuación ni en `SCORE_LIMITS`. El leaderboard sigue siendo comparable con las partidas de la spec 01. **No:** puntos extra por cruzar un atasco o una marea.
- **Sí:** sin cambios en el catálogo ni en la portada. El texto de la ficha ya habla de carreteras y ríos que cambian.
- **No:** indicadores nuevos en el HUD, que es de la plataforma.
- **Sí:** sin `shadowBlur` en luces de freno ni flechas, como los vehículos de la spec 01.

---

## Riesgos identificados

| Riesgo | Mitigación |
| --- | --- |
| Un atasco parado hace trivial cruzar su carril. | Se acepta: es una ventana de 1,2 s cada 4 s. En marcha va a 1,3×, y parado no da rozones. |
| A 1,3× los huecos de un atasco se quedan cortos. | El generador los calcula con la velocidad de marcha, y el script del paso 1 lo comprueba. |
| La marea arrastra a la ardilla hacia el borde sin que se vea venir. | Las flechas y las ondas frenan durante 0,75 s antes de que la corriente se invierta. |
| Las columnas de un mismo río quedan desfasadas y fluyen en sentidos distintos. | La fase se asigna por tramo, y el script del paso 1 lo comprueba. |
| Tras una pausa larga, los ciclos saltan de golpe. | Los ciclos usan `clock`, que solo avanza con `dt`. |
| El cálculo del rozón divide por una velocidad 0. | Con velocidad 0 no se calcula `t`: no hay rozón. |
| El cambio rompe el guardado de puntuaciones. | El paso 5 guarda una partida y comprueba la fila con `execute_sql`. |

---

## Qué **no** entra en esta spec

- Vehículos de emergencia, trenes, cambios de carril, lanchas, remolinos y plataformas que se hunden.
- Bellotas que recoger, power-ups y vidas extra.
- Pixel art.
- Cambios en la puntuación, la racha, los controles, las vidas o el nivel de la spec 01.
- Cambios en el catálogo, la portada, el HUD o el leaderboard genérico.
- Sonido, pantalla completa y mando.
- El resto de juegos del catálogo.
