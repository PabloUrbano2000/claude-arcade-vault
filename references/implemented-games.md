# Juegos implementados

Juegos jugables en Arcade Vault: los que tienen módulo en `lib/games/registry.ts`. Los datos salen de Supabase (tabla `games` y vista `game_stats`), consultados el 2026-12-17. Mejor puntuación y partidas cambian con cada partida guardada.

| Posición | Id | Título | Categoría | Color | Portada | Mejor puntuación | Partidas |
| --- | --- | --- | --- | --- | --- | ---: | ---: |
| 1 | `bloque-buster` | BLOQUE BUSTER | ARCADE | cyan | `cover-bricks` | 0 | 0 |
| 2 | `caida` | CASCADA | PUZZLE | magenta | `cover-tetro` | 1268 | 1 |
| 3 | `serpentina` | SERPENTINA | ARCADE | green | `cover-snake` | 330 | 1 |
| 6 | `asteroides` | ASTEROIDES | SHOOTER | yellow | `cover-asteroides` | 2310 | 1 |

## BLOQUE BUSTER

- **Id:** `bloque-buster`
- **Descripción corta:** Rebota la pelota y destruye muros de neón.
- **Descripción larga:** Pilota una nave-paleta y rebota un núcleo de plasma para pulverizar muros de bloques cromáticos. Cada nivel reorganiza la grilla en patrones imposibles. ¿Hasta dónde llegará tu racha?
- **Skins (SPEC 11):** CLÁSICO (`clasico`, por defecto), NEÓN (`neon`) y RETRO (`retro`). Paletas en `lib/games/bloque-buster/skins.ts`.

## CASCADA

- **Id:** `caida`
- **Descripción corta:** Encaja las piezas antes de que el techo te aplaste.
- **Descripción larga:** Piezas geométricas descienden desde la oscuridad. Rótalas, encástralas y limpia líneas para sobrevivir. La velocidad aumenta sin piedad cada 10 líneas.
- **Skins (SPEC 14):** CLÁSICO (`clasico`, por defecto), NEÓN (`neon`) y RETRO (`retro`). Paletas en `lib/games/caida/skins.ts`; los efectos de NEÓN (estela de la caída instantánea y destello de línea) en `lib/games/caida/afterglow.ts`.

## SERPENTINA

- **Id:** `serpentina`
- **Descripción corta:** Crece sin morder tu propia cola.
- **Descripción larga:** Una serpiente de luz recorre la grilla buscando frutas de neón. Cada bocado la alarga y la hace más veloz. Un movimiento en falso y se devora a sí misma.
- **Skins (SPEC 12):** CLÁSICO (`clasico`, por defecto), NEÓN (`neon`) y RETRO (`retro`). Paletas en `lib/games/serpentina/skins.ts`, con los colores de las frutas por parte; las matrices siguen en `fruits.ts`.

## ASTEROIDES

- **Id:** `asteroides`
- **Descripción corta:** Pulveriza asteroides en gravedad cero.
- **Descripción larga:** Tu nave triangular flota en vacío absoluto. Rota, propulsa y dispara para dividir asteroides en fragmentos cada vez más pequeños. Atrapa el núcleo 3x para activar el disparo triple.
- **Skins (SPEC 13):** CLÁSICO (`clasico`, por defecto), NEÓN (`neon`) y RETRO (`retro`). Paletas en `lib/games/asteroides/skins.ts`; la vista previa de la pantalla de inicio está en `lib/games/asteroides/preview.ts`.

## Consulta

```sql
select g.id, g.title, g.short_description, g.long_description, g.category,
       g.cover, g.color, g.position,
       coalesce(s.best, 0) as best, coalesce(s.plays, 0) as plays
from public.games g
left join public.game_stats s on s.game_id = g.id
where g.id in ('asteroides', 'caida', 'bloque-buster', 'serpentina')
order by g.position;
```
