# Plantilla de la spec de un juego

Forma que sigue `/add-game` al escribir `specs/NN-<id>-jugable.md`. Aplica también las reglas del skill `/spec` (`.agents/skills/spec/SKILL.md` y `template.md`), que se leen antes de crear el archivo. **No es texto para copiar tal cual:** rellena cada `<…>`, quita lo que no aplique y no dejes TODOs.

Los pasos y criterios marcados como **fijos** van siempre, adaptando solo los nombres. Los demás dependen del juego.

**Requisito:** el plan tiene siempre los dos bloques, `[JUEGO]` y `[PUNTUACIONES]`, y los criterios incluyen la sección «Tablero de puntuaciones» completa. Ninguno se quita ni se aplaza a otra spec.

**Requisito (SPEC 11):** el juego sale con sus tres skins, CLÁSICO (por defecto), NEÓN y RETRO, desde esta primera spec: alcance, tabla «Colores» con una columna por skin, paso de estética y criterios «Skins». Las reglas están en la sección «Skins (obligatorio)» de `integration.md`.

---

```markdown
# SPEC NN — <TÍTULO>, <frase corta: p. ej. «segundo juego jugable»>

> **Estado:** Borrador
> **Depende de:** SPEC 05, SPEC 06
> **Fecha:** <fecha del contexto de la sesión>
> **Objetivo:** <Una frase: portar/crear <juego> y hacerlo jugable en `/juegos/<id>/jugar`, con sus puntuaciones en el leaderboard.>

---

## Por qué existe esta spec

<Estado actual: `/juegos/<id>/jugar` muestra PRÓXIMAMENTE (o el id no existe). Origen: `references/started-games/<carpeta>/` y cómo está hecho (globales, listeners, tamaño de canvas…), o juego nuevo diseñado desde cero. Qué hay que adaptar para que encaje en el reproductor de la SPEC 05.>

---

## Alcance

**Dentro:**

*Juego:*

- Motor de <juego> en TypeScript en `lib/games/<id>/` que implementa `GameModule`.
- <Mecánicas que entran, con sus números: vidas, niveles, puntuación, power-ups…>
- <Adaptación al espacio 800×600.>
- Estética neón con la paleta de Arcade Vault.
- Tres skins en `lib/games/<id>/skins.ts`: CLÁSICO (por defecto, la estética de arriba), NEÓN (<efecto de luz propio: estela, destello o pulso>) y RETRO (fósforo <verde/ámbar>, <cómo se distinguen las entidades: brillo, forma o patrón>).
- Controles de teclado y lugar de cada control en el mando táctil (SPEC 16).
- Registro en `lib/games/registry.ts`, que activa el reproductor en `/juegos/<id>/jugar`.

*Tablero de puntuaciones:*

- <Catálogo: id `<id>` existente / nuevo, cambios de textos y portada.>
- Puntuación entera donde más es mejor: <regla de puntos>.
- Guardado de la partida en `public.scores` desde el modal de fin.
- Leaderboard del juego en la ficha (top 10, «Mejor global», «Partidas»), en su tarjeta de `/games` («MEJOR PUNTUACIÓN») y en su pestaña de `/salon-de-la-fama` (podio y top 12), con estado vacío «SÉ EL PRIMERO».

**Fuera de alcance (para specs futuras):**

- <Lo que el original tiene y no entra: sonido, sprites, selector de nivel, temas, récords locales…>
- Skins más allá de las tres obligatorias, y cambiar la skin durante la partida.
- Cambios en el código del reproductor, el modal de fin, `saveScore`, `lib/catalog.ts` o las vistas: el tablero del juego usa el genérico de la SPEC 06 y aquí se verifica. <Quitar esta línea si se amplía el contrato o el tablero.>
- Otros juegos del catálogo.
- Tests automatizados.

---

## Modelo de datos

### Catálogo

<Si el id existe y no cambia nada: «Sin cambios en `public.games`: se usa la fila `<id>` creada en la SPEC 06.»>
<Si cambia o es nuevo: la fila completa con columnas de `public.games` y el nombre de la migración `supabase/migrations/<YYYYMMDDHHMMSS>_<id>_jugable.sql`.>

### Módulo

\`\`\`ts
// lib/games/<id>/index.ts
export type <Id>Action = "<acción>" | "<acción>";
export const <idCamel>: GameModule<<Id>Action>; // skins: <ID>_SKINS (skins.ts)
\`\`\`

| Acción | Tecla (`code`) | `keyLabel` | `label` | `touchLabel` | `touch` |
| --- | --- | --- | --- | --- | --- |
| `<acción>` | `<ArrowLeft>` | <←> | <MOVER IZQUIERDA> | <◀> | `<{ dpad: "left" }>` |

<Si necesita diagonales en la cruceta: `dpadDiagonals: true` y por qué.>

### Estadísticas del HUD

- `score`: <cómo se suma: puntos por acción>.
- `lives`: <vidas iniciales, o `1` si el juego no tiene vidas>.
- `level`: <cuándo sube, o `1` fijo>.
- `onGameOver`: <qué lo dispara: última vida, tablero lleno, victoria final, FIN>.

### Constantes

<Tabla o lista con los valores del original (velocidades, tamaños, tiempos, puntos). Señalar los que cambian para encajar en 800×600 y por qué.>

### Colores

Paletas de `lib/games/<id>/skins.ts` (`<Id>Palette`, las mismas claves en las tres). CLÁSICO dice la variable CSS de origen.

| Clave | CLÁSICO | NEÓN | RETRO |
| --- | --- | --- | --- |
| `background` | `#000` | <fondo> | <tono más oscuro del fósforo> |
| `<entidad>` | `<color>` (`--cyan`) | <más saturado> | <nivel de brillo> |
| `<entidad>Glow` | `<n>` | <como mucho 2 × CLÁSICO> | `0` |
| <efectos: estela, destello, patrón, forma…> | <ninguno> | <el de NEÓN> | <el de RETRO> |

### Convenciones

- Espacio de juego de 800×600 unidades. <Dónde va el tablero y los paneles.>
- El motor no importa React, no escucha eventos de `window` y no tiene estado a nivel de módulo.
- Todo lo que depende del tiempo usa `dt`, con un tope de 50 ms por frame.

---

## Plan de implementación

Antes de escribir código, consultar en `node_modules/next/dist/docs/` lo que se use de Next, como indica AGENTS.md. Usar `/frontend-design` en los pasos visuales (<números>), como indica CLAUDE.md. Implementación de referencia: `lib/games/asteroides/`.

Los pasos van marcados con su bloque. Los dos bloques son obligatorios.

1. **[PUNTUACIONES] Catálogo.** <Crear la migración y aplicarla con el MCP, revisar `get_advisors` y comprobar con `execute_sql`. Añadir `.cover-<id>` en `app/globals.css`. / O bien: confirmar que la fila `<id>` existe y no hay cambios.> Verificación: `/juegos/<id>` muestra <título, textos y portada> y `/juegos/<id>/jugar` sigue en PRÓXIMAMENTE.
2. **[JUEGO] Entidades y paletas.** Crear `lib/games/<id>/skins.ts` con `<ID>_SKINS` y `PALETTES` (tabla «Colores»), y `lib/games/<id>/entities.ts` con <entidades>, `WIDTH`, `HEIGHT` y las constantes; las entidades dibujan con `draw(ctx, palette)`. Verificación: `npm run lint` pasa.
3. **[JUEGO] Motor.** Crear `lib/games/<id>/engine.ts` con `<Id>Engine implements GameEngine<<Id>Action>`: estado en la instancia, bucle con `dt`, <colisiones/reglas>, niveles, `onStats` solo al cambiar y `onStats` final antes de `onGameOver`. Resolución con `devicePixelRatio` hasta 2. Sin puntos, vidas ni nivel en el canvas. Paleta activa y `setSkin(id)`, que redibuja si el bucle está parado; el constructor dibuja una vista previa. Verificación: `npm run build` pasa.
4. **[JUEGO] Módulo y registro.** Crear `lib/games/<id>/index.ts` con los controles, `skins` y `create()`, y añadirlo a `MODULES` en `lib/games/registry.ts`. Verificación: `/juegos/<id>/jugar` muestra el reproductor con los controles y el selector ASPECTO, y se puede jugar una partida completa con teclado.
5. **[JUEGO] Estética y skins.** <Colores por entidad, brillo neón, paneles del canvas. Efectos de NEÓN y de RETRO.> Verificación: una captura por skin en partida, con los colores de la tabla «Colores», y `grep -nE "#[0-9a-fA-F]{3,8}\b|rgba?\(|hsla?\(" lib/games/<id>` solo encuentra `skins.ts`.
6. **[PUNTUACIONES] Tablero de puntuaciones.** Con el contrato actual no requiere código nuevo: la fila en `games` y el módulo registrado activan `saveScore` y el leaderboard. <Si se amplía el tablero, describir aquí los cambios.> Verificación, pieza por pieza:
   - Sin puntuaciones: la ficha muestra «SÉ EL PRIMERO» y «—» en «Mejor global» y «Partidas», la tarjeta de `/games` muestra «—» y la pestaña del Salón muestra el podio con «---».
   - Guardar una partida desde el modal inserta exactamente una fila con `game_id = '<id>'` y `user_id` nulo (`execute_sql`).
   - Sin recompilar, la fila aparece en la tabla de la ficha, en «Mejor global», en «Partidas», en la tarjeta de `/games` y en `/salon-de-la-fama?juego=<id>`.
   - Guardar con el mismo nombre una marca más baja y otra más alta deja una sola fila en el leaderboard, con la más alta.
7. **Cierre.** Ejecutar `npm run build` y `npm run lint`, borrar las filas de prueba de `scores` del juego y recorrer los criterios de aceptación en escritorio y a 375 px.

---

## Criterios de aceptación

**Catálogo y rutas** (fijos)

- [ ] `npm run build` y `npm run lint` terminan sin errores.
- [ ] `/juegos/<id>/jugar` muestra el reproductor y no PRÓXIMAMENTE.
- [ ] `/games` sigue mostrando <N> tarjetas en el orden de `position`.
- [ ] <Si cambian textos o portada: la ficha muestra los nuevos.>

**Partida** (los dos primeros fijos; el resto, del juego)

- [ ] Al entrar aparecen los controles y la partida no avanza hasta pulsar Espacio, hacer clic o tocar el CRT.
- [ ] Ninguna tecla del juego desplaza la página durante la partida.
- [ ] <Criterio verificable por mecánica: «Completar una línea suma 100 puntos y la elimina».>
- [ ] <Cuándo sube el nivel y qué cambia.>
- [ ] Puntos, vidas y nivel solo se ven en el HUD, no en el canvas.
- [ ] <Colores de las entidades principales.>

**Skins** (fijos)

- [ ] La pantalla de inicio muestra ASPECTO con CLÁSICO, NEÓN y RETRO, con CLÁSICO marcada si no hay nada guardado.
- [ ] Elegir una skin redibuja la vista previa y no arranca la partida, y la elección sobrevive a la recarga (`av_skin:<id>`).
- [ ] Una partida en cada skin se ve con los colores de la tabla «Colores» y la consola sin errores.
- [ ] En RETRO, <las entidades que hay que distinguir> se distinguen por brillo, forma o patrón.
- [ ] Puntos, velocidades, colisiones y controles son los mismos en las tres skins.
- [ ] Quitar `retro` de `<ID>_SKINS` o de `PALETTES` hace fallar `npm run build`.

**Pausa y salida** (fijos)

- [ ] P congela la partida y muestra «EN PAUSA»; P o REANUDAR la continúan.
- [ ] Cambiar de pestaña o de ventana pausa la partida, y volver no la reanuda sola.
- [ ] Tras 30 segundos en pausa, todo continúa desde la misma posición.
- [ ] Entrar y salir 5 veces no acelera el juego ni deja errores en consola.

**Fin de partida** (fijos)

- [ ] <Condición de derrota> abre el modal con la puntuación del HUD. FIN hace lo mismo con los puntos actuales.
- [ ] JUGAR DE NUEVO empieza otra partida con 0 puntos y los valores iniciales de vidas y nivel.

**Tablero de puntuaciones** (fijos, obligatorios)

- [ ] `public.games` tiene la fila `<id>` con <título, categoría, color y portada>.
- [ ] Sin puntuaciones, `/juegos/<id>` muestra «SÉ EL PRIMERO» y «—» en «Mejor global» y «Partidas», y su tarjeta de `/games` muestra «—».
- [ ] GUARDAR PUNTUACIÓN inserta exactamente una fila en `scores` con `game_id = '<id>'` y `user_id` nulo, y muestra «▸ PUNTUACIÓN GUARDADA_».
- [ ] La puntuación guardada aparece sin recompilar en la tabla de `/juegos/<id>`, en «Mejor global», en «Partidas» y en la tarjeta de `/games`.
- [ ] `/salon-de-la-fama?juego=<id>` abre la pestaña <TÍTULO> con la puntuación en el podio y en la tabla.
- [ ] Con 12 puntuaciones guardadas, la ficha muestra 10 filas y el Salón 12, de mayor a menor.
- [ ] El mismo nombre con dos marcas aparece una sola vez, con la más alta.
- [ ] <Si el juego puede superar 10 000 000: guardar una puntuación por encima del límite anterior funciona.>
- [ ] Al terminar, no quedan filas de prueba del juego en `scores`.

**Móvil** (fijos)

- [ ] Con emulación táctil, al empezar aparece el mando sobre la pantalla: la cruceta con <brazos activos> y <brazos apagados> apagados, y el rombo con <botones y huecos>. En `ready` y en pausa no está. Con ratón no aparece.
- [ ] <Combinación táctil necesaria, p. ej. mover y disparar a la vez.>
- [ ] A 375 px no hay desplazamiento horizontal y el CRT mantiene la proporción 4:3.

---

## Decisiones

- **Sí:** <id del catálogo>. **No:** <alternativa>; <motivo>.
- **Sí:** adaptar el juego al contrato de la SPEC 05. **No:** <ampliar el contrato / la alternativa considerada>.
- **Sí:** <cómo encaja en 800×600>.
- **Sí:** <significado de vidas y nivel en el HUD>.
- **No:** <cada mecánica del original que queda fuera, con su motivo>.
- **Sí:** estética neón con las formas del original. La jugabilidad no cambia.
- **Sí:** tres skins desde esta spec (SPEC 11). NEÓN con <efecto> y RETRO en <verde/ámbar>, <motivo>. Ninguna cambia la jugabilidad.

---

## Riesgos identificados

| Riesgo | Mitigación |
| --- | --- |
| `getGames()` usa `cacheLife("hours")`: tras la migración, la web puede mostrar el catálogo anterior. | Reiniciar `next dev`. En producción, el despliegue compila con el catálogo nuevo. <Quitar si no hay migración.> |
| <Riesgo propio del juego: rendimiento con muchas entidades, auto-repeat de teclas, colisiones a 120 Hz…> | <Mitigación.> |
| La puntuación se puede falsificar llamando a `saveScore`. | Se acepta, como en la SPEC 06. El control de trampas va en otra spec. |

---

## Qué **no** entra en esta spec

- <Repetir lo más importante de «Fuera de alcance».>
```
