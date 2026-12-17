# SPEC 10 — SERPENTINA, frutas en pixel art

> **Estado:** Implementado
> **Depende de:** SPEC 06, SPEC 09
> **Fecha:** 2026-12-16
> **Objetivo:** Sustituir el núcleo magenta de SERPENTINA por 6 frutas originales en pixel art, dibujadas en el canvas, sin cambiar la jugabilidad ni la puntuación.

---

## Por qué existe esta spec

En la SPEC 09 la serpiente come un núcleo: un círculo magenta que late (`Core` en `lib/games/serpentina/entities.ts`). Ahora el usuario quiere que coma frutas.

La primera propuesta fue usar una hoja de sprites descargada (`fruits.png` y `sprites.js`). El propio archivo dice que es arte extraído del Snake de Google (spriters-resource). La plataforma no usa arte de juegos de terceros (regla «Originalidad» de `.agents/skills/add-game/integration.md`), así que se descarta.

Esta spec dibuja 6 frutas propias en pixel art, como matrices de 10×10 píxeles pintadas en el canvas con la paleta de Arcade Vault. No se carga ninguna imagen. Además, la ficha del catálogo deja de hablar de «núcleos magenta».

---

## Alcance

**Dentro:**

- 6 frutas originales en pixel art de 10×10 píxeles de 2 unidades: manzana, cereza, limón, naranja, sandía y uva.
- Datos de las frutas (tipos, colores y matrices) en un archivo nuevo, `lib/games/serpentina/fruits.ts`.
- Sorteo de la fruta siguiente: al azar entre las 6, pero nunca la misma que la anterior.
- Halo neón que late entre 8 y 16 unidades cada 0,8 s. La fruta no cambia de tamaño.
- Morado `#b14dff` para la uva, solo como constante del juego.
- Renombrar en el código el núcleo a fruta (`Core` → `Fruit` y sus derivados).
- Migración que cambia la `long_description` de `serpentina` para hablar de frutas.

**Fuera de alcance (para specs futuras):**

- Los assets descargados (`fruits.png`, `sprites.js`) o cualquier arte de otro juego.
- Imágenes, spritesheets o archivos en `public/`.
- Puntos distintos por fruta, frutas raras, bonificaciones o power-ups.
- Cambios en la velocidad, la grilla, los controles, las vidas o el nivel de la SPEC 09.
- Redibujar la portada `.cover-snake`, que conserva su punto magenta.
- Un token `--purple` en `app/globals.css`.
- La entrada «Serpentina» de `lib/home-data.ts`, que sigue simulada.
- Cambios en el reproductor, el modal de fin, `saveScore`, `lib/catalog.ts` o las vistas.
- Otros juegos del catálogo.
- Tests automatizados.

---

## Modelo de datos

### Catálogo

Migración `supabase/migrations/<YYYYMMDDHHMMSS>_serpentina_frutas.sql`, con la fecha y hora de su creación:

```sql
update public.games
set long_description = 'Una serpiente de luz recorre la grilla buscando frutas de neón. Cada bocado la alarga y la hace más veloz. Un movimiento en falso y se devora a sí misma.'
where id = 'serpentina';
```

El resto de la fila `serpentina` no cambia: `title` SERPENTINA, `short_description` «Crece sin morder tu propia cola.», `category` `ARCADE`, `cover` `cover-snake`, `color` `green` y `position` `3`.

El esquema no cambia, así que `lib/supabase/database.types.ts` no se regenera.

### Frutas (`lib/games/serpentina/fruits.ts`)

```ts
export type FruitKind = "apple" | "cherry" | "lemon" | "orange" | "watermelon" | "grape";
export const FRUIT_KINDS: readonly FruitKind[];

/** Una fila por string, un carácter por píxel. "." es transparente. */
export interface FruitSprite {
  pixels: readonly string[];            // 10 strings de 10 caracteres
  colors: Readonly<Record<string, string>>; // carácter → color
  glow: string;                          // color del halo
}
export const FRUIT_SPRITES: Readonly<Record<FruitKind, FruitSprite>>;

/** Al azar entre las 6, nunca igual a `previous`. Sin `previous`, entre las 6. */
export function nextFruitKind(previous: FruitKind | null, random?: () => number): FruitKind;
```

- Las matrices son datos, no estado: son constantes de solo lectura y el motor no las modifica.
- `random` vale `Math.random` por defecto. Permite comprobar el sorteo sin el navegador.

### Colores de las frutas

| Fruta | Cuerpo y halo | Detalles | Origen del cuerpo |
| --- | --- | --- | --- |
| Manzana | `#ff3b5c` | hoja `#00ff88`, tallo `#8a8fb5`, brillo `#e6e9ff` | rojo neón (CASCADA) |
| Cereza | `#ff006e` | rabitos `#00ff88`, brillo `#e6e9ff` | `--magenta` |
| Limón | `#f5ff00` | brillo `#e6e9ff` | `--yellow` |
| Naranja | `#ff8200` | hoja `#00ff88`, brillo `#e6e9ff` | naranja de acento (llama de Asteroides) |
| Sandía | `#ff3b5c` (pulpa) | corteza `#00ff88`, pepitas `#000` | rojo neón (CASCADA) |
| Uva | `#b14dff` | tallo `#00ff88`, brillo `#e6e9ff` | morado neón, solo de este juego |

Los colores de detalle salen de la paleta del repo: `--green`, `--ink-dim` (`#8a8fb5`) y `--ink` (`#e6e9ff`). El morado se declara en `fruits.ts` con un comentario que diga que no es un token de `app/globals.css`.

### Renombrado

| Antes (SPEC 09) | Después |
| --- | --- |
| `class Core` | `class Fruit` (con `kind: FruitKind`) |
| `core` (campo del motor) | `fruit` |
| `cores` | `fruitsEaten` |
| `POINTS_PER_CORE` | `POINTS_PER_FRUIT` (sigue en `10`) |
| `spawnCore()` | `spawnFruit()` |
| `speedFor(cores)` | `speedFor(fruitsEaten)` |
| `COLORS.core` | se elimina; los colores de las frutas viven en `fruits.ts` |
| `CORE_RADIUS`, `CORE_PULSE`, `CORE_PULSE_PERIOD`, `CORE_GLOW` | se eliminan; los sustituyen las constantes de la tabla siguiente |

### Constantes nuevas

| Constante | Valor | Motivo |
| --- | --- | --- |
| `FRUIT_GRID` | `10` píxeles por lado | 10×10 cabe entero en la celda de 20 unidades. |
| `FRUIT_PIXEL` | `2` unidades | `FRUIT_GRID × FRUIT_PIXEL = CELL`. |
| `FRUIT_GLOW_MIN`, `FRUIT_GLOW_MAX` | `8`, `16` unidades | El halo late entre los dos valores. |
| `FRUIT_PULSE_PERIOD` | `0,8` s | El mismo periodo que el núcleo de la SPEC 09. |

### Convenciones

- La fruta ocupa su celda entera: el píxel `(px, py)` de la matriz se dibuja en `(col × CELL + px × FRUIT_PIXEL, row × CELL + py × FRUIT_PIXEL)`. Los márgenes vacíos forman parte de la propia matriz.
- Se dibuja con un trazo por color (un `rect` por píxel y un `fill` por color), como mucho 4 trazos por fruta.
- Solo el trazo del cuerpo lleva `shadowBlur`, con el color `glow`. Los detalles se pintan después, sin halo.
- El motor sigue sin estado a nivel de módulo: la fruta actual y la anterior viven en la instancia.

---

## Plan de implementación

Antes de escribir código, consultar en `node_modules/next/dist/docs/` lo que se use de Next, como indica AGENTS.md (esta spec no usa APIs nuevas de Next). Usar `/frontend-design` en el paso de diseño de las frutas (4), como indica CLAUDE.md.

1. **Catálogo.** Crear la migración `<YYYYMMDDHHMMSS>_serpentina_frutas.sql` y aplicarla con el MCP de Supabase (`apply_migration`). Revisar `get_advisors` y comprobar la fila con `execute_sql`. Reiniciar `next dev` por el `cacheLife("hours")` de `getGames()`. Verificación: `/juegos/serpentina` muestra «…buscando frutas de neón…» y el resto de la ficha sigue igual.
2. **Renombrado.** En `lib/games/serpentina/entities.ts` y `engine.ts`, renombrar el núcleo a fruta según la tabla «Renombrado». El dibujo sigue siendo el círculo magenta de la SPEC 09. Verificación: `npm run build` pasa, `grep -rnE "Core|CORE|\bcores?\b" lib/games/serpentina` no encuentra nada y una partida se juega igual que antes.
3. **Datos de las frutas.** Crear `lib/games/serpentina/fruits.ts` con `FruitKind`, `FRUIT_KINDS`, `FruitSprite`, `FRUIT_SPRITES` (6 matrices de 10×10 con los colores de la tabla) y `nextFruitKind()`. Todavía no se usa en el juego. Verificación: `npm run lint` pasa, y un script desechable con Node comprueba que cada matriz mide 10×10, que cada carácter tiene color y que 1 000 sorteos seguidos no repiten fruta y sacan las 6.
4. **Frutas en el juego.** `Fruit` recibe su `kind` y se dibuja con su matriz, con el halo de su color latiendo entre `FRUIT_GLOW_MIN` y `FRUIT_GLOW_MAX` cada `FRUIT_PULSE_PERIOD`. `spawnFruit()` elige la celda como hasta ahora y el tipo con `nextFruitKind(anterior)`. Ajustar las matrices con `/frontend-design` hasta que las 6 se distingan a simple vista en escritorio y a 375 px. Verificación: en el navegador aparecen las 6 frutas al ir comiendo, nunca dos iguales seguidas, nítidas y con el halo latiendo.
5. **Cierre.** Ejecutar `npm run build` y `npm run lint`. Guardar una partida y comprobar con `execute_sql` que entra una fila con `game_id = 'serpentina'`. Borrar después las filas de prueba y recorrer los criterios de aceptación en escritorio y a 375 px, con emulación táctil.

---

## Criterios de aceptación

**Catálogo**

- [ ] `npm run build` y `npm run lint` terminan sin errores.
- [ ] `/juegos/serpentina` muestra «Una serpiente de luz recorre la grilla buscando frutas de neón. Cada bocado la alarga y la hace más veloz. Un movimiento en falso y se devora a sí misma.».
- [ ] La ficha conserva el título SERPENTINA, «Crece sin morder tu propia cola.», ARCADE, el color verde y la portada `cover-snake`.
- [ ] `app/globals.css` no cambia.

**Frutas**

- [ ] Al empezar la partida aparece una fruta, y al comerla aparece otra en una celda libre, nunca sobre la serpiente.
- [ ] Al ir comiendo aparecen las 6 frutas: manzana, cereza, limón, naranja, sandía y uva, con los colores de la tabla.
- [ ] Nunca aparece la misma fruta dos veces seguidas.
- [ ] Cada fruta es una matriz de 10×10 píxeles cuadrados de 2 unidades que llena su celda, sin bordes borrosos en escritorio.
- [ ] A 375 px las 6 frutas se distinguen por su forma y su color.
- [ ] El halo de la fruta late entre 8 y 16 unidades cada 0,8 s, con el color de su cuerpo. La fruta no cambia de tamaño.
- [ ] Solo el cuerpo de la fruta tiene halo; hojas, tallos, brillos y pepitas no.
- [ ] La uva usa `#b14dff`, declarado en `lib/games/serpentina/fruits.ts`.

**Jugabilidad sin cambios**

- [ ] Comer cualquier fruta suma 10 puntos, alarga la serpiente una celda y la acelera igual que en la SPEC 09 (de 8 a 20 pasos/s).
- [ ] Controles, choques, pausa, FIN y JUGAR DE NUEVO funcionan igual que en la SPEC 09.
- [ ] El juego no carga imágenes: la pestaña Red no muestra ninguna petición de imagen desde `/juegos/serpentina/jugar`.
- [ ] El repo no contiene `fruits.png` ni `sprites.js`.
- [ ] `grep -rnE "Core|CORE|\bcores?\b" lib/games/serpentina` no encuentra nada.

**Tablero de puntuaciones**

- [ ] GUARDAR PUNTUACIÓN sigue insertando exactamente una fila con `game_id = 'serpentina'` y `user_id` nulo.
- [ ] Al terminar, no quedan filas de prueba de `serpentina` en `scores`.

---

## Decisiones

- **No:** usar `fruits.png` y `sprites.js`. Son arte extraído del Snake de Google, y la plataforma solo usa arte propio.
- **Sí:** pixel art original dibujado en el canvas. **No:** cargar imágenes; ningún juego del repo lo hace y no hay licencias que revisar.
- **Sí:** 6 frutas, incluida la uva. **No:** 3 o 5 frutas.
- **Sí:** morado `#b14dff` solo en `fruits.ts`, como el rojo `#ff3b5c` de CASCADA. **No:** token `--purple` en `app/globals.css`, que no lo usaría nadie más.
- **Sí:** matrices de 10×10 píxeles de 2 unidades. **No:** 5×5, que distingue peor las frutas. **No:** formas vectoriales, que pierden el aspecto arcade.
- **Sí:** todas las frutas valen 10. La puntuación, el máximo (11 970) y el leaderboard siguen siendo comparables con los de la SPEC 09. **No:** valor por fruta.
- **Sí:** sorteo al azar sin repetir la anterior, para que el cambio de fruta siempre se note. **No:** uniforme puro. **No:** orden fijo.
- **Sí:** late el halo, no el tamaño, para que el pixel art siga nítido.
- **Sí:** halo solo en el cuerpo y un `fill` por color, para no apilar sombras.
- **Sí:** renombrar `Core` a `Fruit` y sus derivados, para que el código diga lo que se ve.
- **Sí:** las matrices en `fruits.ts`, como `levels.ts` en BLOQUE BUSTER. **No:** dentro de `entities.ts`.
- **Sí:** migrar la `long_description` a «frutas de neón». **No:** «frutas pixeladas». **No:** redibujar `.cover-snake`.

---

## Riesgos identificados

| Riesgo | Mitigación |
| --- | --- |
| `getGames()` usa `cacheLife("hours")`: tras la migración, la web puede mostrar el texto anterior. | Reiniciar `next dev`. En producción, el despliegue compila con el catálogo nuevo. |
| A 375 px el CRT reduce el canvas y cada píxel de la fruta mide menos de 1 px CSS, así que el pixel art se suaviza. | Las 6 frutas se diferencian también por su color y su silueta. El paso 4 las ajusta mirando la captura a 375 px. |
| `shadowBlur` en cada píxel apila sombras y baja los FPS. | Halo solo en el trazo del cuerpo, con un `fill` por color: como mucho 4 trazos por fruta y 1 con sombra. |
| Una fruta mal dibujada se confunde con otra (limón y naranja, manzana y cereza). | Siluetas distintas: limón ovalado, naranja redonda con hoja, manzana con tallo y hoja, cereza doble con rabitos. |
| El renombrado deja alguna referencia a `core`. | El paso 2 lo verifica con `grep` y `npm run build`. |

---

## Qué **no** entra en esta spec

- Los assets descargados o cualquier arte de otro juego.
- Imágenes y spritesheets.
- Puntos por fruta, frutas especiales y power-ups.
- Cambios de jugabilidad de la SPEC 09.
- Redibujar la portada y el token `--purple`.
- El resto de juegos del catálogo.
