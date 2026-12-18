---
name: add-game
description: Diseña la spec para crear un juego jugable en Arcade Vault junto con su tablero de puntuaciones (motor GameModule, registro, catálogo en Supabase, guardado y leaderboard), partiendo de una carpeta de references/started-games o de una descripción libre. Solo escribe la spec; la implementación se hace con /spec-impl.
disable-model-invocation: true
argument-hint: '<carpeta de references/started-games (p. ej. 03-tetris) o descripción del juego>'
allowed-tools: Read, Glob, Grep, Write, AskUserQuestion, Bash(ls:*), Bash(cat:*), Bash(date:*)
---

# /add-game — Spec para integrar un juego jugable

## Contexto de la sesión

Fecha de hoy (úsala en la cabecera de la spec, nunca la inventes):
!`date +%F`

Specs existentes:
!`ls specs/ 2>/dev/null || echo "No existe la carpeta specs/"`

Juegos de referencia disponibles:
!`ls references/started-games/ 2>/dev/null || echo "No hay juegos de referencia"`

Migraciones (fuente del catálogo `public.games`):
!`ls supabase/migrations/ 2>/dev/null || echo "No hay migraciones"`

Juegos ya jugables:
!`cat lib/games/registry.ts 2>/dev/null || echo "No existe lib/games/registry.ts"`

---

Este skill es una variante especializada de `/spec` para un caso que se repite: **hacer jugable un juego dentro de la plataforma, con sus puntuaciones en Supabase y su leaderboard**. El reproductor, el guardado y el leaderboard ya existen (SPEC 05 y SPEC 06). Cada juego nuevo solo tiene que implementar el contrato `GameModule`, registrarse y existir en la tabla `games`.

**Requisito:** el plan de implementación de toda spec generada contiene siempre dos bloques, los dos obligatorios:

- **Juego:** entidades, motor, controles, estética y registro en `lib/games/registry.ts`.
- **Tablero de puntuaciones:** la fila del juego en `public.games`, el guardado en `public.scores` desde el modal de fin y el leaderboard del juego en la ficha (top 10, «Mejor global», «Partidas»), en su tarjeta («MEJOR PUNTUACIÓN») y en su pestaña de `/salon-de-la-fama` (podio y top 12), con el estado vacío «SÉ EL PRIMERO».

Una spec sin alguno de los dos bloques está incompleta y no se guarda. El detalle de cada bloque está en `integration.md` y en `game-spec-template.md`.

**Aquí no se escribe código.** El resultado es un único archivo `specs/NN-<id>-jugable.md` en estado `Borrador`. El usuario lo revisa, lo pasa a `Aprobado` y lo implementa con `/spec-impl`.

Archivos de este skill (en el mismo directorio que este `SKILL.md`):

- `integration.md`: reglas técnicas que toda spec de juego debe respetar. **Léelo siempre entero antes de preguntar.**
- `game-spec-template.md`: estructura de la spec, con los pasos y criterios fijos ya escritos.

Además depende del skill `/spec` (`.agents/skills/spec/SKILL.md` y `template.md`), que se lee siempre antes de crear el archivo de la spec (Fase 4, paso 0).

Responde en el idioma del prompt inicial. Las specs del repo están en español.

## Fase 1 — Contexto

1. Lee `CLAUDE.md`, `specs/05-asteroides-jugable.md`, `specs/06-catalogo-y-leaderboard-supabase.md` e `integration.md`.
2. Lee el contrato y la implementación de referencia: `lib/games/types.ts`, `lib/games/registry.ts`, `lib/games/asteroides/index.ts`, `lib/games/asteroides/engine.ts` y, por encima, `lib/games/asteroides/entities.ts`.
3. Lee todas las migraciones de `supabase/migrations/` para saber qué ids, títulos, categorías, colores, portadas y `position` tiene hoy el catálogo. Las migraciones son la fuente de verdad; no consultes la base.
4. Si existen specs posteriores a la 06 que hayan tocado juegos, el reproductor o el catálogo, léelas también.
5. Determina el origen con `$ARGUMENTS`:
   - **Referencia.** Si coincide con una carpeta de `references/started-games/` (nombre completo, número o slug: `03-tetris`, `03`, `tetris`), lee su `README.md`, `index.html`, `game.js` y el resto de `.js`. Ignora `.github/`, `.agents/`, `.Claude/`, `specs/` y otros archivos que no sean del juego. Haz el inventario de la sección «Inventario del original» de `integration.md`.
   - **Descripción libre.** Si no coincide con ninguna carpeta, el juego se diseña desde cero con el usuario. Las mecánicas, el nombre y el aspecto deben ser originales (ver «Originalidad» en `integration.md`).
   - **Vacío.** Muestra las carpetas de referencia que aún no son jugables y pide que elija una o describa el juego en una frase.
6. Si el juego ya está en `MODULES` de `lib/games/registry.ts`, dilo y pregunta si se trata de otra cosa (una mejora del juego va con `/spec`, no con este skill).

## Fase 2 — Mapeo al catálogo

Decide, antes de preguntar, qué propuesta vas a llevar al usuario:

- **Id existente.** Compara el juego con las fichas actuales. Ejemplos con el catálogo de SPEC 06: el Tetris de referencia corresponde a `caida`, el Arkanoid a `bloque-buster`. Comprueba si `long_description` y `short_description` describen lo que se va a portar. Si mencionan algo que el juego no tendrá, la spec incluye una migración que actualiza los textos (como ROCAS → ASTEROIDES en SPEC 05).
- **Id nuevo.** Propón `id` (kebab-case, `^[a-z0-9-]+$`), `title` en mayúsculas, textos en español, `category` (`ARCADE`, `PUZZLE`, `SHOOTER`, `VERSUS`), `color` (`cyan`, `magenta`, `yellow`, `green`), clase de portada `cover-<id>` y `position` (la siguiente libre, o la que pida el usuario).

## Fase 3 — Preguntas

Pregunta en bloques de 3 a 5 con `AskUserQuestion`, con 2–4 opciones concretas y tu recomendación primero, marcada como «(Recomendado)». Espera la respuesta de cada bloque.

Cubre siempre:

1. **Catálogo.** El id propuesto (existente o nuevo) y si se actualizan los textos de la ficha.
2. **Encaje en 800×600 (4:3).** Cómo se coloca el juego en el espacio lógico. Ejemplo: un tablero vertical centrado con paneles laterales dibujados en el canvas.
3. **HUD.** Qué significan `lives` y `level` en este juego. Si no tiene vidas, propone `lives: 1` durante la partida.
4. **Controles.** La tabla acción → tecla → etiqueta → símbolo táctil → lugar en el mando táctil (brazo de la cruceta o hueco del rombo, SPEC 16), y si la cruceta necesita diagonales. P está reservada para la pausa y Espacio arranca la partida en `ready`. Si el original usa ratón, cómo se traduce a acciones.
5. **Mecánicas.** Qué entra del original y qué queda fuera (sonido, sprites, selector de nivel, temas claro/oscuro, récords locales, pantalla de victoria…).
6. **Fin de partida.** Qué dispara `onGameOver`: última vida, tablero lleno, victoria final, FIN.
7. **Estética.** Color neón de cada entidad con la paleta del repo.
8. **Puntuación y tablero.** Puntos por acción, si el máximo posible cabe en `SCORE_LIMITS` (10 000 000) y cómo se convierte en un entero donde **más es mejor** (el leaderboard ordena de mayor a menor). Si el original mide tiempo o movimientos (menos es mejor), propone una fórmula de puntos.

Si algo **no cabe en el contrato** de `lib/games/types.ts` ni adaptándolo, explícalo y ofrece dos caminos: simplificar la mecánica o ampliar el contrato como un paso explícito de la spec (con su decisión y su riesgo). Por defecto, adaptar.

Para un juego desde cero, añade un bloque previo sobre la mecánica principal, la condición de derrota, la progresión de niveles y la puntuación.

Deja de preguntar cuando puedas responder sin suponer nada:

1. Qué archivos aparecen o cambian.
2. Cuál es el primer paso ejecutable y cuál el último.
3. Cómo se verifica que el juego está terminado.

## Fase 4 — Escribir y guardar la spec

0. **Antes de crear el archivo, lee el skill `/spec`:** `.agents/skills/spec/SKILL.md` y `.agents/skills/spec/template.md`. Sigue sus reglas de redacción (Fase 3), de guardado (Fase 4), sus «Hard rules» y las reglas globales del documento de `template.md`. `game-spec-template.md` las concreta para un juego; si alguna regla del skill `/spec` choca con este skill, manda este skill solo en lo propio de los juegos (nombre del archivo, secciones fijas, criterios fijos). No ejecutes `/spec`: solo léelo.
1. Escribe la spec completa con `game-spec-template.md`. Rellena todos los `<…>` y quita las líneas que no apliquen (por ejemplo, el paso de migración si el id existe y sus textos ya encajan). No dejes TODOs.
2. Número: el más alto de `specs/` más uno, con dos dígitos. Nombre: `specs/NN-<id>-jugable.md`. Si el archivo ya existe, pregunta.
3. Cabecera: `**Estado:** Borrador`, `**Depende de:** SPEC 05, SPEC 06` (y las posteriores que apliquen; comprueba que existen) y la fecha del contexto de la sesión.
4. Las constantes del juego (velocidades, tamaños, puntos, tiempos) van con los valores del original. Si se cambia alguno para encajar en 800×600, la spec dice el valor nuevo y por qué.
5. **Comprueba los dos bloques obligatorios** antes de guardar: el plan tiene los pasos marcados `[JUEGO]` (entidades, motor, módulo y registro, estética) y `[PUNTUACIONES]` (catálogo y tablero de puntuaciones), y los criterios de aceptación incluyen la sección «Tablero de puntuaciones» completa. Si falta algo, complétalo antes de escribir.
6. Escribe el archivo sin pedir permiso. Después confirma:
   - La ruta del archivo.
   - Que está en `Borrador` y hay que pasarla a `Aprobado` tras revisarla.
   - El siguiente paso: `/spec-impl NN-<id>-jugable`.
7. **Para aquí.** No propongas implementar ni escribas código.

## Reglas

- Nunca escribas código ni toques otro archivo que no sea la spec nueva.
- Nunca crees el archivo de la spec sin haber leído antes `.agents/skills/spec/SKILL.md` y `.agents/skills/spec/template.md` en esta sesión.
- No metas en el alcance lo que SPEC 05 o SPEC 06 dejaron fuera (sonido, pantalla completa, mando, autenticación, control de trampas, realtime…) salvo que el usuario lo pida expresamente. Si lo pide, sugiere que vaya en otra spec.
- Un juego por spec. Si piden dos, propone dos specs.
- El tablero de puntuaciones no es opcional ni se deja «para otra spec»: todo juego jugable sale con su leaderboard funcionando y verificado.
- No reabras decisiones ya tomadas en SPEC 05 o SPEC 06 (un solo HUD, guardado con Server Action, leaderboard por nombre, catálogo en Supabase con `"use cache"`).
- Nunca recrees un juego comercial concreto (nombre, personajes, arte, música, niveles o aspecto), aunque se renombre.
