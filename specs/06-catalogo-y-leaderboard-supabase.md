# SPEC 06 — Catálogo y leaderboard en Supabase

> **Estado:** Implementado
> **Depende de:** SPEC 01, SPEC 04, SPEC 05
> **Fecha:** 2026-12-16
> **Objetivo:** Mover el catálogo de juegos y las puntuaciones a Supabase, guardar ahí las partidas desde el modal de fin y mostrar el leaderboard real en la ficha del juego y en `/salon-de-la-fama`.

---

## Por qué existe esta spec

Hoy el catálogo es un array fijo en `lib/data.ts`. Las puntuaciones se guardan solo en el `localStorage` de cada navegador (`av_scores`). La tabla de la ficha, «Mejor global», «Partidas» y «MEJOR PUNTUACIÓN» son datos inventados (`seededScores`, `best`, `plays`). `/salon-de-la-fama` aparece en el nav y en el inicio, pero no existe: da 404.

La `SPEC 04` dejó los clientes de Supabase listos y la base vacía. Esta spec crea las dos primeras tablas y conecta con ellas todas las pantallas que leen el catálogo o las puntuaciones.

Todavía no hay autenticación. Las puntuaciones se guardan con un nombre libre y `user_id` nulo. La columna `user_id` ya existe para que la spec de autenticación pueda vincular las partidas sin migrar datos.

---

## Alcance

**Dentro:**

- Migración `supabase/migrations/` con las tablas `games` y `scores`, las vistas `leaderboard` y `game_stats`, RLS, índices y los 8 juegos actuales. Se aplica al proyecto remoto con el MCP.
- Tipos generados de la base de datos en `lib/supabase/database.types.ts`.
- Capa de lectura en `lib/catalog.ts` (catálogo, estadísticas y leaderboard).
- Inicio, `/games`, `/juegos/[id]` y `/juegos/[id]/jugar` leen el catálogo desde Supabase.
- «MEJOR PUNTUACIÓN» de las tarjetas, «Mejor global» y «Partidas» de la ficha se calculan desde `scores`.
- La tabla «MEJORES PUNTUACIONES» de la ficha muestra el top 10 real.
- Página `/salon-de-la-fama` con el diseño de `references/templates/salon.jsx`: pestañas por juego, podio y top 12 reales.
- Estado vacío arcade cuando un juego no tiene puntuaciones.
- Server Action para guardar la puntuación desde el modal de fin, con validación zod.
- Error arcade con «REINTENTAR» cuando falla la lectura, y «▸ ERROR AL GUARDAR_» cuando falla el guardado.
- Retirada de `av_scores`, `seededScores`, `GAMES`, `best` y `plays` del código.

**Fuera de alcance (para specs futuras):**

- Autenticación, `/login` y vincular `user_id` a las partidas.
- Fila «▸ TU MEJOR MARCA EN <JUEGO>» del Salón de la Fama.
- «ÚLTIMAS PUNTUACIONES», «TOP JUGADORES · HOY» y `HOME_STATS` del inicio. Siguen simulados.
- «Dificultad» de la ficha. Sigue fija.
- Control de trampas, rate limit y validación de la puntuación según el juego.
- Migrar las entradas antiguas de `av_scores`.
- Realtime, paginación del ranking y filtros por fecha (hoy, semana).
- Panel de administración del catálogo.
- Tests automatizados.

---

## Modelo de datos

### Tablas

```sql
-- supabase/migrations/<timestamp>_games_and_scores.sql

create table public.games (
  id               text primary key check (id ~ '^[a-z0-9-]+$'),
  title            text not null,
  short_description text not null,
  long_description  text not null,
  category         text not null check (category in ('ARCADE', 'PUZZLE', 'SHOOTER', 'VERSUS')),
  cover            text not null,
  color            text not null check (color in ('cyan', 'magenta', 'yellow', 'green')),
  position         smallint not null unique,
  created_at       timestamptz not null default now()
);

create table public.scores (
  id          bigint generated always as identity primary key,
  game_id     text not null references public.games (id) on delete cascade,
  player_name text not null check (player_name ~ '^[A-Z0-9_ ]{1,10}$' and player_name = btrim(player_name)),
  score       integer not null check (score between 0 and 10000000),
  user_id     uuid null references auth.users (id) on delete set null,
  created_at  timestamptz not null default now()
);

create index scores_ranking_idx on public.scores (game_id, score desc, created_at asc);
```

La migración inserta los 8 juegos de `lib/data.ts` con su `id`, textos, categoría, portada y color actuales. `position` va de 1 a 8 en el orden actual del array.

### Vistas

```sql
-- Mejor marca de cada nombre por juego. Un empate lo gana quien lo consiguió antes.
create view public.leaderboard with (security_invoker = on) as
select distinct on (game_id, player_name)
  game_id, player_name, score, created_at
from public.scores
order by game_id, player_name, score desc, created_at asc;

-- Estadísticas por juego. Los juegos sin puntuaciones no aparecen.
create view public.game_stats with (security_invoker = on) as
select game_id, max(score) as best, count(*) as plays
from public.scores
group by game_id;
```

### RLS

| Tabla | Operación | Roles | Regla |
| --- | --- | --- | --- |
| `games` | `select` | `anon`, `authenticated` | `true` |
| `scores` | `select` | `anon`, `authenticated` | `true` |
| `scores` | `insert` | `anon`, `authenticated` | `with check (user_id is null)` |

No hay políticas de `update` ni `delete`. Nadie puede modificar ni borrar desde la app.

### Tipos de la app

```ts
// lib/data.ts: se quedan los tipos y CATS. Se eliminan GAMES, PLAYERS, getGame, seededScores y ScoreRow.
export interface Game {
  id: string;
  title: string;
  short: string;   // games.short_description
  long: string;    // games.long_description
  cat: Category;   // games.category
  cover: string;
  color: GameColor;
}

export interface GameStats {
  best: number;    // 0 si no hay puntuaciones
  plays: number;   // número de puntuaciones guardadas
}
```

```ts
// lib/catalog.ts (import "server-only")
export interface LeaderboardRow {
  rank: number;       // 1, 2, 3… calculado en la app
  name: string;       // player_name
  score: number;
  date: string;       // "dd/mm/yyyy"
}

/** "use cache". Ordenado por position. Lanza si falla Supabase. */
export async function getGames(): Promise<Game[]>;
/** "use cache". undefined si el id no existe. */
export async function getGame(id: string): Promise<Game | undefined>;
/** Dinámico. Los juegos sin puntuaciones no tienen clave. */
export async function getGameStats(): Promise<Record<string, GameStats>>;
/** Dinámico. Ordenado por score desc y created_at asc. */
export async function getLeaderboard(gameId: string, limit: number): Promise<LeaderboardRow[]>;
```

```ts
// lib/supabase/public.ts (import "server-only")
/** Cliente sin cookies, para lecturas públicas dentro de "use cache". */
export function createPublicClient(): SupabaseClient<Database>;
```

### Guardado

```ts
// lib/score-schema.ts
export const scoreSchema = z.object({
  gameId: z.string(),                       // además: getGameModule(gameId) !== undefined
  playerName: z.string().regex(/^[A-Z0-9_ ]{1,10}$/), // ya en mayúsculas y sin espacios en los extremos
  score: z.number().int().min(0).max(10_000_000),
});

// app/juegos/[id]/jugar/actions.ts ("use server")
export type SaveScoreResult = { ok: true } | { ok: false; error: "invalid" | "unavailable" };
export async function saveScore(input: unknown): Promise<SaveScoreResult>;
```

### Persistencia retirada

- `av_scores` deja de leerse y de escribirse. Las entradas antiguas quedan en el navegador y se ignoran.
- Se eliminan `SavedScore`, `readScores` y `appendScore` de `lib/session.ts`, y `saveScore` de `components/session-provider.tsx`. `av_user` no cambia.

### Convenciones

- Las columnas de la base van en `snake_case`. `lib/catalog.ts` las traduce a los nombres que ya usan los componentes (`short`, `long`, `cat`).
- `getGames()` y `getGame()` usan `createPublicClient()`, porque `cookies()` no se puede usar dentro de `"use cache"`.
- `getGameStats()` y `getLeaderboard()` no se cachean y se renderizan dentro de `<Suspense>`.
- Los números se muestran con `toLocaleString("es-ES")`. Sin puntuaciones, «Mejor global», «Partidas» y «MEJOR PUNTUACIÓN» muestran «—».

---

## Plan de implementación

Antes de escribir código, consultar en `node_modules/next/dist/docs/` las guías de `"use cache"`, `cacheLife`, `<Suspense>` con Cache Components, `error.tsx`, `searchParams`, `generateStaticParams` y Server Actions, como indica AGENTS.md. Usar `/frontend-design` en los pasos visuales (6, 7 y 8), como indica CLAUDE.md.

1. **Migración.** Crear `supabase/migrations/<timestamp>_games_and_scores.sql` con las tablas, el índice, las vistas, RLS con sus políticas y los 8 juegos. Aplicarla con el MCP. Revisar `get_advisors` (seguridad) y corregir lo que señale. Verificación: `list_tables` muestra `games` con 8 filas y `scores` vacía, y un `insert` con la clave publicable y `user_id` no nulo falla.
2. **Tipos.** Generar `lib/supabase/database.types.ts` con el MCP. Tipar los clientes de `lib/supabase/client.ts` y `server.ts` con `Database`, y crear `lib/supabase/public.ts`. Verificación: `npm run build` pasa.
3. **Capa de lectura.** Crear `lib/catalog.ts` con las cuatro funciones. Quitar de `lib/data.ts` los datos simulados y los campos `best` y `plays`. Verificación: `npm run build` falla solo en los archivos que todavía importan lo eliminado.
4. **Catálogo en las pantallas.** Cambiar inicio, `/games`, `/juegos/[id]` y `/juegos/[id]/jugar` para que usen `getGames()` y `getGame()`. `generateStaticParams` también usa `getGames()`. `Library` y `GameCard` reciben los juegos y las estadísticas por props. Verificación: las 4 pantallas se ven igual que antes, salvo los números.
5. **Estadísticas.** Mostrar `getGameStats()` en «MEJOR PUNTUACIÓN» de las tarjetas y en «Mejor global» y «Partidas» de la ficha, dentro de `<Suspense>`. Verificación: con la base vacía se ve «—».
6. **Error de lectura.** Crear `components/data-error.tsx` con estilo arcade y botón «REINTENTAR», y usarlo en los `error.tsx` de `/games`, `/juegos/[id]` y `/salon-de-la-fama`. Verificación: con una clave inválida, `/games` y `/salon-de-la-fama` muestran el error y no la 404. En la ficha se comprueba con un fallo en las estadísticas o en el leaderboard, porque en `next dev` un fallo del catálogo rompe antes `generateStaticParams`.
7. **Leaderboard de la ficha.** Sustituir `seededScores` por `getLeaderboard(id, 10)` dentro de `<Suspense>`, con los estilos `top1`, `top2` y `top3`. Sin filas, mostrar «SÉ EL PRIMERO» y un botón JUGAR a `/juegos/<id>/jugar`. Verificación: una fila insertada a mano aparece en la ficha al recargar.
8. **Salón de la Fama.** Crear `app/salon-de-la-fama/page.tsx`. La pestaña activa va en `?juego=<id>`; sin parámetro o con un id inexistente se usa el primer juego. Cada pestaña es un `Link`. Podio con los 3 primeros y tabla con `getLeaderboard(id, 12)`. Los puestos vacíos del podio muestran «---». Sin filas, la tabla muestra el estado vacío del paso 7. Botón VOLVER AL VAULT a `/games`. Verificación: cambiar de pestaña cambia la URL y los nombres.
9. **Guardado.** Crear `lib/score-schema.ts` y `app/juegos/[id]/jugar/actions.ts`. La acción valida con zod, rechaza los juegos sin módulo en `lib/games/registry.ts` e inserta con el cliente de servidor sin `user_id`. Registra la causa con `console.error` y nunca devuelve el mensaje de Supabase. Verificación: llamar a la acción con `score: -1` devuelve `invalid` y no inserta nada.
10. **Modal de fin.** `components/player/game-over-modal.tsx` llama a `saveScore`. Mientras guarda, el botón muestra «GUARDANDO…» y está deshabilitado. Si sale bien, muestra «▸ PUNTUACIÓN GUARDADA_» y el botón queda deshabilitado. Si falla, muestra «▸ ERROR AL GUARDAR_» y el botón vuelve a estar activo. Retirar `av_scores` de `lib/session.ts` y de `session-provider.tsx`. Verificación: guardar una partida de Asteroides la muestra en la ficha y en el Salón.
11. **Cierre.** Ejecutar `npm run build` y `npm run lint`, borrar las filas de prueba de `scores` y recorrer los criterios de aceptación en escritorio y a 375 px.

---

## Criterios de aceptación

**Base de datos**

- [ ] `games` tiene 8 filas con los mismos ids, títulos y portadas que antes.
- [ ] `get_advisors` de seguridad no muestra avisos sobre `games`, `scores`, `leaderboard` ni `game_stats`.
- [ ] Con la clave publicable se puede leer `games`, `scores`, `leaderboard` y `game_stats`.
- [ ] Con la clave publicable, un `insert` con `user_id` no nulo, un `update` y un `delete` sobre `scores` fallan.
- [ ] Un `insert` con `player_name = 'abc'`, con `score = -1` o con `game_id = 'no-existe'` falla.
- [ ] Si el mismo nombre guarda 500 y 900 en un juego, `leaderboard` lo muestra una vez, con 900.
- [ ] Si dos nombres empatan, `getLeaderboard` pone primero al que guardó antes.

**Catálogo**

- [ ] `npm run build` y `npm run lint` terminan sin errores.
- [ ] `lib/data.ts` ya no contiene `GAMES`, `seededScores`, `best` ni `plays`.
- [ ] Inicio, `/games` y las 8 fichas muestran los mismos juegos, en el mismo orden y con las mismas portadas que antes.
- [ ] El buscador y los chips de categoría de `/games` siguen funcionando.
- [ ] `/juegos/no-existe` y `/juegos/no-existe/jugar` muestran la 404 arcade.
- [ ] Cambiar el `title` de un juego en Supabase no cambia la web hasta que caduca la caché (es lo esperado con `"use cache"`).

**Leaderboard**

- [ ] Sin puntuaciones, la ficha muestra «SÉ EL PRIMERO» y «—» en «Mejor global» y «Partidas».
- [ ] Con 12 puntuaciones guardadas en un juego, la ficha muestra 10 filas y el Salón 12, ordenadas de mayor a menor.
- [ ] «Mejor global» coincide con la primera fila, y «Partidas» con el número de filas de `scores` de ese juego.
- [ ] La tarjeta de ese juego en `/games` muestra el mismo valor que «Mejor global».
- [ ] La fecha de cada fila tiene el formato `dd/mm/yyyy`.

**Salón de la Fama**

- [ ] `/salon-de-la-fama` muestra 8 pestañas, el podio y la tabla, y el nav marca «Salón de la Fama» como activo.
- [ ] `/salon-de-la-fama?juego=asteroides` abre la pestaña ASTEROIDES, y `?juego=no-existe` abre la primera.
- [ ] Con 2 puntuaciones, el podio muestra 2 puestos con datos y el tercero con «---».
- [ ] La fila «TU MEJOR MARCA» no aparece, con sesión o sin ella.
- [ ] «VER SALÓN →» del inicio lleva al Salón y no a la 404.

**Guardado**

- [ ] Guardar una partida de Asteroides inserta exactamente una fila en `scores` con `user_id` nulo y muestra «▸ PUNTUACIÓN GUARDADA_».
- [ ] Al volver a la ficha, la puntuación aparece en el leaderboard sin recompilar.
- [ ] Un nombre vacío se guarda como «INVITADO».
- [ ] Llamar a la acción con un juego sin módulo (`caida`) devuelve `invalid` y no inserta nada.
- [ ] Con la red cortada, el modal muestra «▸ ERROR AL GUARDAR_» y al restaurarla «GUARDAR PUNTUACIÓN» funciona.
- [ ] Hacer doble clic en GUARDAR PUNTUACIÓN inserta una sola fila.
- [ ] Guardar ya no agrega nada a `av_scores`.

**Errores y móvil**

- [ ] Con una clave inválida, `/games` y `/salon-de-la-fama` muestran el error arcade con «REINTENTAR». Ninguna respuesta incluye el mensaje de Supabase.
- [ ] Si fallan las estadísticas o el leaderboard, `/juegos/asteroides` muestra el error arcade, y «REINTENTAR» recupera la ficha cuando Supabase vuelve a responder.
- [ ] A 375 px, el Salón no tiene desplazamiento horizontal y el podio se apila en una columna.

---

## Decisiones

- **Sí:** tabla `games` como fuente del catálogo. **No:** dejar `lib/data.ts` como fuente y usar la tabla solo para la clave foránea; habría dos catálogos que mantener.
- **Sí:** calcular «Mejor global», «Partidas» y «MEJOR PUNTUACIÓN» desde `scores`. **No:** copiar los valores inventados a columnas fijas.
- **Sí:** «Partidas» cuenta las puntuaciones guardadas, no las partidas jugadas. Contar partidas sin guardar pediría otra tabla.
- **Sí:** columnas `id`, `game_id`, `player_name`, `score`, `user_id` y `created_at`, como pidió el usuario. Se usa `created_at` y no `create_at` por la convención de Supabase.
- **Sí:** `user_id` nulo y opcional. El usuario no quiere exigir autenticación para jugar. RLS solo permite insertar con `user_id` nulo hasta que llegue la autenticación.
- **Sí:** mejor marca por nombre. **No:** todas las partidas, porque un solo jugador podría llenar el top.
- **Sí:** guardar con una Server Action y zod, como en la `SPEC 03`. **No:** insertar desde el cliente de navegador, que deja toda la validación en la base.
- **Sí:** aceptar puntuaciones solo de los juegos con módulo en el registro. Hoy solo Asteroides.
- **Sí:** catálogo con `"use cache"` y leaderboard dinámico dentro de `<Suspense>`. La puntuación recién guardada se ve al instante. **No:** cachear el leaderboard y revalidar al guardar; tiene más piezas que pueden fallar.
- **Sí:** cliente sin cookies (`lib/supabase/public.ts`) para el catálogo, porque `cookies()` no funciona dentro de `"use cache"`.
- **Sí:** vistas `leaderboard` y `game_stats` con `security_invoker`, para que respeten RLS. **No:** funciones RPC; con dos consultas simples no compensan.
- **Sí:** estado vacío arcade. **No:** sembrar puntuaciones falsas, que mezclarían datos inventados con los reales.
- **Sí:** dejar de usar `av_scores`. **No:** guardar también en local ni migrar las entradas antiguas.
- **Sí:** error y botón activo de nuevo si falla el guardado. **No:** respaldo local; contradice retirar `av_scores`.
- **Sí:** pestaña del Salón en `?juego=<id>`, para poder compartir el enlace de un juego.
- **No:** fila «TU MEJOR MARCA» ni actividad real en el inicio. Sin autenticación no hay un usuario fiable; llegan en otra spec.
- **Sí:** migración versionada en `supabase/migrations/` y aplicada con el MCP, como se acordó en la `SPEC 04`.

---

## Riesgos identificados

| Riesgo | Mitigación |
| --- | --- |
| `generateStaticParams` y `getGames()` consultan Supabase al compilar, así que `npm run build` ya no funciona sin las variables. Contradice un criterio de la `SPEC 04`. | Se acepta: el catálogo vive en la base. Las variables deben estar en el entorno de despliegue antes del build. Se deja anotado en `.env.example`. |
| Si Supabase falla al compilar, el build falla. | Es preferible a publicar un catálogo vacío. Se reintenta el despliegue. |
| Las puntuaciones se pueden falsificar llamando a la Server Action o a la API de Supabase con la clave publicable. | Se acepta por ahora. Los CHECK limitan nombre y puntuación. El control de trampas va en otra spec. |
| Cualquiera puede escribir en `scores` sin límite de peticiones. | Se acepta, igual que en `/api/health`. El rate limit queda fuera. |
| Sin autenticación, dos personas con el mismo nombre comparten una sola fila en el ranking. | Se acepta. La spec de autenticación podrá agrupar por `user_id`. |
| `"use cache"` puede mostrar un título antiguo tras editar `games`. | El catálogo casi no cambia. Se usa `cacheLife("hours")`. |
| `getGameStats()` y `getLeaderboard()` fuera de `<Suspense>` rompen el build con `cacheComponents: true`. | Cada lectura dinámica va en su propio `<Suspense>`. El build lo comprueba. |
| En `next dev`, `generateStaticParams` se ejecuta al navegar. Si falla el catálogo, `/juegos/[id]` responde con el 500 de Next y no con `error.tsx`. | Solo ocurre en desarrollo: en producción `generateStaticParams` corre al compilar y el build falla. El error de la ficha se verifica con fallos de estadísticas o leaderboard. |
| `distinct on` recorre todas las filas del juego en cada visita. | Con el índice `scores_ranking_idx` es suficiente para el volumen actual. Si crece, se materializa la vista. |
