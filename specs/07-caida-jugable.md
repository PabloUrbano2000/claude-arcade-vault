# SPEC 07 — CASCADA, segundo juego jugable

> **Estado:** Implementado
> **Depende de:** SPEC 05, SPEC 06
> **Fecha:** 2026-12-16
> **Objetivo:** Portar el juego de piezas de `references/started-games/03-tetris/` como CASCADA, jugable en `/juegos/caida/jugar` y con sus puntuaciones en el leaderboard.

---

## Por qué existe esta spec

Hoy `/juegos/caida/jugar` muestra PRÓXIMAMENTE, porque `caida` no tiene módulo en `lib/games/registry.ts`. Por eso `saveScore` rechaza sus puntuaciones y su leaderboard está siempre vacío.

El original es un único `game.js` con variables globales. Escucha el teclado en `document`, pinta su propio HUD en el DOM y arranca al cargarse. Su tablero mide 300×600, no 800×600. Además, depende de la repetición de teclas del navegador para mover y bajar las piezas, y el reproductor de la SPEC 05 ignora esa repetición (`e.repeat`).

Esta spec porta el motor a TypeScript dentro del contrato `GameModule` y lo coloca en el espacio de 800×600. También renombra la ficha a CASCADA y verifica el tablero de puntuaciones del juego de punta a punta.

---

## Alcance

**Dentro:**

*Juego:*

- Motor de CASCADA en TypeScript en `lib/games/caida/` que implementa `GameModule`.
- Tablero de 10×20 celdas de 30 unidades, centrado en el espacio de 800×600, con los paneles SIGUIENTE y LÍNEAS dibujados en el canvas.
- Las 8 piezas del original, tuerca incluida, con sorteo uniforme.
- Rotación horaria con los desplazamientos contra la pared del original, bajada rápida, caída instantánea y pieza fantasma.
- Limpieza de líneas, niveles cada 10 líneas y aceleración de la caída con la fórmula del original.
- Repetición de teclas mantenidas dentro del motor para mover y bajar.
- Estética neón con la paleta de Arcade Vault.
- Controles de teclado y 5 botones táctiles.
- Registro en `lib/games/registry.ts`, que activa el reproductor en `/juegos/caida/jugar`.

*Tablero de puntuaciones:*

- Catálogo: se mantiene el id `caida` y una migración cambia su `title` a `CASCADA`. Textos, categoría, color y portada (`cover-tetro`) no cambian.
- «Caída» pasa a «Cascada» en `lib/home-data.ts`.
- Puntuación entera donde más es mejor, con las reglas del original.
- Guardado de la partida en `public.scores` desde el modal de fin.
- Leaderboard del juego en la ficha (top 10, «Mejor global», «Partidas»), en su tarjeta de `/games` («MEJOR PUNTUACIÓN») y en su pestaña de `/salon-de-la-fama` (podio y top 12), con estado vacío «SÉ EL PRIMERO».

**Fuera de alcance (para specs futuras):**

- Tema claro/oscuro del original y su clave `tetris-theme` en `localStorage`.
- Overlay propio de PAUSA y GAME OVER, botón Reiniciar y HUD en el DOM. Los sustituye el reproductor.
- Rotar con X, rotación antihoraria y reserva de pieza.
- Animaciones al limpiar líneas o cualquier mecánica que el original no tenga.
- Sonido, pantalla completa y mando.
- Cambios en el código del reproductor, el modal de fin, `saveScore`, `lib/catalog.ts` o las vistas. El tablero de CASCADA usa el genérico de la SPEC 06 y aquí se verifica.
- Cambiar el id `caida` o su URL.
- Otros juegos del catálogo.
- Tests automatizados.

---

## Modelo de datos

### Catálogo

Migración `supabase/migrations/<YYYYMMDDHHMMSS>_caida_cascada.sql`, con la fecha y hora de su creación:

```sql
update public.games set title = 'CASCADA' where id = 'caida';
```

El resto de la fila `caida` de la SPEC 06 no cambia:

| Columna | Valor |
| --- | --- |
| `short_description` | Encaja las piezas antes de que el techo te aplaste. |
| `long_description` | Piezas geométricas descienden desde la oscuridad. Rótalas, encástralas y limpia líneas para sobrevivir. La velocidad aumenta sin piedad cada 10 líneas. |
| `category` | `PUZZLE` |
| `cover` | `cover-tetro` |
| `color` | `magenta` |
| `position` | `2` |

El esquema no cambia, así que `lib/supabase/database.types.ts` no se regenera.

### Módulo

```ts
// lib/games/caida/index.ts
export type CaidaAction = "left" | "right" | "rotate" | "down" | "drop";
export const caida: GameModule<CaidaAction>;
```

| Acción | Tecla (`code`) | `keyLabel` | `label` | `touchLabel` |
| --- | --- | --- | --- | --- |
| `left` | `ArrowLeft` | ← | MOVER IZQUIERDA | ◀ |
| `right` | `ArrowRight` | → | MOVER DERECHA | ▶ |
| `rotate` | `ArrowUp` | ↑ | ROTAR | ⟳ |
| `down` | `ArrowDown` | ↓ | BAJAR | ▼ |
| `drop` | `Space` | ESPACIO | CAÍDA | ⤓ |

- `rotate` y `drop` actúan una vez por pulsación, al pasar de suelto a pulsado.
- `left` y `right` mueven una columna al pulsar. Si se mantienen 170 ms, mueven una columna cada 50 ms. Si las dos están pulsadas, manda la última que se pulsó.
- `down` baja una fila al pulsar y una fila cada 50 ms mientras se mantiene.

### Estadísticas del HUD

- `score`: suma de líneas, bajada rápida y caída instantánea (ver «Constantes»).
- `lives`: `1` durante la partida y `0` al terminar. El HUD muestra un ♥ y luego «—».
- `level`: `floor(lines / 10) + 1`.
- `onGameOver`: cuando la pieza nueva choca al aparecer, o con el botón FIN. Antes se emite `onStats` con `lives: 0` y la puntuación final.

### Constantes

Valores del original:

| Constante | Valor |
| --- | --- |
| `COLS`, `ROWS` | `10`, `20` |
| `BLOCK` | `30` unidades por celda |
| Piezas | I, O, T, S, Z, J, L y tuerca (anillo de 3×3 con el centro vacío), con las matrices de `PIECES` |
| Sorteo | Uniforme entre las 8 piezas |
| Aparición | `x = floor(COLS / 2) − floor(ancho / 2)`, `y = 0` |
| Desplazamientos al rotar | `[0, −1, 1, −2, 2]` columnas. Si ninguno cabe, la pieza no rota. |
| `LINE_SCORES` | `[0, 100, 300, 500, 800]` × nivel, para 0–4 líneas |
| Bajada rápida | +1 punto por fila. Si la pieza no puede bajar, se fija. |
| Caída instantánea | +2 puntos por fila recorrida, y la pieza se fija |
| Intervalo de caída | `max(100, 1000 − (level − 1) × 90)` ms |
| Acumulador de caída | Vuelve a 0 cada vez que la pieza baja una fila por gravedad |
| Pieza fantasma | Opacidad `0.2` |

Valores nuevos:

| Constante | Valor | Motivo |
| --- | --- | --- |
| `BOARD_X`, `BOARD_Y` | `250`, `0` | Centra el tablero de 300×600 en 800×600 sin escalarlo. |
| `REPEAT_DELAY` | `170` ms | Sustituye la repetición del navegador, que el reproductor ignora. |
| `REPEAT_INTERVAL` | `50` ms | Igual, para mover a los lados. |
| `SOFT_DROP_INTERVAL` | `50` ms | Igual, para bajar con ↓ mantenida. |

### Colores

| Pieza | Color | Origen |
| --- | --- | --- |
| I | `#00f5ff` | `--cyan` |
| O | `#f5ff00` | `--yellow` |
| T | `#ff006e` | `--magenta` |
| S | `#00ff88` | `--green` |
| Z | `#ff3b5c` | rojo neón |
| J | `#4d7cff` | azul neón |
| L | `#ff8200` | naranja de acento (llama de Asteroides) |
| Tuerca | `#e6e9ff` | `--ink` |

### Convenciones

- Espacio de juego de 800×600 unidades. El tablero ocupa `x` 250–550 e `y` 0–600.
- El panel izquierdo (`x` 0–250) muestra SIGUIENTE y la próxima pieza en una caja de 4×4 celdas. El panel derecho (`x` 550–800) muestra LÍNEAS y el total.
- Los textos del canvas usan `monospace`, como el contador `3x` de Asteroides.
- Puntos, vidas y nivel solo se ven en el HUD.
- El motor no importa React, no escucha eventos de `window` y no tiene estado a nivel de módulo.
- Todo lo que depende del tiempo usa `dt`, con un tope de 50 ms por frame.

---

## Plan de implementación

Antes de escribir código, consultar en `node_modules/next/dist/docs/` lo que se use de Next, como indica AGENTS.md. Usar `/frontend-design` en el paso visual (5), como indica CLAUDE.md. Implementación de referencia: `lib/games/asteroides/`.

Los pasos van marcados con su bloque. Los dos bloques son obligatorios.

1. **[PUNTUACIONES] Catálogo.** Crear `supabase/migrations/<YYYYMMDDHHMMSS>_caida_cascada.sql` con el `update` del título. Aplicarla con el MCP, revisar `get_advisors` (seguridad) y comprobar con `execute_sql` que `caida` tiene `title = 'CASCADA'`. Cambiar «Caída» por «Cascada» en `lib/home-data.ts`. Reiniciar `next dev` para invalidar la caché de `getGames()`. Verificación: `/juegos/caida` y `/games` muestran CASCADA con la portada `cover-tetro`, y `/juegos/caida/jugar` sigue en PRÓXIMAMENTE.
2. **[JUEGO] Entidades.** Crear `lib/games/caida/entities.ts` con `WIDTH`, `HEIGHT`, `COLS`, `ROWS`, `BLOCK`, `BOARD_X`, `BOARD_Y`, `PIECES`, `COLORS`, `LINE_SCORES`, el tipo `Piece` (`type`, `shape`, `x`, `y`) y funciones puras para crear el tablero, sortear piezas, rotar y detectar colisiones. Verificación: `npm run lint` pasa.
3. **[JUEGO] Motor.** Crear `lib/games/caida/engine.ts` con `CaidaEngine implements GameEngine<CaidaAction>`:
   - Estado en la instancia (`idle`, `playing`, `gameover`), tablero, pieza actual y siguiente, puntos, líneas y nivel.
   - Bucle con `requestAnimationFrame`, `dt` con tope de 50 ms y sin simular el tiempo en pausa.
   - Caída por gravedad con el acumulador, fijado, limpieza de líneas, puntuación y niveles con las constantes del original.
   - Repetición de `left`, `right` y `down` con `REPEAT_DELAY`, `REPEAT_INTERVAL` y `SOFT_DROP_INTERVAL`. `rotate` y `drop`, una vez por pulsación.
   - `onStats` solo cuando cambian puntos, vidas o nivel. Al terminar, `onStats` con `lives: 0` y después `onGameOver`.
   - Resolución con `devicePixelRatio` hasta 2. El constructor dibuja el fondo.
   - Verificación: `npm run build` pasa.
4. **[JUEGO] Módulo y registro.** Crear `lib/games/caida/index.ts` con los 5 controles y `create()`, y añadir `caida` a `MODULES` en `lib/games/registry.ts`. Verificación: `/juegos/caida/jugar` muestra el reproductor con los controles y se puede jugar una partida completa con teclado.
5. **[JUEGO] Estética.** Bloques con los colores de la tabla, borde con brillo neón y un relleno más tenue. Rejilla tenue del tablero, marco del tablero en magenta y pieza fantasma al 20 %. Paneles SIGUIENTE y LÍNEAS con etiqueta en `--ink-dim` y valor en `--ink`. El brillo con `shadowBlur` va solo en la pieza actual y en la siguiente, no en los bloques fijados. Verificación: en pantalla, con los colores de la spec.
6. **[PUNTUACIONES] Tablero de puntuaciones.** Con el contrato actual no requiere código nuevo: la fila `caida` y el módulo registrado activan `saveScore` y el leaderboard. Verificación, pieza por pieza:
   - Sin puntuaciones: la ficha muestra «SÉ EL PRIMERO» y «—» en «Mejor global» y «Partidas». La tarjeta de `/games` muestra «—», y la pestaña del Salón muestra el podio con «---».
   - Guardar una partida desde el modal inserta exactamente una fila con `game_id = 'caida'` y `user_id` nulo (`execute_sql`).
   - Sin recompilar, la fila aparece en la tabla de la ficha, en «Mejor global», en «Partidas», en la tarjeta de `/games` y en `/salon-de-la-fama?juego=caida`.
   - Guardar con el mismo nombre una marca más baja y otra más alta deja una sola fila en el leaderboard, con la más alta.
7. **Cierre.** Ejecutar `npm run build` y `npm run lint`, borrar las filas de prueba de `scores` con `game_id = 'caida'` y recorrer los criterios de aceptación en escritorio y a 375 px.

---

## Criterios de aceptación

**Catálogo y rutas**

- [x] `npm run build` y `npm run lint` terminan sin errores.
- [x] `/juegos/caida/jugar` muestra el reproductor y no PRÓXIMAMENTE.
- [x] `/games` sigue mostrando 8 tarjetas en el orden de `position`, con CASCADA en la segunda.
- [x] «Caída» no aparece en ninguna pantalla. La ficha, la tarjeta, la pestaña del Salón y el inicio dicen CASCADA o «Cascada».
- [x] La ficha de CASCADA conserva sus textos, su categoría PUZZLE y la portada `cover-tetro`.

**Partida**

- [x] Al entrar aparecen los 5 controles y la partida no avanza hasta pulsar Espacio, hacer clic o tocar el CRT.
- [x] Ninguna tecla del juego desplaza la página durante la partida.
- [x] El tablero de 10×20 está centrado, con SIGUIENTE a la izquierda y LÍNEAS a la derecha.
- [x] SIGUIENTE muestra la pieza que aparece a continuación.
- [x] ← y → mueven la pieza una columna. Mantenidas 170 ms, la mueven una columna cada 50 ms. Nunca atraviesa las paredes ni los bloques.
- [x] ↑ rota la pieza en sentido horario una vez por pulsación. Pegada a la pared, se desplaza hasta 2 columnas para poder rotar, y si no cabe no rota.
- [x] ↓ baja la pieza una fila y suma 1 punto. Mantenida, baja una fila cada 50 ms.
- [x] Espacio deja caer la pieza hasta el fondo, suma 2 puntos por fila recorrida y la fija.
- [x] La pieza fantasma marca dónde caerá la pieza actual.
- [x] Con el nivel 01, limpiar 1, 2, 3 o 4 líneas a la vez suma 100, 300, 500 u 800 puntos. Con el nivel 02 suma el doble.
- [x] Al llegar a 10 líneas, el HUD pasa a NIVEL 02 y la pieza cae cada 910 ms en vez de cada 1000 ms.
- [x] La tuerca aparece entre las piezas y se dibuja en `#e6e9ff`.
- [x] Las piezas I, O, T y S son cyan, amarilla, magenta y verde.
- [x] Durante la partida el HUD muestra un ♥.
- [x] Puntos, vidas y nivel solo se ven en el HUD, no en el canvas.
- [x] No se escribe la clave `tetris-theme` en `localStorage`.

**Pausa y salida**

- [x] P congela la partida y muestra «EN PAUSA». P o REANUDAR la continúan.
- [x] Cambiar de pestaña o de ventana pausa la partida, y volver no la reanuda sola.
- [x] Tras 30 segundos en pausa, la pieza continúa desde la misma posición.
- [x] Mantener ← al pausar no deja la pieza moviéndose al reanudar.
- [x] Entrar y salir 5 veces no acelera el juego ni deja errores en consola.

**Fin de partida**

- [x] Cuando la pieza nueva choca al aparecer, se abre el modal con la puntuación del HUD y el HUD muestra «—» en vidas. FIN hace lo mismo con los puntos actuales.
- [x] JUGAR DE NUEVO empieza otra partida con el tablero vacío, 0 puntos, un ♥ y nivel 01.

**Tablero de puntuaciones**

- [x] `public.games` tiene la fila `caida` con `title = 'CASCADA'`, categoría `PUZZLE`, color `magenta` y portada `cover-tetro`.
- [x] Sin puntuaciones, `/juegos/caida` muestra «SÉ EL PRIMERO» y «—» en «Mejor global» y «Partidas», y su tarjeta de `/games` muestra «—».
- [x] GUARDAR PUNTUACIÓN inserta exactamente una fila en `scores` con `game_id = 'caida'` y `user_id` nulo, y muestra «▸ PUNTUACIÓN GUARDADA_».
- [x] La puntuación guardada aparece sin recompilar en la tabla de `/juegos/caida`, en «Mejor global», en «Partidas» y en la tarjeta de `/games`.
- [x] `/salon-de-la-fama?juego=caida` abre la pestaña CASCADA con la puntuación en el podio y en la tabla.
- [x] Con 12 puntuaciones guardadas, la ficha muestra 10 filas y el Salón 12, de mayor a menor.
- [x] El mismo nombre con dos marcas aparece una sola vez, con la más alta.
- [x] Al terminar, no quedan filas de prueba de `caida` en `scores`.

**Móvil**

- [x] Con emulación táctil aparecen 5 botones bajo el CRT. Con ratón no aparecen.
- [x] Mantener ◀ o ▶ repite el movimiento igual que con el teclado.
- [x] Se puede mantener ▼ y pulsar ◀ al mismo tiempo con dos dedos.
- [x] A 375 px no hay desplazamiento horizontal, los 5 botones caben en una fila y el CRT mantiene la proporción 4:3.

---

## Decisiones

- **Sí:** usar la ficha `caida`. **No:** crear un id nuevo, porque su descripción ya es la de este juego.
- **Sí:** título CASCADA. **No:** TETRIS, que es el nombre de un juego comercial concreto. La plataforma solo usa nombres propios.
- **No:** cambiar el id a `cascada`. Obligaría a actualizar la clave foránea de `scores` y cambiaría la URL. El id no se muestra a los jugadores.
- **Sí:** cambiar «Caída» en `lib/home-data.ts`, como se hizo con «Rocas» en la SPEC 05.
- **Sí:** adaptar el juego al contrato de la SPEC 05. **No:** ampliar el contrato para tener varias teclas por acción, porque rotar con ↑ basta.
- **Sí:** tablero centrado sin escalar y dos paneles laterales. El tablero de 300×600 ocupa justo la altura del espacio de juego.
- **Sí:** LÍNEAS y SIGUIENTE en el canvas, porque el HUD de la plataforma solo tiene puntos, vidas y nivel.
- **Sí:** `lives: 1` durante la partida. Indica que hay una sola partida, que termina al llenarse el tablero.
- **Sí:** conservar la tuerca, porque es parte del juego del usuario y lo diferencia del clásico.
- **Sí:** repetición de teclas dentro del motor. **No:** un paso por pulsación, que obliga a pulsar muchas veces y es incómodo en táctil.
- **Sí:** puntuación del original. Cabe de sobra en `SCORE_LIMITS`, así que no se cambian ni el esquema Zod ni el CHECK.
- **Sí:** paleta neón ampliada a 8 colores. **No:** repetir los 4 colores base, porque dos piezas compartirían color.
- **No:** tema claro, overlay propio ni botón Reiniciar. El reproductor ya los cubre y la plataforma solo tiene tema oscuro.
- **No:** animación al limpiar líneas. El original no la tiene.
- **Sí:** mantener la bajada rápida que fija la pieza al tocar fondo, como el original.

---

## Riesgos identificados

| Riesgo | Mitigación |
| --- | --- |
| `getGames()` usa `cacheLife("hours")`, así que la web puede seguir mostrando CAÍDA tras la migración. | Reiniciar `next dev`. En producción, el despliegue compila con el catálogo nuevo. |
| `shadowBlur` en hasta 200 bloques por frame puede bajar los FPS en móviles. | El brillo va solo en la pieza actual y en la siguiente. Los bloques fijados se dibujan sin `shadowBlur`. |
| Con ↓ mantenida, cada pieza nueva baja de inmediato y se fija al tocar fondo, como en el original. | Se acepta: es el comportamiento original. Soltar ↓ lo detiene. |
| Una tecla de movimiento queda «pulsada» si la ventana pierde el foco. | El reproductor suelta todas las acciones al pausar y en `blur`. El motor reinicia sus temporizadores de repetición al soltar. |
| El original no reinicia el acumulador de caída al aparecer una pieza, así que a veces la pieza nueva baja antes de tiempo. | Se acepta para conservar el ritmo del original. |
| La puntuación se puede falsificar llamando a `saveScore`. | Se acepta, como en la SPEC 06. El control de trampas va en otra spec. |

---

## Qué **no** entra en esta spec

- Tema claro, overlay y HUD propios del original.
- Rotar con X, rotación antihoraria, reserva de pieza y animaciones nuevas.
- Sonido, pantalla completa y mando.
- Cambios en el reproductor, el modal, `saveScore` o el leaderboard genérico.
- Cambiar el id `caida`.
- Arkanoid y el resto de juegos del catálogo.
