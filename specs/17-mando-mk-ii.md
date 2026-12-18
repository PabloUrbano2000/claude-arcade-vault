# SPEC 17 — Mando MK-II y repaso del móvil

> **Estado:** Implementado
> **Depende de:** SPEC 16
> **Fecha:** 2026-12-18
> **Objetivo:** Que el mando táctil tenga el aspecto del Gamepad MK-II y que ninguna página falle en un móvil, sin cambiar nada en la web de escritorio.

---

## Por qué existe esta spec

El mando de la SPEC 16 funciona en los cuatro juegos, pero es plano. El usuario añadió `references/gamepad-assets/` (Gamepad MK-II) como referencia. Además, la auditoría de `mobile-porter` (360 a 430 px, tablet y escritorio) encontró estos fallos, todos en pantallas táctiles:

| Dónde | Tamaño | Qué pasa | Arreglo |
| --- | --- | --- | --- |
| Inicio, ACTIVIDAD EN VIVO | 360 px | La página se desplaza a lo ancho (372 > 360) | La columna de `.activity-grid` puede encoger |
| Inicio, TOP JUGADORES | ≤ 430 px | El título sale cortado con «…» | Ocupa dos líneas |
| Inicio, portada | ≤ 480 px | «DESLIZA» se monta sobre CREAR CUENTA, y hay dibujos detrás de los botones | «DESLIZA» va debajo, y esos dibujos no salen |
| Buscador, contacto y nombre del modal de fin | táctil | Letra de 13 y 14 px: iOS amplía la página al tocarlos | 16 px |
| Buscador | táctil | Solo reaccionan 22 de sus 48 px de alto | La caja es un `<label>` |
| ASPECTO (32 px), botones del HUD (37), logo (28-36), VER SALÓN (28) | táctil | Pequeños para el dedo | 40 px de alto como mínimo |
| CASCADA, mando y lista de controles | táctil | ⟳ y ⤓ salen diminutos, según la fuente del teléfono | Símbolos en SVG |

---

## Alcance

**Dentro:**

- `components/player/touch-controls.tsx` y los estilos del mando: aspecto del MK-II.
- `components/player/touch-symbol.tsx`: los símbolos ▲ ▶ ▼ ◀ ● ⟳ ⤓ en SVG, para el mando y la lista de la pantalla de inicio.
- Los arreglos de la tabla, en `app/globals.css` y `components/library.tsx`.
- `integration.md` de `/add-game`: qué símbolos tienen dibujo.

**Fuera de alcance (para specs futuras):**

- Cambiar el sitio, el tamaño o el comportamiento del mando (SPEC 16), y el panel completo del MK-II bajo la pantalla.
- Diseño en horizontal, vibración, sonido y pantalla completa.
- Motores, puntuación, skins y base de datos.

---

## Diseño

| Pieza | Aspecto |
| --- | --- |
| Cruceta | Cuatro teclas separadas, con degradado oscuro translúcido, borde fino y canto inferior. En el centro, una base con una gema cian que late |
| Brazo sin acción | Tecla sin canto y flecha apagada |
| Brazo pulsado | Se hunde, borde y flecha cian, brillo por dentro y por fuera |
| Botón | Redondo, con el color de su hueco (SPEC 16), reflejo arriba a la izquierda, canto inferior y símbolo blanco con halo |
| Botón pulsado | Se hunde, brilla más y aparece un aro discontinuo |

Al pulsar, el cambio es inmediato. La gema anima solo `opacity` y `transform`.

---

## Plan de implementación

1. **[UI] Símbolos y mando.** Crear `touch-symbol.tsx` y usarlo en el mando y en la pantalla de inicio. Cambiar el SVG de la cruceta por teclas. Verificación: modo `mando` del script sin fallos y capturas comparadas con `gamepad-neon.png`.
2. **[UI] Arreglos de móvil.** Los de la tabla. Verificación: modos `paginas` y `juegos` sin fallos.
3. **[DOCS]** Una regla en `integration.md` sobre los símbolos con dibujo.
4. **Cierre.** `npm run lint`, `npm run build`, script entero y modo `comparar`.

---

## Criterios de aceptación

- [x] La cruceta son cuatro teclas con una gema en el centro, y los botones son redondos con relieve, como en el MK-II.
- [x] El mando se comporta igual que en la SPEC 16 en los cuatro juegos: brazos, diagonales, deslizar, varios dedos y pausa.
- [x] Los símbolos de CASCADA se leen en el mando y en la lista de controles.
- [x] Ninguna página se desplaza a lo ancho ni corta texto entre 360 y 430 px.
- [x] Ningún campo tiene letra de menos de 16 px en pantallas táctiles.
- [x] Todo lo que se toca mide 40 px de alto como mínimo en pantallas táctiles.
- [x] HUD, pantalla y mando caben a la vez a 360×640 y 375×667.
- [x] Las páginas y la pantalla de inicio de los juegos no cambian ni un píxel a 1024, 1280 y 1440 px con ratón.
  - Comparadas 30 capturas de antes y después. Solo difieren 2 píxeles sueltos del inicio a 1024 px, sin efecto visible.
- [x] `npm run lint` y `npm run build` pasan sin errores ni avisos.
- [ ] En un teléfono real, el mando se ve bien y responde, y tocar un campo no amplía la página.
  - Pendiente: solo se ha probado con Chrome emulando la pantalla táctil.

---

## Decisiones

- **Sí:** spec definida e implementada siguiendo el proceso del agente `mobile-porter`, sin fase de preguntas al usuario.
- **Sí:** mando superpuesto, con el aspecto del MK-II. **No:** su panel bajo la pantalla. En la SPEC 16 el usuario pidió el mando sobre el juego, y un panel lo taparía.
- **Sí:** los símbolos de cada juego y los colores por hueco. **No:** las letras A y B del MK-II, que no dicen qué hace cada botón.
- **Sí:** teclas translúcidas, para ver el juego debajo. **No:** opacas, como en la referencia.
- **Sí:** los arreglos van en `(pointer: coarse)` o en anchos de móvil, para no cambiar la web.

---

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| Las sombras del mando sobre un canvas a 60 fps cuestan en móviles lentos. | Son fijas: solo cambian al pulsar. Sin `filter` ni `backdrop-filter`. |
| Las pruebas son con emulación. | El último criterio lo comprueba el usuario en su teléfono. |
