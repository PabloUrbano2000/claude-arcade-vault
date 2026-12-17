# SPEC 09 — SERPENTINA, cuarto juego jugable

> **Estado:** Implementado
> **Depende de:** SPEC 05, SPEC 06, SPEC 07
> **Fecha:** 2026-12-16
> **Objetivo:** Crear desde cero el juego de la serpiente que crece al comer núcleos como SERPENTINA, jugable en `/juegos/serpentina/jugar` y con sus puntuaciones en el leaderboard.

---

## Por qué existe esta spec

Hoy `/juegos/serpentina/jugar` muestra PRÓXIMAMENTE, porque `serpentina` no tiene módulo en `lib/games/registry.ts`. Por eso `saveScore` rechaza sus puntuaciones y su leaderboard está siempre vacío.

No hay referencia en `references/started-games/`. El juego se diseña desde cero con las mecánicas del género: una serpiente avanza por una grilla, crece al comer y muere al chocar con la pared o consigo misma. Nombre, textos, portada y aspecto son los de la ficha `serpentina` de la SPEC 06.

Es un juego de una sola partida sin vidas extra, como CASCADA (SPEC 07). No tiene niveles: la dificultad sube porque la serpiente acelera con cada bocado, como dice su ficha.

---

## Alcance

**Dentro:**

*Juego:*

- Motor de SERPENTINA en TypeScript en `lib/games/serpentina/` que implementa `GameModule`.
- Grilla de 40×30 celdas de 20 unidades, que ocupa todo el espacio de 800×600.
- Serpiente de 3 celdas que avanza paso a paso y crece una celda por cada núcleo que come.
- Un núcleo en una celda libre al azar. Aparece otro en cuanto se come el anterior.
- Velocidad de 8 pasos/s que sube 0,25 pasos/s por núcleo, hasta 20 pasos/s.
- Muerte al chocar con el borde de la grilla o con el propio cuerpo.
- Victoria al llenar la grilla.
- Cola de hasta 2 giros y bloqueo de la media vuelta.
- Estética neón con la paleta de Arcade Vault.
- Controles de teclado (flechas) y 4 botones táctiles.
- Registro en `lib/games/registry.ts`, que activa el reproductor en `/juegos/serpentina/jugar`.

*Tablero de puntuaciones:*

- Catálogo: se usa la fila `serpentina` de la SPEC 06 sin cambios. No hay migración.
- Puntuación entera donde más es mejor: 10 puntos por núcleo.
- Guardado de la partida en `public.scores` desde el modal de fin.
- Leaderboard del juego en la ficha (top 10, «Mejor global», «Partidas»), en su tarjeta de `/games` («MEJOR PUNTUACIÓN») y en su pestaña de `/salon-de-la-fama` (podio y top 12), con estado vacío «SÉ EL PRIMERO».

**Fuera de alcance (para specs futuras):**

- Niveles, selector de velocidad, obstáculos o laberintos.
- Vidas extra o reaparecer tras chocar.
- Atravesar los bordes hacia el lado opuesto.
- Núcleos especiales, bonificaciones por tiempo o power-ups.
- Teclas alternativas (WASD) y giros relativos.
- Sonido, pantalla completa y mando.
- Cambios en el código del reproductor, el modal de fin, `saveScore`, `lib/catalog.ts` o las vistas. El tablero de SERPENTINA usa el genérico de la SPEC 06 y aquí se verifica.
- Cambiar el id, el título, los textos o la portada de `serpentina`.
- La entrada «Serpentina» de `lib/home-data.ts`, que sigue simulada.
- Otros juegos del catálogo.
- Tests automatizados.

---

## Modelo de datos

### Catálogo

Sin cambios en `public.games`. Se usa la fila `serpentina` creada en la SPEC 06:

| Columna | Valor |
| --- | --- |
| `title` | `SERPENTINA` |
| `short_description` | Crece sin morder tu propia cola. |
| `long_description` | Una serpiente de luz recorre la grilla buscando núcleos magenta. Cada bocado la alarga y la hace más veloz. Un movimiento en falso y se devora a sí misma. |
| `category` | `ARCADE` |
| `cover` | `cover-snake` |
| `color` | `green` |
| `position` | `3` |

El esquema no cambia, así que `lib/supabase/database.types.ts` no se regenera.

### Módulo

```ts
// lib/games/serpentina/index.ts
export type SerpentinaAction = "up" | "down" | "left" | "right";
export const serpentina: GameModule<SerpentinaAction>;
```

| Acción | Tecla (`code`) | `keyLabel` | `label` | `touchLabel` |
| --- | --- | --- | --- | --- |
| `up` | `ArrowUp` | ↑ | SUBIR | ▲ |
| `down` | `ArrowDown` | ↓ | BAJAR | ▼ |
| `left` | `ArrowLeft` | ← | IZQUIERDA | ◀ |
| `right` | `ArrowRight` | → | DERECHA | ▶ |

- Las 4 acciones actúan una vez por pulsación, al pasar de suelto a pulsado. Mantener una flecha no hace nada más.
- Cada pulsación añade su dirección a una cola de giros de como máximo 2. Con la cola llena, la pulsación se ignora.
- Una dirección se ignora si es la misma o la opuesta a la última de la cola (o a la actual, si la cola está vacía). Así nunca hay media vuelta, ni siquiera con dos giros rápidos dentro del mismo paso.
- En cada paso se saca, como mucho, un giro de la cola.
- No declara `pointer`.
- En `registry.ts` la clave es `serpentina`.

### Estadísticas del HUD

- `score`: 10 puntos por núcleo. El máximo es 11 970 (1 197 núcleos: 1 200 celdas menos las 3 iniciales), muy por debajo de `SCORE_LIMITS.score.max`.
- `lives`: `1` durante la partida y `0` al terminar. El HUD muestra un ♥ y luego «—».
- `level`: `1` fijo.
- `onGameOver`: al chocar con el borde o con el cuerpo, al llenar la grilla o con FIN. Antes siempre se emite `onStats` con `lives: 0` y la puntuación final.

### Constantes

| Constante | Valor | Motivo |
| --- | --- | --- |
| `WIDTH`, `HEIGHT` | `800`, `600` | Espacio lógico del reproductor. |
| `CELL` | `20` unidades | 40×30 celdas llenan el 4:3 sin paneles. |
| `COLS`, `ROWS` | `40`, `30` | |
| `START_LENGTH` | `3` celdas | |
| Posición inicial | Cabeza en `(20, 15)`, cuerpo en `(19, 15)` y `(18, 15)`, hacia la derecha | Centrada, con 19 celdas libres delante. |
| `START_SPEED` | `8` pasos/s | |
| `SPEED_STEP` | `0,25` pasos/s por núcleo | |
| `MAX_SPEED` | `20` pasos/s | Se alcanza a los 48 núcleos. Un paso dura 50 ms, igual que el tope de `dt`. |
| Velocidad | `min(MAX_SPEED, START_SPEED + núcleos × SPEED_STEP)` | |
| `POINTS_PER_CORE` | `10` | |
| `GROWTH` | `1` celda por núcleo | |
| Aparición del núcleo | Uniforme entre las celdas libres | Nunca aparece sobre la serpiente. |
| `TURN_QUEUE` | `2` giros | |

Reglas de un paso:

- El motor acumula `dt` y da un paso cada `1 / velocidad` segundos. Si en un frame caben varios pasos, los da todos.
- La cabeza avanza una celda en la dirección actual, después de sacar un giro de la cola.
- Si la cabeza sale de la grilla, la partida termina.
- Si la cabeza cae sobre el cuerpo, la partida termina. Excepción: la celda de la cola, si la cola se mueve en este paso (no está creciendo).
- Si la cabeza cae sobre el núcleo, suma `POINTS_PER_CORE`, la serpiente crece `GROWTH` y aparece otro núcleo.
- Si no quedan celdas libres para el núcleo, la partida termina (victoria).

### Colores

| Elemento | Color | Origen |
| --- | --- | --- |
| Cuerpo | `#00ff88` | `--green` (color de la ficha) |
| Cabeza | `#9dffd0` | `--green` aclarado |
| Núcleo | `#ff006e` | `--magenta` |
| Cabeza al chocar | `#ff3b5c` | rojo neón (CASCADA) |
| Borde de la grilla | `#00ff88` al 35 % | `--green` |
| Puntos de la grilla | `#8a8fb5` al 15 % | `--ink-dim` |

### Convenciones

- Espacio de juego de 800×600 unidades. La grilla de 40×30 lo ocupa entero. No hay paneles laterales ni indicadores propios en el canvas.
- Coordenadas de celda `(col, row)`, con origen arriba a la izquierda. La celda `(c, r)` se dibuja en `(c × CELL, r × CELL)`.
- La serpiente es una lista de celdas, de la cabeza a la cola.
- Puntos, vidas y nivel solo se ven en el HUD.
- El motor no importa React, no escucha eventos de `window` ni `document`, y no tiene estado a nivel de módulo.
- Todo lo que depende del tiempo usa `dt`, con un tope de 50 ms por frame.

---

## Plan de implementación

Antes de escribir código, consultar en `node_modules/next/dist/docs/` lo que se use de Next, como indica AGENTS.md. Usar `/frontend-design` en el paso visual (5), como indica CLAUDE.md. Implementación de referencia: `lib/games/asteroides/`.

Los pasos van marcados con su bloque. Los dos bloques son obligatorios.

1. **[PUNTUACIONES] Catálogo.** Comprobar con `execute_sql` que existe la fila `serpentina` con los valores de la tabla «Catálogo». No hay migración. Verificación: `/juegos/serpentina` muestra SERPENTINA, sus textos y la portada `cover-snake`, y `/juegos/serpentina/jugar` sigue en PRÓXIMAMENTE.
2. **[JUEGO] Entidades.** Crear `lib/games/serpentina/entities.ts` con `WIDTH`, `HEIGHT`, `CELL`, `COLS`, `ROWS`, las constantes, `COLORS`, el tipo `Direction` con sus vectores, `Snake` (celdas, avance, crecimiento, choque consigo misma, `draw(ctx)`) y `Core` (celda, pulso, `draw(ctx)`). Verificación: `npm run lint` pasa.
3. **[JUEGO] Motor.** Crear `lib/games/serpentina/engine.ts` con `SerpentinaEngine implements GameEngine<SerpentinaAction>`:
   - Estado en la instancia (`idle`, `playing`, `gameover`), serpiente, núcleo, cola de giros, núcleos comidos, puntos y acumulador de pasos.
   - Bucle con `requestAnimationFrame`, `dt` con tope de 50 ms y sin simular el tiempo en pausa (`lastTime = null` al reanudar).
   - Pasos con las reglas de «Constantes»: giros, avance, choques con borde y cuerpo, comer, crecer, acelerar y victoria.
   - `onStats` solo cuando cambian los puntos o las vidas. Al terminar, `onStats` con `lives: 0` y después `onGameOver`, una vez por partida.
   - Al terminar se dibuja el último fotograma y el bucle se detiene.
   - Resolución con `devicePixelRatio` hasta 2. El constructor dibuja el fondo.
   - Verificación: `npm run build` pasa.
4. **[JUEGO] Módulo y registro.** Crear `lib/games/serpentina/index.ts` con los 4 controles y `create()`, y añadir `serpentina` a `MODULES` en `lib/games/registry.ts`. Verificación: `/juegos/serpentina/jugar` muestra el reproductor con ↑, ↓, ←, → y P, y se puede jugar una partida completa con teclado.
5. **[JUEGO] Estética.** Fondo negro con un punto `--ink-dim` al 15 % en cada esquina de celda y un borde de 2 unidades en `--green` al 35 % en el perímetro. Segmentos de 18×18 centrados en su celda (2 unidades de separación), con esquinas redondeadas de 4. Cuerpo en `--green` sin `shadowBlur`. Cabeza en `#9dffd0` con `shadowBlur` y dos ojos de 3×3 en negro, mirando hacia la dirección de avance. Núcleo en `--magenta`: círculo con `shadowBlur` cuyo radio late entre 6 y 8 unidades con un periodo de 0,8 s. Al chocar, la cabeza queda en `#ff3b5c` en el último fotograma. Verificación: en pantalla, con los colores de la spec.
6. **[PUNTUACIONES] Tablero de puntuaciones.** Con el contrato actual no requiere código nuevo: la fila `serpentina` y el módulo registrado activan `saveScore` y el leaderboard. Verificación, pieza por pieza:
   - Sin puntuaciones: la ficha muestra «SÉ EL PRIMERO» y «—» en «Mejor global» y «Partidas». La tarjeta de `/games` muestra «—», y la pestaña del Salón muestra el podio con «---».
   - Guardar una partida desde el modal inserta exactamente una fila con `game_id = 'serpentina'` y `user_id` nulo (`execute_sql`).
   - Sin recompilar, la fila aparece en la tabla de la ficha, en «Mejor global», en «Partidas», en la tarjeta de `/games` y en `/salon-de-la-fama?juego=serpentina`.
   - Guardar con el mismo nombre una marca más baja y otra más alta deja una sola fila en el leaderboard, con la más alta.
7. **Cierre.** Ejecutar `npm run build` y `npm run lint`, borrar las filas de prueba de `scores` con `game_id = 'serpentina'` y recorrer los criterios de aceptación en escritorio y a 375 px, con emulación táctil.

---

## Criterios de aceptación

**Catálogo y rutas**

- [ ] `npm run build` y `npm run lint` terminan sin errores.
- [ ] `/juegos/serpentina/jugar` muestra el reproductor y no PRÓXIMAMENTE.
- [ ] `/games` sigue mostrando 8 tarjetas en el orden de `position`, con SERPENTINA en la tercera.
- [ ] La ficha de SERPENTINA conserva sus textos, su categoría ARCADE, su color verde y la portada `cover-snake`.

**Partida**

- [ ] Al entrar aparecen ↑, ↓, ←, → y P, y la partida no avanza hasta pulsar Espacio, hacer clic o tocar el CRT.
- [ ] Ninguna tecla del juego desplaza la página durante la partida.
- [ ] La serpiente empieza con 3 celdas en el centro de la grilla, avanzando hacia la derecha a 8 pasos/s.
- [ ] Cada flecha gira la serpiente en el siguiente paso. Mantenerla pulsada no hace nada más.
- [ ] Pulsar ← mientras va hacia la derecha no hace nada.
- [ ] Pulsar ↑ y ← muy seguidas mientras va hacia la derecha da los dos giros en dos pasos seguidos, sin chocar consigo misma.
- [ ] Comer un núcleo suma 10 puntos, alarga la serpiente una celda y hace aparecer otro núcleo en una celda libre.
- [ ] El núcleo nunca aparece sobre la serpiente.
- [ ] Con cada núcleo la serpiente va un poco más rápida. A partir de 48 núcleos (480 puntos) va a 20 pasos/s y no acelera más.
- [ ] Avanzar hacia la celda que deja libre la cola en ese mismo paso no termina la partida.
- [ ] Durante la partida el HUD muestra un ♥ y NIVEL 01, que no cambian.
- [ ] Serpiente verde con la cabeza más clara y brillante, núcleo magenta que late y fondo negro con la grilla de puntos.
- [ ] Puntos, vidas y nivel solo se ven en el HUD, no en el canvas.
- [ ] El juego no reproduce sonidos ni carga imágenes.

**Pausa y salida**

- [ ] P congela la partida y muestra «EN PAUSA». P o REANUDAR la continúan.
- [ ] Cambiar de pestaña o de ventana pausa la partida, y volver no la reanuda sola.
- [ ] Tras 30 segundos en pausa, la serpiente continúa desde la misma celda, en la misma dirección y a la misma velocidad.
- [ ] Entrar y salir 5 veces no acelera el juego ni deja errores en consola.

**Fin de partida**

- [ ] Chocar con el borde abre el modal con la puntuación del HUD, la cabeza queda en rojo y el HUD muestra «—» en vidas.
- [ ] Morder el propio cuerpo hace lo mismo.
- [ ] FIN abre el modal con los puntos actuales.
- [ ] JUGAR DE NUEVO empieza otra partida con la serpiente de 3 celdas en el centro, a 8 pasos/s, con 0 puntos, un ♥ y NIVEL 01.

**Tablero de puntuaciones**

- [ ] `public.games` tiene la fila `serpentina` con título SERPENTINA, categoría `ARCADE`, color `green` y portada `cover-snake`.
- [ ] Sin puntuaciones, `/juegos/serpentina` muestra «SÉ EL PRIMERO» y «—» en «Mejor global» y «Partidas», y su tarjeta de `/games` muestra «—».
- [ ] GUARDAR PUNTUACIÓN inserta exactamente una fila en `scores` con `game_id = 'serpentina'` y `user_id` nulo, y muestra «▸ PUNTUACIÓN GUARDADA_».
- [ ] La puntuación guardada aparece sin recompilar en la tabla de `/juegos/serpentina`, en «Mejor global», en «Partidas» y en la tarjeta de `/games`.
- [ ] `/salon-de-la-fama?juego=serpentina` abre la pestaña SERPENTINA con la puntuación en el podio y en la tabla.
- [ ] Con 12 puntuaciones guardadas, la ficha muestra 10 filas y el Salón 12, de mayor a menor.
- [ ] El mismo nombre con dos marcas aparece una sola vez, con la más alta.
- [ ] Al terminar, no quedan filas de prueba de `serpentina` en `scores`.

**Móvil**

- [ ] Con emulación táctil aparecen 4 botones (▲ ▼ ◀ ▶) bajo el CRT. Con ratón no aparecen.
- [ ] Cada toque en un botón da un solo giro, igual que la flecha del teclado.
- [ ] A 375 px no hay desplazamiento horizontal y el CRT mantiene la proporción 4:3.

---

## Decisiones

- **Sí:** usar la ficha `serpentina` sin cambios. **No:** migración de textos. «Núcleos magenta» y «más veloz» describen el juego tal como se diseña aquí.
- **Sí:** juego diseñado desde cero con las mecánicas del género. **No:** copiar el nombre, el arte o el aspecto de un juego comercial concreto.
- **Sí:** adaptar el juego al contrato de la SPEC 05. **No:** ampliar el contrato, porque 4 acciones de una pulsación bastan.
- **Sí:** grilla de 40×30 celdas de 20 que llena el 4:3. **No:** 32×24 de 25, que acorta la partida. **No:** tablero cuadrado de 30×30 con paneles vacíos.
- **Sí:** `lives: 1` durante la partida y `level: 1` fijo, como CASCADA. **No:** 3 vidas. **No:** niveles por ahora, a petición del usuario.
- **Sí:** las paredes matan. **No:** atravesar los bordes hacia el lado opuesto.
- **Sí:** acelerar de 8 a 20 pasos/s (+0,25 por núcleo). **No:** velocidad constante, que dejaría impreciso el texto de la ficha.
- **Sí:** 10 puntos por núcleo. El máximo (11 970) cabe en `SCORE_LIMITS`, así que no cambian ni el esquema Zod ni el CHECK. **No:** puntos según velocidad o longitud.
- **Sí:** flechas con 4 direcciones absolutas y 4 botones táctiles. **No:** WASD, porque el contrato admite un `code` por acción y duplicaría la lista de controles. **No:** giros relativos.
- **Sí:** cola de 2 giros e ignorar la media vuelta comparando con el último giro en cola. Sin cola, dos pulsaciones dentro del mismo paso perderían la primera o permitirían morderse el cuello.
- **Sí:** la celda de la cola que se mueve en ese paso no cuenta como choque.
- **Sí:** llenar la grilla termina la partida como victoria. El modal de fin muestra la puntuación.
- **Sí:** dibujar la cabeza en rojo al chocar, para que se vea dónde terminó la partida. **No:** texto de GAME OVER en el canvas, que pone el reproductor.
- **No:** sonido, pantalla completa y mando. Quedaron fuera en la SPEC 05.

---

## Riesgos identificados

| Riesgo | Mitigación |
| --- | --- |
| A 20 pasos/s un paso dura 50 ms, igual que el tope de `dt`. Con frames lentos se perdería tiempo de juego. | El acumulador da todos los pasos que caben en el frame, así que la velocidad no depende de los FPS. |
| Dos giros pulsados dentro del mismo paso producen una media vuelta y la serpiente se muerde el cuello. | Cola de 2 giros, comprobando cada uno contra el último en cola. |
| Con la serpiente muy larga, buscar una celda libre al azar por reintentos tarda cada vez más. | Elegir el núcleo entre la lista de celdas libres (1 200 como máximo), no por reintentos. |
| `shadowBlur` en cientos de segmentos baja los FPS en móviles. | El brillo va solo en la cabeza y en el núcleo. |
| Una tecla queda «pulsada» si la ventana pierde el foco. | El reproductor suelta todas las acciones al pausar y en `blur`. Las acciones son de una pulsación, así que no hay movimiento continuo que cortar. |
| La puntuación se puede falsificar llamando a `saveScore`. | Se acepta, como en la SPEC 06. El control de trampas va en otra spec. |

---

## Qué **no** entra en esta spec

- Niveles, obstáculos, núcleos especiales y power-ups.
- Vidas extra y bordes que se atraviesan.
- Teclas alternativas y giros relativos.
- Sonido, pantalla completa y mando.
- Cambios en el modal, `saveScore` o el leaderboard genérico.
- Cambiar el id, el título, los textos o la portada de `serpentina`.
- El resto de juegos del catálogo.
