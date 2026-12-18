# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

@AGENTS.md

## Project

Arcade Vault is an online platform for playing arcade games and competing for the highest score. UI copy, specs and the README are in Spanish; code identifiers and comments are in English.

Development follows **Spec Driven Design** using the `/spec` and `/spec-impl` skills from [Klerith/fernando-skills](https://github.com/Klerith/fernando-skills) (installed under `.agents/skills/`, locked in `skills-lock.json`). New features start from a spec in `specs/NN-slug.md` before implementation (game jam drafts from the `game-jam` agent live apart, in `specs/game-jam/<game-id>/`, outside the `specs/NN` sequence); `specs/.spec-config.yml` controls branch/commit behavior of `/spec-impl`. Read the related earlier specs before changing a feature, and keep "Fuera de alcance" items out unless a new spec covers them.

## Commands

- `npm run dev` — dev server at http://localhost:3000 (Turbopack)
- `npm run build` — production build (also type-checks). Needs `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`: the catalog is read from Supabase while prerendering.
- `npm run start` — serve the production build
- `npm run lint` — ESLint (flat config, `eslint-config-next` core-web-vitals + typescript)

There is no test runner. Verify UI changes in the browser (Playwright MCP is available; its output goes to the gitignored `.playwright-mcp/`). A PostToolUse hook runs `eslint --fix --max-warnings 0` on every edited `.ts/.tsx/.js` file, so lint errors block edits.

## Skills
Usa siempre /frontend-design para los diseños.

## Agents

Project subagents live in `.claude/agents/`.

- **`game-planner`** (`.claude/agents/game-planner.md`): only suggests games. It checks what is playable, the catalog and the platform rules, scores each idea out of 14 (competitiveness, short runs, technical fit, controls, variety, look, cost) and recommends one. It does not design the game (mechanics, controls, scoring, catalog row) or prepare the `/add-game` command: that is `/add-game`'s job. Delegate to it whenever someone asks what game to build next or suggests a game, and tell it what the user decided so it updates the status.
  - **Persistent memory**: only the table in `references/game-suggestions-todo.md` (versioned; the agent has no `memory:` directory). One row per suggestion, the people's and its own (`S-001`…, author `game-planner`): game, category, one-line idea, fit score, reason and status. User decisions go in the status with date and reason.
  - It never writes code or specs: a PreToolUse hook declared in its own frontmatter only lets it write that file.
- **`game-jam`** (`.claude/agents/game-jam.md`): given a theme, designs one original game that fits it and writes at least 2 complete specs, following the `/spec` and `/add-game` rules and the style of SPEC 07–10, in `specs/game-jam/<game-id>/`: `01-<id>-jugable.md` (game + scoreboard, like SPEC 07–09) plus a follow-up `02-<id>-<slug>.md` (like SPEC 10), and an optional `03`. It can't ask questions, so it decides what `/spec` and `/add-game` would ask and records it under «Decisiones». Specs stay in `Borrador`; to implement one, move it to `specs/NN-<id>-jugable.md` (`/spec-impl` only looks in `specs/`) and update the follow-ups' reference to it.
  - It never writes code: a PreToolUse hook declared in its own frontmatter only lets it write `.md` files inside a game folder of `specs/game-jam/`.
- **`skin-designer`** (`.claude/agents/skin-designer.md`): checks that every playable game (in the registry) has at least 3 skins: `clasico` (CLÁSICO, the default and today's look), `neon` (NEÓN) and `retro` (RETRO). When one is missing, it writes the change's spec in `specs/NN-<slug>.md` (state `Aprobado`: the user approved that flow up front) and implements it in the same run, verifying with lint, build and Playwright; the spec ends in `Implementado`. Skins only change how the canvas is drawn, never gameplay or scoring. Delegate to it whenever skins are asked for and after a new game becomes playable.
  - **Persistent memory**: the table in `references/game-with-themes.md` (versioned), one row per playable game and one ✓/✗ column per skin. It only re-audits games missing from the table or with a ✗, unless asked for a full review.
  - It doesn't touch git beyond reading (branches and commits are up to whoever calls it) nor the database. PreToolUse hooks in its frontmatter limit Write/Edit to `lib/games/`, `components/player/`, `app/globals.css`, `specs/NN-*.md`, `/add-game`'s `integration.md` and `game-spec-template.md`, `references/implemented-games.md` and `references/game-with-themes.md`, and block git writes and database CLIs in Bash. It preloads the `frontend-design` skill.
- **`mobile-porter`** (`.claude/agents/mobile-porter.md`): checks that every playable game and page looks and plays well on the web (mouse and keyboard) and on phones (the same site in the phone's browser; there is no native app), and fixes what fails following SPEC 16: the touch gamepad laid over the CRT screen, with the look of `references/gamepad-assets/`. It writes the change's spec in `specs/NN-<slug>.md` and implements it in the same run. Delegate to it whenever the mobile or responsive version is mentioned, after a new game becomes playable, and after changes to the player or `app/globals.css`.
  - Its audit script (headless Chrome at phone, tablet and desktop sizes, with real touches through CDP) is embedded at the end of its own file; screenshots go to `.playwright-mcp/movil/`. Emulation is not a phone: touch changes are confirmed by the user on theirs.
  - **Persistent memory**: the table in `references/game-with-mobile.md` (versioned), one row per game and page, with a web and a mobile ✓/✗ column.
  - PreToolUse hooks in its frontmatter limit Write/Edit to `components/`, `app/globals.css`, the `.tsx` files of `app/`, `lib/games/types.ts`, `lib/games/<id>/index.ts`, `specs/NN-*.md`, `/add-game`'s `integration.md` and `game-spec-template.md` and its table, and block git writes and database CLIs in Bash. It preloads the `frontend-design` skill.

## Architecture

- **Routes** (`app/`): `/` landing, `/games` library, `/juegos/[id]` game detail, `/juegos/[id]/jugar` player, `/salon-de-la-fama` leaderboard, `/about` contact form, `/api/health` Supabase health check. `/login` is linked but not built yet (auth is a future spec).
- **Data layer**: `lib/catalog.ts` is the only place that reads Supabase for pages.
  - `getGames` / `getGame` are `"use cache"` + `cacheLife("hours")` and use `createPublicClient()` (no cookies, allowed inside `"use cache"`).
  - `getGameStats` / `getLeaderboard` are dynamic (`await connection()`) and use the cookie-based server client, so pages must render them inside `<Suspense>`.
  - Errors are logged server-side and rethrown with a generic Spanish message; never surface Supabase's message to the UI. Routes have `error.tsx` boundaries with "REINTENTAR".
- **Supabase clients** (`lib/supabase/`): `server.ts` (per request, cookies), `client.ts` (browser), `public.ts` (no session, for cached reads), `env.ts` (reads env lazily, by literal name). `database.types.ts` is generated: regenerate it with the Supabase MCP after any migration, don't hand-edit.
- **Database** (`supabase/migrations/`): tables `games` and `scores`, views `leaderboard` (best score per name per game) and `game_stats`, RLS (public read, insert only with `user_id is null`). CHECK constraints mirror the Zod schemas (`lib/score-schema.ts`); change both together. Migrations are applied to the remote project through the Supabase MCP (`.mcp.json`).
- **Mutations** are Server Actions that validate with Zod and never throw, returning a typed result instead: `app/juegos/[id]/jugar/actions.ts` (`saveScore`) and `app/about/actions.ts` (`sendContactMessage`, Resend, with honeypot).
- **Games** (`lib/games/`): each game is a framework-agnostic `GameModule` (canvas engine + control list, contract in `lib/games/types.ts`). `components/player/` owns keyboard/touch input, HUD and the game-over modal. On touch screens the player lays a gamepad over the CRT screen while playing (SPEC 16, `components/player/touch-controls.tsx`; since SPEC 17 it looks like the Gamepad MK-II and its symbols are drawn in `touch-symbol.tsx`): a d-pad on the left and a diamond of buttons on the right; each control's required `touch` says where it goes (`{ dpad: arm }` or `{ button: slot }`), and `dpadDiagonals` lets the d-pad press two arms (only `asteroides`). A game that needs the pointer declares the optional `pointer` and implements `setPointer(x, y)` (canvas fractions 0–1, called only while playing; SPEC 08, see `bloque-buster`). Register playable games in `lib/games/registry.ts`; ids not registered show `ComingSoon`. Playable: `asteroides`, `caida` (CASCADA), `bloque-buster` (BLOQUE BUSTER) and `serpentina` (SERPENTINA). Games use only original art drawn on the canvas, never third-party sprites (SPEC 10: SERPENTINA's fruits are pixel matrices in `lib/games/serpentina/fruits.ts`; their colors come from the skin palette, by part). Every game has at least three skins, `clasico` (CLÁSICO, the default), `neon` (NEÓN) and `retro` (RETRO), which only change how the canvas is drawn (SPEC 11–15): the palettes live in `lib/games/<id>/skins.ts`, the engine implements `setSkin(id)`, the start screen shows the ASPECTO selector (`components/player/skin-picker.tsx`) over a preview of the game, and the choice is saved per game in `localStorage` (`av_skin:<gameId>`, `lib/games/skin-storage.ts`). Since SPEC 15 `skins` and `setSkin` are required: a game without its three skins doesn't compile. To add one (ported from `references/started-games/` or designed from scratch; to choose which, ask the `game-planner` agent first), start with `/add-game`: it writes the game's spec (`specs/NN-<id>-jugable.md`, following `/spec`'s rules), whose plan always covers both the game and its scoreboard (catalog row, saving to `scores`, leaderboard on the detail page, card and Salón), and `/spec-impl` implements it. Its integration rules live in `.agents/skills/add-game/integration.md`. In short: implement `GameModule`, add it to the registry, and make sure its id exists in the `games` table.
- **Session** is simulated (`lib/session.ts`, `localStorage` key `av_user`, exposed via `components/session-provider.tsx`). Scores are saved with a free-form player name.
- **Still simulated**: `lib/home-data.ts` (landing stats, recent scores, top players).
- **References** (`references/`): `templates/` holds the JSX/CSS design source the screens were ported from (match it for visual fidelity); `started-games/` holds the standalone games to port; `implemented-games.md` lists the playable games; `game-suggestions-todo.md` is the game suggestions backlog and `game-planner`'s persistent memory; `game-with-themes.md` is the game × skin table and `skin-designer`'s persistent memory. `game-with-mobile.md` is the game × web/mobile table and `mobile-porter`'s persistent memory; `gamepad-assets/` is the visual reference for the touch gamepad. Not part of the app build.

## Stack and conventions

- **Next.js 16.4 App Router**, React 19.3, TypeScript strict. This Next version differs from older releases. Check `node_modules/next/dist/docs/` before using any Next API (see AGENTS.md).
- **`next.config.ts` enables non-default behavior** that shapes how pages must be written:
  - `cacheComponents: true`: Cache Components model (`"use cache"`, dynamic data behind `<Suspense>`). See `01-app/01-getting-started/08-caching.md` and `02-guides/migrating-to-cache-components.md` in the Next docs.
  - `partialPrefetching: true`: see `02-guides/optimizing-prefetching.md`.
  - `experimental.agentFeedback: true`: see `02-guides/ai-agents.md`.
- **Tailwind CSS v4**, loaded through a Turbopack rule (`@tailwindcss/turbopack` loader on `*.css`), not PostCSS. There is no `tailwind.config`. The retro neon theme (dark only) lives in `app/globals.css`: CSS variables in `:root` exposed as utilities via `@theme inline` (`bg-bg-2`, `text-cyan`, `font-pixel`…), plus the `av-*` component classes ported from the templates.
- Fonts come from `next/font/google` in `app/layout.tsx` (Press Start 2P, JetBrains Mono, Courier Prime).
- Secrets (`RESEND_API_KEY`, `SUPABASE_DB_PASSWORD`) are server-only; only the Supabase URL and publishable key may be `NEXT_PUBLIC_`. See `.env.example`.
- Import alias `@/*` maps to the repo root.
- Route typing helpers such as `LayoutProps<"/">` and `PageProps<"/juegos/[id]">` are globally available (generated types in `.next/types`).
