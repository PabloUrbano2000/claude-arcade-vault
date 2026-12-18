# Arcade Vault

Plataforma para jugar clásicos arcade en el navegador y competir por la mayor puntuación.

## Estado actual

| Ruta | Qué hay |
| --- | --- |
| `/` | Landing (hero, juegos destacados, features). Las secciones «Últimas puntuaciones» y «Top jugadores» siguen simuladas. |
| `/games` | Biblioteca con filtro por categoría y mejor puntuación real de cada juego. |
| `/juegos/[id]` | Ficha del juego: mejor global, partidas y top 10 reales desde Supabase. |
| `/juegos/[id]/jugar` | Reproductor con teclado y, en móvil, un mando táctil sobre la pantalla (cruceta y botones). Hay cuatro juegos jugables: **ASTEROIDES**, **CASCADA**, **BLOQUE BUSTER** (también con ratón o dedo) y **SERPENTINA**. El resto muestra «PRÓXIMAMENTE». En la pantalla de inicio se elige el aspecto (CLÁSICO, NEÓN o RETRO), que se recuerda por juego. Al terminar, la puntuación se guarda en Supabase. |
| `/salon-de-la-fama` | Leaderboard por juego con podio y top 12. |
| `/about` | Página About con formulario de contacto que envía un correo real con Resend. |
| `/api/health` | Comprueba la conexión con Supabase (`200 ok` / `503 error`). |

Todavía no hay autenticación: la sesión es simulada en `localStorage` y las puntuaciones se guardan con un nombre libre.

## Stack

- [Next.js 16](https://nextjs.org) (App Router, Cache Components) + React 19 + TypeScript
- Tailwind CSS v4 (vía loader de Turbopack, sin `tailwind.config`)
- [Supabase](https://supabase.com) — catálogo de juegos y puntuaciones (Postgres + RLS)
- [Resend](https://resend.com) — envío del formulario de contacto
- [Zod](https://zod.dev) — validación en las Server Actions

## Puesta en marcha

```bash
npm install
cp .env.example .env.local   # y completa los valores
npm run dev                  # http://localhost:3000
```

### Variables de entorno

| Variable | Uso |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | URL del proyecto de Supabase. **Obligatoria también para `npm run build`**: el catálogo se lee al prerenderizar. |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Clave pública (`sb_publishable_...`). Nunca pongas aquí una clave secreta. |
| `RESEND_API_KEY` | API key de Resend (solo servidor). |
| `CONTACT_TO_EMAIL` | Buzón que recibe los mensajes de contacto. |
| `CONTACT_FROM_EMAIL` | Opcional. Por defecto `Arcade Vault <onboarding@resend.dev>`. |
| `SUPABASE_DB_PASSWORD` | Solo para herramientas; la app no la usa. |

### Base de datos

Las migraciones están en `supabase/migrations/`. La primera crea el esquema (tablas `games` y `scores`, vistas `leaderboard` y `game_stats`, políticas RLS) y los 8 juegos iniciales. Las siguientes ajustan fichas del catálogo, como el título de CASCADA o la descripción de SERPENTINA. Aplícalas en orden en tu proyecto de Supabase antes de arrancar la app.

## Scripts

| Comando | Descripción |
| --- | --- |
| `npm run dev` | Servidor de desarrollo con Turbopack |
| `npm run build` | Build de producción (incluye type-check) |
| `npm run start` | Sirve el build de producción |
| `npm run lint` | ESLint |

## Estructura

```
app/                 Rutas (App Router) y Server Actions
components/          Componentes de UI (player/, home/, about/)
lib/
  catalog.ts         Lecturas de Supabase (catálogo, estadísticas, leaderboard)
  games/             Un motor por juego (asteroides/, caida/, bloque-buster/, serpentina/) y el registro de jugables
  supabase/          Clientes de servidor, navegador y público + tipos generados
specs/               Specs de cada funcionalidad (Spec Driven Design)
supabase/migrations/ Migraciones SQL
references/          Plantillas de diseño y juegos de partida (solo referencia)
```

## Spec Driven Design

Cada funcionalidad empieza con una spec en `specs/` antes de implementarse, usando las skills `/spec` y `/spec-impl` de [Klerith/fernando-skills](https://github.com/Klerith/fernando-skills):

```bash
npx skills@latest add Klerith/fernando-skills
```

| Spec | Tema |
| --- | --- |
| 01 | MVP visual de las pantallas |
| 02 | Landing y biblioteca en `/games` |
| 03 | About y contacto con Resend |
| 04 | Conexión con Supabase |
| 05 | Asteroides jugable |
| 06 | Catálogo y leaderboard en Supabase |
| 07 | CASCADA jugable |
| 08 | BLOQUE BUSTER jugable (con entrada de puntero) |
| 09 | SERPENTINA jugable |
| 10 | SERPENTINA: frutas en pixel art |
| 11 | Sistema de skins (CLÁSICO, NEÓN y RETRO) y skins de BLOQUE BUSTER |
| 12 | Skins de SERPENTINA |
| 13 | Skins de ASTEROIDES |
| 14 | Skins de CASCADA |
| 15 | Skins obligatorias para todos los juegos |
| 16 | Mando táctil sobre la pantalla y HUD compacto en el móvil |
| 17 | Mando MK-II y repaso del móvil |

Para añadir un juego, la skill del proyecto `/add-game` escribe su spec (motor, registro, ficha en el catálogo y leaderboard), y `/spec-impl` la implementa. Puede partir de un juego de `references/started-games/` o de una descripción libre.

Para decidir qué juego añadir, el agente `game-planner` (`.claude/agents/game-planner.md`) sugiere juegos, puntúa cómo encajan en la plataforma y recomienda uno. Solo sugiere: el diseño del juego se hace después con `/add-game`. Su memoria persistente es la tabla de `references/game-suggestions-todo.md`, con una fila por sugerencia (las de la gente y las suyas) y su estado, para no repetirse.

Para una game jam, el agente `game-jam` (`.claude/agents/game-jam.md`) recibe un tema, inventa un juego original que encaje con él y escribe al menos dos specs completas en `specs/game-jam/<game-id>/`: la del juego jugable con su tablero de puntuaciones y una de seguimiento. Quedan en `Borrador` para revisarlas; para implementar una, se lleva a `specs/` con su número y se usa `/spec-impl`.

El agente `skin-designer` (`.claude/agents/skin-designer.md`) revisa que cada juego jugable tenga al menos tres skins: CLÁSICO (por defecto, el aspecto de siempre), NEÓN y RETRO. Si a alguno le falta alguna, escribe la spec del cambio en `specs/` y la implementa en la misma pasada, comprobándola con lint, build y el navegador. Las skins solo cambian cómo se dibuja el juego, nunca la jugabilidad ni la puntuación. Su memoria persistente es la tabla de `references/game-with-themes.md`, con una fila por juego y una columna por skin, para no revisar cada vez los juegos que ya las tienen.

El agente `mobile-porter` (`.claude/agents/mobile-porter.md`) revisa que cada juego y cada página se vean y funcionen bien en la web y en el navegador del móvil. Corrige lo que falla siguiendo la SPEC 16, con el mando táctil superpuesto en la pantalla y el aspecto de `references/gamepad-assets/`: escribe la spec del cambio y la implementa en la misma pasada. Su memoria persistente es la tabla de `references/game-with-mobile.md`, con una fila por juego o página y una columna para la web y otra para el móvil.

Los diseños siguen la skill `/frontend-design`.
