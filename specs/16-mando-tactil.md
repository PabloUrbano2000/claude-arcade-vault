# SPEC 16 — Mando táctil sobre la pantalla

> **Estado:** Implementado
> **Depende de:** SPEC 05, SPEC 08, SPEC 11, SPEC 15
> **Fecha:** 2026-12-17
> **Objetivo:** Que los cuatro juegos se jueguen bien en un móvil en vertical, con un HUD compacto arriba y un mando táctil superpuesto en la pantalla del CRT: una cruceta a la izquierda y un rombo de botones a la derecha.

---

## Por qué existe esta spec

La SPEC 05 puso los controles táctiles en una fila de botones bajo el CRT, uno por acción, en el orden de `controls`. En un móvil eso obliga a bajar la vista de la pantalla a los botones. Además, los botones no tienen un sitio fijo: el primero es ⟲ en ASTEROIDES, ◀ en CASCADA y ▲ en SERPENTINA. La fila también suma unos 80 px de alto a la página.

La referencia del usuario (captura de un móvil en vertical) pide otra distribución:

```
┌ nav ───────────────────────────┐
├ HUD ───────────────────────────┤
│ JUGADOR    PUNTUACIÓN   VIDAS  │
│ INVITADO   0            ♥ ♥ ♥  │
│ NIVEL      SKIN                │
│ 01         [NEÓN]              │
│ [ PAUSA ]  [  FIN  ]  [SALIR ] │
├ CRT ───────────────────────────┤
│ ┌────────────────────────────┐ │
│ │           (juego)          │ │
│ │    ▲                 (●)   │ │
│ │  ◀ ◦ ▶            (●)   (●)│ │
│ │    ▼                 (●)   │ │
│ └────────────────────────────┘ │
│ ● SEÑAL OK                     │
└────────────────────────────────┘
```

---

## Alcance

**Dentro:**

- Contrato: cada `GameControl` dice dónde va en el mando (`touch`): en un brazo de la cruceta o en un hueco del rombo. `GameModule` puede activar las diagonales de la cruceta (`dpadDiagonals`).
- Los cuatro juegos declaran el lugar de cada control. ASTEROIDES activa las diagonales y cambia el `touchLabel` de rotar a ◀ y ▶.
- `components/player/touch-controls.tsx`: la fila de botones pasa a ser el mando. Se muestra superpuesto en `.crt-screen`, solo con `(pointer: coarse)` y solo durante `playing`.
  - Cruceta: los cuatro brazos se dibujan siempre. Los que no tienen acción salen apagados y no hacen nada. Un dedo puede deslizarse de un brazo a otro sin levantarlo.
  - Rombo: solo se dibujan los botones de los huecos con acción. Varios dedos a la vez, como hoy.
- HUD: campo SKIN de solo lectura, con el nombre de la skin activa, en todos los tamaños.
- HUD en móvil (≤ 480 px): estadísticas en una rejilla de 3 columnas y PAUSA, FIN y SALIR en una fila del ancho completo.
- Reglas para juegos nuevos: `integration.md`, `game-spec-template.md` y `SKILL.md` de `/add-game`.
- `CLAUDE.md` y `README.md`: una línea cada uno sobre el mando.

**Fuera de alcance (para specs futuras):**

- Diseño para móvil en horizontal. El mando funciona, pero la página no se rediseña para ese caso.
- Pantalla completa (Fullscreen API), bloqueo de orientación, vibración y sonido.
- Elegir el tamaño, la posición o la opacidad del mando, o reasignar los controles.
- Que el mando cambie con la skin. Las skins solo cambian el canvas (SPEC 11).
- Ocultar el nav durante la partida.
- Cualquier cambio en los motores: jugabilidad, puntuación, velocidades o forma de leer `setInput` y `setPointer`.
- Cambios en la base de datos, el guardado o el leaderboard.

---

## Modelo de datos

```ts
// lib/games/types.ts (solo lo que cambia)

/** Brazo de la cruceta táctil (SPEC 16). */
export type DpadArm = "up" | "down" | "left" | "right";

/**
 * Hueco del rombo de botones táctiles (SPEC 16). bottom es la acción principal, luego
 * right, left y top, como los botones de un mando.
 */
export type ButtonSlot = "bottom" | "right" | "left" | "top";

/** Dónde va un control en el mando táctil (SPEC 16). */
export type TouchPlace = { dpad: DpadArm } | { button: ButtonSlot };

export interface GameControl<Action extends string = string> {
  action: Action;
  code: string;
  keyLabel: string;
  label: string;
  /** Símbolo en su botón y en la lista de la pantalla de inicio. En la cruceta, la flecha de su brazo. */
  touchLabel: string;
  /** Obligatorio (SPEC 16). Cada lugar lo usa un solo control. */
  touch: TouchPlace;
}

export interface GameModule<Action extends string = string> {
  // …controls, pointer?, skins, create (sin cambios)
  /**
   * Opcional (SPEC 16). En las esquinas, la cruceta pulsa los dos brazos (diagonal).
   * Sin él, solo el brazo dominante.
   */
  dpadDiagonals?: boolean;
}
```

### Lugar de cada control

| Juego | Acción | `touch` | `touchLabel` |
| --- | --- | --- | --- |
| ASTEROIDES (`dpadDiagonals: true`) | `left` | `{ dpad: "left" }` | ◀ (antes ⟲) |
| | `right` | `{ dpad: "right" }` | ▶ (antes ⟳) |
| | `thrust` | `{ dpad: "up" }` | ▲ |
| | `fire` | `{ button: "bottom" }` | ● |
| CASCADA | `left` | `{ dpad: "left" }` | ◀ |
| | `right` | `{ dpad: "right" }` | ▶ |
| | `down` | `{ dpad: "down" }` | ▼ |
| | `rotate` | `{ button: "bottom" }` | ⟳ |
| | `drop` | `{ button: "right" }` | ⤓ |
| BLOQUE BUSTER | `left` | `{ dpad: "left" }` | ◀ |
| | `right` | `{ dpad: "right" }` | ▶ |
| SERPENTINA | `up` | `{ dpad: "up" }` | ▲ |
| | `down` | `{ dpad: "down" }` | ▼ |
| | `left` | `{ dpad: "left" }` | ◀ |
| | `right` | `{ dpad: "right" }` | ▶ |

Las teclas, `keyLabel` y `label` no cambian.

### Cruceta

- Un solo puntero a la vez, capturado al tocar. Las coordenadas se miden desde el centro de la cruceta, en fracciones de su medio lado.
- Zona muerta en el centro: radio 0,22. Dentro no hay ningún brazo pulsado.
- Fuera de la zona muerta, un brazo con acción cuenta si el coseno entre el dedo y el brazo es mayor que cos 67,5° (≈ 0,38):
  - Con `dpadDiagonals`, cuentan todos los que cumplen. En las esquinas son dos.
  - Sin `dpadDiagonals`, solo el que tiene el coseno más alto. En BLOQUE BUSTER, un dedo hacia arriba no pulsa nada.
- Al mover el dedo, primero se sueltan los brazos que dejan de contar y luego se pulsan los nuevos, con `setInput`. Al levantar o cancelar se sueltan todos.
- El dedo puede salir de la cruceta sin soltarla: sigue contando la dirección desde su centro.

### Reproductor

- El mando vive dentro de `.crt-screen`, por encima del canvas y de las líneas de barrido, y por debajo de los overlays de inicio y pausa.
- Solo existe en `playing`. Al pausar o terminar se desmonta, y el reproductor ya suelta todas las acciones al pausar.
- Los toques que empiezan en el mando no llegan al `onPointerDown` del CRT, así que en BLOQUE BUSTER no mueven la pala. Arrastrar el dedo por el resto de la pantalla la sigue moviendo (SPEC 08).
- HUD: después de NIVEL, `SKIN` con `gameModule.skins[skin]`. Cambia en directo al elegir otra skin en la pantalla de inicio.

---

## Diseño

Idea: un panel de recreativa pegado al cristal del CRT. Translúcido, para que el juego se vea a través. Lo único que llama la atención son las tapas de color de los botones. La cruceta es discreta.

- **Tamaño:** `.crt-screen` pasa a ser un contenedor (`container-type: inline-size`). La cruceta y el rombo miden `clamp(84px, 34cqw, 150px)` de lado y se anclan a las esquinas inferiores, con un margen de `3.5cqw`.
- **Cruceta:** una cruz en SVG con relleno negro al 40 % y un trazo cian de 2 px, con halo suave. Lleva un pivote en el centro y una flecha en cada brazo. El brazo pulsado se ve en vídeo inverso, como la skin activa en ASPECTO: relleno cian y flecha del color del fondo. Los brazos sin acción tienen la flecha apagada (`--ink-faint`).
- **Rombo:** botones redondos de recreativa, un 40 % del lado, cada uno en su punta del rombo. Cada hueco tiene su color: bottom `--magenta`, right `--yellow`, left `--cyan` y top `--green`. El botón lleva un aro de 2 px y una tapa con su color al 14 %, con el `touchLabel` en el centro. Al pulsarlo, la tapa se llena de su color, el símbolo pasa al color del fondo y aparece un halo. El cambio es instantáneo, sin transición, como el OSD de ASPECTO.
- **HUD SKIN:** el valor va en una caja con borde `--ink-faint`, en `--ink` y sin halo, como en la referencia.
- **Accesibilidad:** el rombo sigue siendo de `<button>` con `aria-label` de su acción. La cruceta es un grupo con `aria-label="CRUCETA"`. `touch-action: none`, sin selección de texto, sin menú de pulsación larga y sin resaltado de toque.

---

## Plan de implementación

1. **[CONTRATO] Tipos y juegos.** Añadir `DpadArm`, `ButtonSlot`, `TouchPlace`, `GameControl.touch` y `GameModule.dpadDiagonals?` en `lib/games/types.ts`. Declarar `touch` en los `index.ts` de los cuatro juegos según la tabla. Cambiar los `touchLabel` de rotar de ASTEROIDES y añadir su `dpadDiagonals: true`. Verificación: `npm run build` pasa y un control sin `touch` no compila.
2. **[UI] Mando.** Reescribir `components/player/touch-controls.tsx` con la cruceta y el rombo, según «Cruceta» y «Diseño». En `game-player.tsx`, montarlo dentro de `.crt-screen` solo en `playing`, con `dpadDiagonals`. En `app/globals.css`, sustituir `.touch-controls` y `.touch-btn` por los estilos del mando. Usar `/frontend-design`. Verificación: con emulación táctil a 375 px, el mando aparece sobre la pantalla al empezar y desaparece al pausar. Con ratón no aparece.
3. **[UI] HUD.** Añadir el campo SKIN y la rejilla de móvil (≤ 480 px) en `game-player.tsx` y `app/globals.css`. Verificación: a 375 px el HUD queda en tres filas, como en la referencia. En escritorio, SKIN aparece después de NIVEL.
4. **[DOCS] Reglas para juegos nuevos.** En `.agents/skills/add-game/integration.md`: contrato, fila de «Controles táctiles» y reglas de «Controles» (un lugar por control, como mucho 4 brazos y 4 botones). En `game-spec-template.md`: columna `touch` en la tabla de controles y criterios móviles. En `SKILL.md`: la pregunta de controles incluye el lugar en el mando. Una línea en `CLAUDE.md` y otra en `README.md`. Verificación: ninguno de esos archivos dice que los botones van bajo el CRT.
5. **Cierre.** Ejecutar `npm run lint` y `npm run build`. Recorrer los criterios de aceptación en escritorio y a 375 px con emulación táctil por CDP (`Emulation.setTouchEmulationEnabled`, con el que `(pointer: coarse)` sí se cumple), en los cuatro juegos. No guardar puntuaciones en Supabase.

---

## Criterios de aceptación

**Contrato**

- [x] Un `GameControl` sin `touch` no compila.
- [x] Los cuatro juegos declaran `touch` según la tabla, sin dos controles en el mismo lugar.
- [x] Ningún archivo de `lib/games/<id>/` cambia salvo los `index.ts`.

**Mando (emulación táctil, 375 px)**

- [x] En `ready` no hay mando. Al empezar, aparece sobre la pantalla: la cruceta abajo a la izquierda y el rombo abajo a la derecha.
- [x] Con ratón (sin emulación táctil) el mando no aparece en ningún momento.
- [x] Al pausar, el mando desaparece. Al reanudar, vuelve.
- [x] Ya no hay botones bajo el CRT.
- [x] ASTEROIDES: la cruceta tiene ◀ ▶ ▲ activos y ▼ apagado, y el rombo solo el botón inferior (●). Con el dedo en la esquina superior izquierda, la nave rota y propulsa a la vez. Con otro dedo en ● dispara al mismo tiempo.
- [x] CASCADA: la cruceta tiene ◀ ▶ ▼ activos y ▲ apagado, y el rombo dos botones (⟳ abajo y ⤓ a la derecha). Deslizar el dedo de ◀ a ▶ sin levantarlo cambia la dirección de la pieza.
- [x] BLOQUE BUSTER: la cruceta tiene ◀ ▶ activos y ▲ ▼ apagados, y no hay rombo. Un toque en la cruceta no mueve la pala a la posición del dedo. Arrastrar fuera del mando sí la mueve.
- [x] SERPENTINA: la cruceta tiene los cuatro brazos activos y no hay rombo. Con el dedo en una esquina gira en una sola dirección, no en dos.
- [x] Al pulsar un brazo o un botón se ve el estado pulsado. Al levantar el dedo se apaga, aunque haya salido del control.
  - Comprobado con un dedo y con dos que se levantan juntos. CDP no puede levantar solo uno de dos dedos (`touchEnd` los suelta todos), así que soltar solo uno mientras el otro sigue pulsado está comprobado en el código: cada botón atiende a su propio `pointerup` y la cruceta filtra por `pointerId`. Falta probarlo en un móvil real.
- [x] Mantener pulsado el mando no abre el menú contextual, no selecciona texto y no desplaza la página.
  - Comprobado en el código y los estilos (`touch-action: none`, `user-select: none`, `-webkit-touch-callout: none` y `preventDefault` en `contextmenu`). La emulación no reproduce la pulsación larga de un móvil real.
- [ ] Durante la partida, dejar el dedo quieto en cualquier parte del CRT, o tocar y volver a apoyarlo, no selecciona texto ni abre el menú de copiar.
  - Fallo visto en un iPhone con la versión publicada: en BLOQUE BUSTER se seleccionaba el «OK» de SEÑAL OK. Con emulación ya no se selecciona nada, pero iOS decide por su cuenta qué texto seleccionar. Falta confirmarlo en el iPhone.

**HUD**

- [x] SKIN muestra CLÁSICO, NEÓN o RETRO, y cambia al elegir otra skin en ASPECTO.
- [x] A 375 px: JUGADOR, PUNTUACIÓN y VIDAS en la primera fila, NIVEL y SKIN en la segunda y PAUSA, FIN y SALIR en la tercera, del ancho completo.
- [x] A 375 px no hay desplazamiento horizontal, el CRT mantiene la proporción 4:3 y el HUD y la pantalla caben juntos en un alto de 667 px.
- [x] En escritorio el HUD sigue en una fila, con SKIN después de NIVEL.
  - Con SKIN, la fila no cabía en 800 px y el CRT se salía de la ventana. El ancho mínimo del HUD pasa de 800 a 880 px y el hueco entre estadísticas de 24 a 20 px. A 1024×768, 1280×800 y 1440×900, el HUD queda en una fila y el CRT cabe en la ventana.

**General**

- [x] `npm run lint` y `npm run build` pasan sin errores ni avisos.
- [x] Sin errores en la consola en los cuatro juegos.
  - Solo aparece el 404 de la precarga de `/login`, que ya existía: el nav enlaza a una ruta que aún no existe.
- [x] El teclado y el ratón funcionan igual que antes.

---

## Decisiones

- **Sí:** spec escrita como `Aprobado` e implementada en la misma pasada por el agente principal. El usuario aprobó ese flujo el 2026-12-17.
- **Sí:** mando superpuesto en la pantalla, como en la referencia («es importante tenerlo así»). **No:** dejarlo bajo el CRT. Obliga a apartar la vista del juego y alarga la página.
- **Sí:** cruceta (elección del usuario). **No:** joystick analógico. Los cuatro juegos solo leen pulsaciones, y la cruceta es más precisa en SERPENTINA y CASCADA.
- **Sí:** deslizar de un brazo a otro sin levantar el dedo, y diagonales solo en ASTEROIDES (`dpadDiagonals`). Sin la diagonal no se puede rotar y propulsar a la vez con un pulgar. **No:** diagonales en todos los juegos. En SERPENTINA encolarían dos giros. En CASCADA, una diagonal accidental bajaría la pieza al moverla.
- **Sí:** rombo con solo los huecos que se usan (elección del usuario). **No:** los cuatro siempre, apagados. **No:** repetir las direcciones en el rombo.
- **Sí:** `touch` obligatorio en `GameControl`, como `skins` desde la SPEC 15: un juego nuevo no compila sin decir dónde van sus controles. **No:** colocarlos por orden o por la tecla. ↑ es propulsar en ASTEROIDES y rotar en CASCADA, y la tecla no dice si va a la cruceta o al rombo.
- **Sí:** en CASCADA, rotar va al rombo y el brazo ▲ queda apagado. **No:** rotar en ▲. Moverse y rotar con el mismo pulgar es incómodo. Rotar es la acción más usada, así que va en el hueco principal.
- **Sí:** ◀ y ▶ en las rotaciones de ASTEROIDES. Así la lista de la pantalla de inicio coincide con las flechas de la cruceta.
- **Sí:** el mando solo en `playing`. En `ready` la pantalla de inicio ya lista los controles, y el mando taparía el selector ASPECTO. En pausa lo tapa el overlay.
- **Sí:** campo SKIN de solo lectura en el HUD (elección del usuario). Se sigue eligiendo en ASPECTO, solo en `ready` (SPEC 11).
- **Sí:** tamaño con unidades de contenedor (`cqw`) del `.crt-screen`. El mando crece con la pantalla, no con la ventana, y tiene un tope en tablets.
- **Sí:** HUD de escritorio de 880 px como mínimo (antes 800) y 20 px entre estadísticas (antes 24), para que SKIN quepa en la fila sin que el CRT se salga de la ventana. **No:** quitar SKIN en escritorio.
- **Sí:** verificar con emulación táctil por CDP. La SPEC 11 no pudo emular `(pointer: coarse)` con el MCP de Playwright. `Emulation.setTouchEmulationEnabled`, lanzado desde `browser_run_code_unsafe`, sí lo consigue.
- **Sí:** nada del reproductor se puede seleccionar, salvo el campo del nombre (`user-select: none` en `.av-player`), y durante la partida el CRT anula el `touchstart`. El CSS evita la pulsación larga. El toque seguido de un dedo quieto solo se evita anulando el `touchstart` ([bug 240011 de WebKit](https://bugs.webkit.org/show_bug.cgi?id=240011)). Como efecto, en `playing` no se puede desplazar la página arrastrando desde el CRT, como ya pasaba en BLOQUE BUSTER. **No:** `onTouchStart` de React, que es pasivo y no puede anularlo.

---

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| El mando tapa parte del juego en las esquinas inferiores (la serpiente, la pala, la nave). | Translúcido, anclado abajo y con un tope de tamaño. La mitad superior y el centro quedan libres. |
| En BLOQUE BUSTER, el toque en el mando podría mover la pala (el CRT escucha `pointerdown` y `pointermove`). | El mando detiene la propagación de los eventos de su propio puntero. Los de otros dedos siguen llegando al CRT. |
| Si el mando se desmonta con un dedo encima, sus acciones quedan pulsadas. | Solo se desmonta al salir de `playing`. Al pausar, el reproductor suelta todas las acciones, y al terminar el motor se para. |
| `container-type: inline-size` en `.crt-screen` puede cambiar cómo se calcula su tamaño. | Su alto sale de `aspect-ratio` y su contenido es todo absoluto. Se comprueba en escritorio y a 375 px que el CRT mide lo mismo que antes. |
| Las pruebas son con emulación, no con un móvil real. | Se emulan la pantalla táctil y los toques por CDP. La prueba en un móvil real queda para el usuario. |
