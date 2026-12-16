# SPEC 05 — Asteroides, primer juego jugable

> **Estado:** Implementado
> **Depende de:** SPEC 01, SPEC 02
> **Fecha:** 2026-12-14
> **Objetivo:** Adaptar el juego de `references/started-games/02-asteroids/` para jugarlo en `/juegos/asteroides/jugar`, dentro de un reproductor reutilizable por los próximos juegos.

---

## Por qué existe esta spec

La plataforma todavía no tiene ningún juego jugable. El original es un único `game.js` que usa variables globales, escucha el teclado de toda la página y arranca al cargarse. En Next.js tiene que poder montarse, pausarse y desmontarse sin dejar nada activo.

Además, la ruta `/juegos/[id]/jugar` está definida en la `SPEC 01`, pero no existe en el repo: «JUGAR AHORA» lleva hoy a una 404. Esta spec la crea y **sustituye el reproductor simulado de la `SPEC 01`** (puntos que suben solos y arena decorativa).

---

## Alcance

**Dentro:**

- Catálogo: ASTEROIDES (`asteroides`) reemplaza a ROCAS (`rocas`). Siguen siendo 8 juegos.
- Ruta `/juegos/[id]/jugar` para los 8 juegos. Un id inexistente muestra la 404 arcade.
- Reproductor reutilizable: HUD, marco CRT, pantalla de inicio, pausa, modal de fin y botones táctiles.
- Contrato común entre el reproductor y los juegos, con un registro de juegos jugables.
- Motor de Asteroides en TypeScript con la jugabilidad del original: 3 vidas, niveles, división de asteroides, power-up de disparo triple, partículas e invencibilidad al reaparecer.
- Estética neón con la paleta de Arcade Vault.
- Controles de teclado y botones táctiles.
- Guardado de la puntuación en `localStorage` con el `saveScore()` existente.
- Pantalla «PRÓXIMAMENTE» en los 7 juegos que aún no tienen lógica.

**Fuera de alcance (para specs futuras):**

- Tetris y Arkanoid (`references/started-games/03-tetris` y `04-arkanoid`).
- Puntuaciones en Supabase, rankings reales y control de trampas.
- Cambios en «Mejor global» y en la tabla de la ficha, que siguen simuladas.
- `/login` y `/salon-de-la-fama`, que tampoco existen en el repo aunque la `SPEC 01` las incluye.
- Sonido, pantalla completa, mando y reasignación de teclas.
- OVNIs, hiperespacio o cualquier mecánica que el original no tenga.
- Tests automatizados.

---

## Modelo de datos

### Catálogo

```ts
// lib/data.ts: esta entrada ocupa la posición de "rocas"
{
  id: "asteroides",
  title: "ASTEROIDES",
  short: "Pulveriza asteroides en gravedad cero.",
  long: "Tu nave triangular flota en vacío absoluto. Rota, propulsa y dispara para dividir asteroides en fragmentos cada vez más pequeños. Atrapa el núcleo 3x para activar el disparo triple.",
  cat: "SHOOTER",
  cover: "cover-asteroides", // antes "cover-rocas"
  color: "yellow",
  best: 41200,
  plays: "15.6K",
}
```

### Contrato de los juegos

```ts
// lib/games/types.ts
export interface GameStats {
  score: number;
  lives: number;
  level: number;
}

export interface GameCallbacks {
  /** Se llama solo cuando cambia algún valor, no en cada frame. */
  onStats: (stats: GameStats) => void;
  /** Se llama una sola vez por partida. */
  onGameOver: (finalScore: number) => void;
}

export interface GameEngine<Action extends string = string> {
  start(): void;   // Partida nueva desde cero. También sirve para reiniciar.
  pause(): void;
  resume(): void;
  finish(): void;  // Termina la partida (botón FIN) y dispara onGameOver.
  setInput(action: Action, pressed: boolean): void;
  destroy(): void; // Cancela el bucle. La instancia no se vuelve a usar.
}

export interface GameControl<Action extends string = string> {
  action: Action;
  code: string;       // KeyboardEvent.code
  keyLabel: string;   // "←"
  label: string;      // "ROTAR"
  touchLabel: string; // Símbolo del botón táctil
}

export interface GameModule<Action extends string = string> {
  controls: GameControl<Action>[];
  create(canvas: HTMLCanvasElement, callbacks: GameCallbacks): GameEngine<Action>;
}
```

```ts
// lib/games/registry.ts
/** undefined = el juego todavía no es jugable (PRÓXIMAMENTE). */
export function getGameModule(id: string): GameModule | undefined;
```

```ts
// lib/games/asteroides/index.ts
export type AsteroidesAction = "left" | "right" | "thrust" | "fire";
export const asteroides: GameModule<AsteroidesAction>;
```

### Estados del reproductor

```ts
type PlayerPhase = "ready" | "playing" | "paused" | "over";
```

| Desde | Evento | Hacia |
| --- | --- | --- |
| `ready` | Espacio, clic o toque en el CRT | `playing` |
| `playing` | PAUSA, tecla P, pestaña oculta o ventana sin foco | `paused` |
| `paused` | REANUDAR o tecla P | `playing` |
| `playing`, `paused` | FIN | `over` |
| `playing` | Sin vidas | `over` |
| `over` | JUGAR DE NUEVO | `playing` |

### Persistencia

Sin claves nuevas. Se usa `av_scores` con la forma que ya tiene `SavedScore`: `{ game: "asteroides", score, name, at }`.

### Convenciones

- El espacio de juego mide siempre 800×600 unidades. El tamaño visible lo decide el CSS.
- El motor no importa React, no escucha eventos de `window` y no tiene estado a nivel de módulo. El reproductor traduce teclado y botones a `setInput()`.
- Los valores de velocidad, radios, puntos y tiempos son los de `game.js`.

---

## Plan de implementación

Antes de escribir código, consultar en `node_modules/next/dist/docs/` las guías de `params`, `generateStaticParams`, `notFound` y componentes cliente, como indica AGENTS.md. Usar `/frontend-design` en los pasos visuales (2, 5, 6 y 7), como indica CLAUDE.md.

1. **Catálogo.** Reemplazar la entrada `rocas` en `lib/data.ts`, renombrar `.cover-rocas` a `.cover-asteroides` en `app/globals.css` y cambiar «Rocas» por «Asteroides» en `lib/home-data.ts`. Verificación: `/juegos/asteroides` se ve con su portada y `/juegos/rocas` da 404.
2. **Ruta y PRÓXIMAMENTE.** Crear `app/juegos/[id]/jugar/page.tsx` (Server Component con `generateStaticParams` y `notFound()`) y `components/player/coming-soon.tsx`: marco CRT con el título del juego, «PRÓXIMAMENTE» y los botones VER FICHA y VOLVER AL VAULT. Por ahora la usan los 8 juegos. Verificación: «JUGAR AHORA» ya no da 404 en ningún juego.
3. **Contrato.** Crear `lib/games/types.ts` y `lib/games/registry.ts` con el registro vacío. Verificación: `npm run build` pasa.
4. **Motor.** Portar `game.js` a `lib/games/asteroides/`:
   - `entities.ts`: `Bullet`, `Asteroid`, `PowerUp`, `Ship` y `Particle`. Reciben el contexto del canvas en `draw(ctx)`.
   - `engine.ts`: estado, colisiones, niveles y bucle, todo dentro de la instancia.
   - `index.ts`: controles y `create()`.
   - Quitar del canvas los puntos, las vidas, el nivel y el texto GAME OVER. Conservar el contador `3x` del disparo triple.
   - Conservar el límite de 50 ms por frame. Al reanudar, descartar el tiempo transcurrido en pausa.
   - Aplicar el rozamiento como `Math.pow(0.987, dt * 60)` para que la nave se comporte igual a 60 y a 120 Hz.
   - Ajustar la resolución interna del canvas a `devicePixelRatio`, con un máximo de 2.
   - Verificación: `npm run build` y `npm run lint` pasan.
5. **Estética.** Aplicar la paleta: nave cyan, asteroides magenta, balas amarillas, power-up verde, llama naranja y partículas del color de lo que explota, con brillo neón. Se comprueba en pantalla en el paso 6.
6. **Reproductor.** Crear `components/player/game-player.tsx` (`"use client"`) y registrar `asteroides`. La página elige entre el reproductor y PRÓXIMAMENTE según el registro.
   - HUD de la plantilla: jugador, puntuación, vidas, nivel y botones PAUSA/REANUDAR, FIN y SALIR. PAUSA y FIN están deshabilitados en `ready`.
   - Pantalla de inicio en el CRT con la lista de controles y «PULSA PARA EMPEZAR».
   - Teclado: capturar las teclas del juego y P solo en `ready`, `playing` y `paused`, con `preventDefault()` para que la página no se desplace. Soltar todas las acciones al pausar o perder el foco.
   - Tras pulsar un botón del HUD, devolver el foco al CRT para que Espacio dispare y no vuelva a activar el botón.
   - Pausa automática con `visibilitychange` y `blur` de la ventana.
   - Al desmontar, llamar a `destroy()` y quitar todos los listeners.
   - SALIR vuelve a `/juegos/asteroides` sin guardar ni pedir confirmación.
   - Verificación: se puede jugar una partida completa con teclado.
7. **Modal de fin.** Crear `components/player/game-over-modal.tsx` con el diseño de la plantilla: puntuación final, nombre editable, GUARDAR PUNTUACIÓN, JUGAR DE NUEVO y VOLVER AL VAULT (`/games`).
   - El nombre inicial es el del usuario, o «INVITADO» sin sesión. Va en mayúsculas, con un máximo de 10 caracteres. Vacío se guarda como «INVITADO».
   - El foco inicial va al contenedor del modal, no al campo ni a un botón, para que un Espacio pulsado al morir no escriba ni active nada.
   - Verificación: guardar agrega una entrada a `av_scores`.
8. **Controles táctiles.** Crear `components/player/touch-controls.tsx` con un botón por cada control del módulo, visible solo con `(pointer: coarse)`. Usar Pointer Events con captura y liberar la acción en `pointerup` y `pointercancel`. Aplicar `touch-action: none` a los botones. Verificación: con emulación táctil se puede propulsar y disparar a la vez.
9. **Cierre.** Ejecutar `npm run build` y `npm run lint`, y recorrer los criterios de aceptación en escritorio y a 375 px.

---

## Criterios de aceptación

**Catálogo y rutas**

- [x] `npm run build` y `npm run lint` terminan sin errores.
- [x] `/games` muestra 8 tarjetas. El chip SHOOTER deja INVASORES y ASTEROIDES.
- [x] «Rocas» no aparece en ninguna pantalla, y `/juegos/rocas` muestra la 404.
- [x] La descripción de ASTEROIDES no menciona OVNIs.
- [x] `/juegos/caida/jugar` muestra «PRÓXIMAMENTE», sin HUD ni puntuación.
- [x] `/juegos/no-existe/jugar` muestra la 404 arcade.

**Partida**

- [x] Al entrar en `/juegos/asteroides/jugar` aparecen los controles y la partida no avanza hasta pulsar Espacio, hacer clic o tocar el CRT.
- [x] ← y → rotan la nave, ↑ la propulsa y Espacio dispara una vez por pulsación.
- [x] Ninguna de esas teclas desplaza la página durante la partida.
- [x] El asteroide grande suma 20 puntos y se divide en dos medianos. El mediano suma 50 y se divide en dos pequeños. El pequeño suma 100 y desaparece.
- [x] Como muy tarde, el quinto asteroide destruido en un nivel suelta el power-up. Al recogerlo, la nave dispara 3 balas durante 5 segundos.
- [x] Un choque resta una vida en el HUD. La nave reaparece a los 2 segundos y parpadea durante 3 segundos de invencibilidad.
- [x] Al destruir todos los asteroides, el HUD pasa a NIVEL 02 y aparecen 5 asteroides grandes.
- [x] Puntos, vidas y nivel solo se ven en el HUD de la plataforma, no en el canvas.
- [x] La nave es cyan, los asteroides magenta y las balas amarillas.

**Pausa y salida**

- [x] PAUSA y la tecla P congelan la partida y muestran «EN PAUSA». REANUDAR y P la continúan.
- [x] Cambiar de pestaña o de ventana pausa la partida, y volver no la reanuda sola.
- [x] Tras 30 segundos en pausa, los objetos continúan desde la misma posición.
- [x] Tras hacer clic en REANUDAR, Espacio dispara y no vuelve a pausar.
- [x] SALIR vuelve a `/juegos/asteroides` sin agregar nada a `av_scores`.
- [x] Entrar y salir 5 veces no acelera el juego ni deja errores en consola.

**Fin de partida**

- [x] Perder la tercera vida abre el modal con la puntuación del HUD. FIN hace lo mismo con los puntos actuales.
- [x] GUARDAR PUNTUACIÓN agrega exactamente una entrada `{ game: "asteroides", score, name, at }` a `av_scores` y muestra «▸ PUNTUACIÓN GUARDADA_».
- [x] En el campo del nombre se puede escribir la letra P y mover el cursor con las flechas.
- [x] JUGAR DE NUEVO empieza otra partida con 0 puntos, 3 vidas y nivel 01.

**Móvil**

- [x] Con emulación táctil aparecen 4 botones bajo el CRT. Con ratón no aparecen.
- [x] Se puede mantener la propulsión y disparar al mismo tiempo con dos dedos.
- [x] A 375 px de ancho no hay desplazamiento horizontal, y el CRT mantiene la proporción 4:3.

---

## Decisiones

- **Sí:** crear aquí un reproductor reutilizable. El usuario lo prefirió a una pantalla exclusiva de Asteroides o a una spec previa. Tetris y Arkanoid solo tendrán que implementar `GameModule`.
- **Sí:** reemplazar ROCAS por ASTEROIDES. **No:** dejar las dos fichas, porque describen el mismo juego.
- **No:** redirigir `/juegos/rocas`. Responde 404 porque ese juego nunca fue jugable.
- **Sí:** PRÓXIMAMENTE en los juegos sin lógica. **No:** la simulación de la `SPEC 01`, que permitiría guardar puntuaciones sin haber jugado.
- **Sí:** portar el motor a TypeScript. **No:** cargar `game.js` en un `<iframe>` o con `<script>`; complica la pausa, el HUD y la limpieza.
- **Sí:** canvas sin React en el bucle. React solo recibe cambios de puntos, vidas y nivel.
- **Sí:** un solo HUD, el de la plataforma. Evita duplicar información.
- **Sí:** estética neón con las formas originales. La jugabilidad no cambia.
- **Sí:** rozamiento independiente de los Hz. El original lo aplica por frame, así que la nave frena más en pantallas de 120 Hz. A 60 Hz el resultado es el mismo.
- **Sí:** teclado y botones táctiles. La ficha ya anuncia «TECLADO / TÁCTIL».
- **Sí:** pantalla de inicio, para leer los controles antes de jugar.
- **Sí:** pausa automática, con reanudación manual.
- **Sí:** FIN guarda y SALIR descarta, como en la plantilla. **No:** pedir confirmación al salir.
- **Sí:** puntuaciones en `localStorage`. Supabase exige tablas, RLS y control de trampas, y va en su propia spec.
- **No:** mostrar «TU MEJOR MARCA» en la ficha. Llegará con los rankings reales.
- **Sí:** importar los módulos de forma estática en el registro. Con un solo juego, la carga diferida no compensa; conviene revisarlo al agregar el segundo.

---

## Riesgos identificados

| Riesgo | Mitigación |
| --- | --- |
| React Strict Mode monta los efectos dos veces en desarrollo y podría dejar dos bucles activos. | `destroy()` cancela el `requestAnimationFrame`. El estado vive en la instancia, no en el módulo. |
| Una tecla queda «pulsada» si la ventana pierde el foco antes del `keyup`. | Se sueltan todas las acciones al pausar y en `blur`. |
| El brillo con `shadowBlur` puede bajar los FPS en móviles. | Limitar la resolución a `devicePixelRatio` 2 y no aplicar brillo a las partículas. Si no basta, quitar `shadowBlur` en pantallas táctiles. |
| El nombre del usuario sale de `localStorage` y no existe en el servidor. | Leerlo con `useSession()`, que ya devuelve `null` durante la hidratación. |
| `cacheComponents: true` puede hacer fallar el build si `params` se resuelve fuera de `<Suspense>`. | `generateStaticParams` en la ruta nueva. `app/juegos/[id]/loading.tsx` ya aporta el límite de Suspense para ids desconocidos. |
| La tabla simulada de la ficha depende de la longitud del id, así que ASTEROIDES mostrará la misma que SERPENTINA. | Se acepta: son datos falsos y ya ocurría entre CAÍDA y ROCAS. Se resuelve con los rankings reales. |
| La puntuación se puede falsificar desde el navegador. | Se acepta mientras solo se guarde en local. La spec de Supabase debe tratarlo. |
