# SPEC 15 — Skins obligatorias para todos los juegos

> **Estado:** Implementado
> **Depende de:** SPEC 11, SPEC 12, SPEC 13, SPEC 14
> **Fecha:** 2026-12-17
> **Objetivo:** Hacer obligatorios `skins` y `setSkin` en el contrato de juegos, para que un juego sin sus tres skins no compile.

---

## Por qué existe esta spec

La SPEC 11 dejó `skins` opcional con una variante temporal del contrato, `GameModuleWithoutSkins`, para que los juegos sin skins siguieran compilando. También decidió que la variante se borraría cuando el último juego tuviera skins. Con las SPEC 12 a 14, los cuatro juegos jugables ya tienen CLÁSICO, NEÓN y RETRO. Las SPEC 13 y 14 se hicieron en paralelo y ninguna podía tocar `lib/games/types.ts`, así que la limpieza queda para esta spec.

## Alcance

**Entra:**

- `lib/games/types.ts`:
  - Borrar `GameModuleWithoutSkins`.
  - `skins` obligatorio en `GameModule`.
  - `setSkin` obligatorio en `GameEngine`.
- Borrar `GameModuleWithSkins` y `SkinnableGameEngine`, que ya no distinguen nada. Los cuatro juegos se anotan con `GameModule` y `GameEngine`.
- `components/player/game-player.tsx`: llamar a `setSkin` sin `?.` y mostrar el selector siempre que haya módulo.
- `.agents/skills/add-game/integration.md` y `game-spec-template.md`: el contrato y los ejemplos usan `GameModule` y `GameEngine`.

**Fuera de alcance (para specs futuras):**

- Cualquier cambio de aspecto o de jugabilidad en los juegos.
- Cambiar el selector, el guardado o las paletas.
- Skins más allá de las tres obligatorias.
- El criterio táctil pendiente de la SPEC 11, que necesita un móvil real.

## Modelo de datos

```ts
// lib/games/types.ts (solo lo que cambia)
export interface GameEngine<Action extends string = string> {
  // …start, pause, resume, finish, setInput, destroy, setPointer? (sin cambios)
  setSkin(skin: string): void; // obligatorio
}

export interface GameModule<Action extends string = string> {
  controls: GameControl<Action>[];
  pointer?: GamePointer;
  skins: GameSkins; // obligatorio: clasico, neon y retro
  create(canvas: HTMLCanvasElement, callbacks: GameCallbacks): GameEngine<Action>;
}
```

`RequiredSkinId`, `DEFAULT_SKIN` y `GameSkins` no cambian.

`GamePlayer` sigue pudiendo no tener módulo, cuando el id no está en el registro. Por eso `useGameSkin` sigue aceptando `skins` indefinido y devuelve CLÁSICO en ese caso.

## Plan de implementación

1. **Contrato.** En `lib/games/types.ts`, dejar `GameModule` y `GameEngine` como en el modelo de datos y borrar `GameModuleWithoutSkins`, `GameModuleWithSkins` y `SkinnableGameEngine`. Verificación: `npm run build` falla solo en los archivos que aún usan los nombres borrados.
2. **Juegos.** En los `index.ts` y `engine.ts` de `asteroides`, `bloque-buster`, `caida` y `serpentina`, cambiar `GameModuleWithSkins` por `GameModule` y `SkinnableGameEngine` por `GameEngine`. Verificación: `npm run build` pasa.
3. **Reproductor.** En `game-player.tsx`, `setSkin(skin)` sin `?.` y el selector condicionado al módulo, no a `skins`. Verificación: `npm run lint` y `npm run build` pasan.
4. **Reglas para juegos nuevos.** Actualizar el contrato y los ejemplos de `integration.md` y `game-spec-template.md`. Verificación: ninguno de los dos nombra los tipos borrados.

## Criterios de aceptación

- [x] `grep -rn "GameModuleWithoutSkins\|GameModuleWithSkins\|SkinnableGameEngine"` no encuentra nada en `lib/`, `components/`, `app/` ni `.agents/skills/add-game/`.
- [x] Un `GameModule` sin `skins` no compila.
- [x] Un `GameModule` al que le falta `retro` en `skins` no compila.
- [x] Un motor sin `setSkin` no compila.
- [x] `npm run lint` y `npm run build` pasan sin errores ni avisos.
- [x] Los cuatro juegos (`/juegos/<id>/jugar`) muestran el selector ASPECTO con CLÁSICO, NEÓN y RETRO, sin errores en la consola.
- [x] Ningún archivo de `lib/games/<id>/` cambia, salvo los `index.ts` y `engine.ts` en sus anotaciones de tipo.

## Decisiones

- **Sí:** spec escrita e implementada por el agente principal, después de que el usuario aprobara el 2026-12-17 hacer obligatorias las skins al terminar las SPEC 13 y 14.
- **Sí:** borrar también `GameModuleWithSkins` y `SkinnableGameEngine`. **No:** dejarlos como alias de `GameModule` y `GameEngine`, porque serían dos nombres para lo mismo.
- **Sí:** spec propia. **No:** añadir el paso a la SPEC 14, que ya está `Implementado` y dejó esto fuera de alcance a propósito.
- **Sí:** `useGameSkin` sigue aceptando `skins` indefinido, porque `GamePlayer` puede no tener módulo.

## Qué **no** entra en esta spec

- Cambios de aspecto o de jugabilidad en cualquier juego.
- Cambios en el selector, el guardado o las paletas.
- Skins más allá de las tres obligatorias.
- El criterio táctil pendiente de la SPEC 11.
