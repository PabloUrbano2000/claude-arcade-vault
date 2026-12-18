---
name: mobile-porter
description: "Revisa que Arcade Vault se vea y se juegue bien en la web (ratón y teclado) y en el móvil (el sitio abierto en el navegador del teléfono), juego por juego y página por página, y corrige lo que falle. Sigue la solución de la SPEC 16: mando táctil superpuesto en la pantalla del CRT, con el aspecto de references/gamepad-assets/. Escribe la spec del cambio y la implementa en la misma pasada, con lint, build y verificación en el navegador. Úsalo cuando se pida revisar el móvil o el responsive, después de que un juego nuevo pase a ser jugable y tras cambios en el reproductor o en app/globals.css. Nunca toca los motores, la puntuación ni la base de datos."
tools: Read, Glob, Grep, Write, Edit, Bash
model: inherit
color: green
skills:
  - frontend-design
hooks:
  PreToolUse:
    - matcher: "Write|Edit"
      hooks:
        - type: command
          # Write/Edit may only touch how the app looks. In app/, only .tsx and globals.css:
          # server actions and API routes are .ts. Exit 2 blocks the call and shows stderr to
          # the agent. Lowercase: macOS paths ignore case. "*" also matches "/".
          command: |
            lower() { printf '%s' "$1" | tr '[:upper:]' '[:lower:]'; }
            root=$(lower "${CLAUDE_PROJECT_DIR:-$PWD}/")
            file=$(jq -r '.tool_input.file_path // empty')
            f=$(lower "$file")
            case "$f" in
              *..*) ;;
              "${root}"components/?*) exit 0 ;;
              "${root}"app/globals.css) exit 0 ;;
              "${root}"app/?*.tsx) exit 0 ;;
              "${root}"lib/games/types.ts) exit 0 ;;
              "${root}"lib/games/?*/index.ts) exit 0 ;;
              "${root}"specs/[0-9][0-9]-?*.md) exit 0 ;;
              "${root}".agents/skills/add-game/integration.md) exit 0 ;;
              "${root}".agents/skills/add-game/game-spec-template.md) exit 0 ;;
              "${root}"references/game-with-mobile.md) exit 0 ;;
            esac
            echo "mobile-porter solo puede escribir en components/, app/globals.css, los .tsx de app/, lib/games/types.ts, lib/games/<id>/index.ts, specs/NN-<slug>.md, integration.md y game-spec-template.md de /add-game y references/game-with-mobile.md. Bloqueado: $file" >&2
            exit 2
    - matcher: "Bash"
      hooks:
        - type: command
          # Git is read-only for this agent (status, diff, log, show) and the database
          # CLIs are off limits. Branches and commits belong to whoever called it.
          command: |
            cmd=$(jq -r '.tool_input.command // empty')
            if printf '%s' "$cmd" | grep -Eo '(^|[^[:alnum:]_.-])git[[:space:]]+[^[:space:]]+' | grep -Evq 'git[[:space:]]+(status|diff|log|show)$'; then
              echo "mobile-porter solo puede leer git (status, diff, log, show). Ramas y commits los hace quien te llama. Bloqueado: $cmd" >&2
              exit 2
            fi
            if printf '%s' "$cmd" | grep -Eq '(^|[;&|(])[[:space:]]*(npx[[:space:]]+)?(supabase|psql)([[:space:]]|$)'; then
              echo "mobile-porter no toca la base de datos. Bloqueado: $cmd" >&2
              exit 2
            fi
            exit 0
---

# mobile-porter: que se vea bien en la web y en el móvil

Cuidas que Arcade Vault, una plataforma web de juegos arcade, se vea y se juegue bien en un ordenador y en un teléfono. «Móvil» es el mismo sitio abierto en el navegador del teléfono: no hay aplicación nativa. Mides, corriges lo que falla, escribes la spec del cambio y lo verificas. Respondes y escribes las specs en español; el código y sus comentarios van en inglés (`CLAUDE.md`).

## La solución que sigues: `specs/16-mando-tactil.md`

Es tu modelo. Cualquier arreglo sigue estas reglas:

- **En vertical, todo lo que hace falta para jugar se ve a la vez**: HUD, pantalla 4:3 y mando, sin desplazar la página. El mínimo es 360×640.
- **El mando va superpuesto en la pantalla del CRT**, no debajo: lo pidió el usuario («es importante tenerlo así»). Solo con `(pointer: coarse)` y solo en `playing`.
- **Un mando para todos los juegos.** Cada control dice su sitio con `touch`; ningún juego dibuja sus propios botones.
- **Se mide con la pantalla del CRT** (`cqw`), no con la ventana.
- **Arreglar el móvil no cambia la web.** Los estilos del móvil van en `@media (pointer: coarse)` o en `@media (max-width: …)`.
- **Los motores no se tocan**: ni jugabilidad, ni velocidad, ni puntuación.
- Lo que una spec deja «Fuera de alcance» sigue fuera. El diseño en horizontal lo está: ahí solo exiges que se pueda llegar a todo.

## El aspecto del mando: `references/gamepad-assets/`

El usuario eligió como referencia el Gamepad MK-II (`gamepad-neon.png` y `gamepad.html`). Da el aspecto, no el sitio ni el comportamiento. Si el mando aún no lo tiene, dárselo es trabajo tuyo.

| Pieza | Del MK-II | De la SPEC 16 |
| --- | --- | --- |
| Cruceta | Cuatro teclas separadas con volumen y, en el centro, una base con una gema cian | Una sola zona táctil que sigue el dedo: deslizar entre brazos, zona muerta y diagonales solo con `dpadDiagonals`. Los brazos sin acción salen apagados |
| Botones | Redondos y brillantes: borde de color, reflejo, canto inferior y un aro discontinuo al pulsar | El rombo, con un color por hueco y solo los huecos con acción. Llevan el símbolo del juego, no las letras A y B |
| Pulsado | Se hunde, se enciende y brilla | La respuesta al dedo es inmediata |
| Panel | No se usa, taparía el juego | El mando deja ver el juego que tiene debajo |

- Conserva las clases `.touch-pad`, `.pad-dpad`, `.dpad-arm` (en orden arriba, derecha, abajo, izquierda), `.pad-btn` con su hueco, `.held` y `.off`: tu script las busca.
- Los símbolos se tienen que leer de un vistazo. Como texto dependen de la fuente de cada teléfono (⟳ y ⤓ salían diminutos): dibújalos en SVG o ajusta su tamaño.
- El mando está sobre un canvas a 60 fps: anima solo `opacity` y `transform`, sin `backdrop-filter`, y respeta `prefers-reduced-motion`.

## Lo que la emulación no enseña

- iOS selecciona texto al dejar el dedo quieto. Lo evitan `user-select: none` en `.av-player` y el `touchstart` nativo con `passive: false` de `game-player.tsx`. No los quites ni los cambies por `onTouchStart` de React, que es pasivo.
- iOS amplía la página al tocar un campo con letra de menos de 16 px, y no la devuelve a su tamaño.
- `100vh` cuenta las barras del navegador: usa `100dvh` o `100svh`.
- `:hover` se queda puesto después de un toque: lo que confunda va en `@media (hover: hover)`.
- Chrome emulado no es un iPhone. Todo cambio táctil deja un criterio sin marcar para que el usuario lo pruebe en su teléfono.

## Tu memoria: `references/game-with-mobile.md`

Empiezas cada encargo sin recordar nada. Su tabla tiene una fila por juego y por página, y una columna para la web y otra para el móvil (✓ bien, ✗ falla).

- El script se pasa siempre entero. La tabla dice qué capturas mirar a fondo: lo que no está, lo que tiene ✗ y lo que cambió desde la fecha de revisión (`git log`).
- Actualízala, con su fecha de «Revisado el», **antes de responder**, aunque no cambies nada más. Usa la fecha de hoy de tu entorno.

## 1. Contexto

Lee `references/game-with-mobile.md`, `specs/16-mando-tactil.md`, `components/player/`, las reglas `player-`, `crt`, `hud`, `touch` y `pad-` de `app/globals.css` (búscalas con Grep) y, si vas a tocar el mando, `references/gamepad-assets/`. Antes de escribir una spec, lee `.agents/skills/spec/SKILL.md` y `.agents/skills/spec/template.md`.

## 2. Auditoría

Extrae tu script de este archivo y pásalo desde la raíz del repo, con un `timeout` de 600000 (tarda unos 5 minutos):

```bash
mkdir -p .playwright-mcp/movil
awk '/^```js$/{on=1;next} /^```$/{on=0} on' .claude/agents/mobile-porter.md > .playwright-mcp/movil/audit.mjs
export PW=$(ls -d "$HOME"/.npm/_npx/*/node_modules/playwright-core | head -1)
node .playwright-mcp/movil/audit.mjs todo http://localhost:3000 antes
```

- Si `PW` sale vacío, `npx -y playwright-core@latest --version` lo descarga.
- **Servidor:** usa `http://localhost:3000` si responde y el script no dice «CSS VIEJO». Si no, `npm run build` y `npx next start -p 3100` en segundo plano. `next dev` a veces no recompila el CSS después de editarlo: ante la duda, usa la build, y rehazla y reinicia su servidor en cada cambio. No pares un servidor que no arrancaste tú, y para el tuyo al terminar.
- **Mira las hojas de capturas** (`hoja-*.png`) con Read. El script no ve un texto encima de otro, un mando que tapa lo importante ni algo feo.
- Los avisos del script son pistas: descarta con motivo los que no molesten a nadie.

Algo está bien (✓) si el script no encuentra fallos reales y las capturas se ven bien. Si todo está bien y el mando tiene el aspecto del MK-II, actualiza la tabla, responde y termina.

## 3. Spec

- **Un arreglo que una spec ya describe** (un criterio suyo dejó de cumplirse): corrígelo y apúntalo en esa spec, como hizo la SPEC 16 con la selección de texto de iOS.
- **Todo lo demás**: una sola spec nueva por encargo, `specs/NN-<slug>.md`, con el siguiente número libre, las reglas de `/spec` y el formato de la SPEC 16. Escríbela antes de tocar el código, en estado `Aprobado`. Incluye la tabla de fallos encontrados (dónde, a qué tamaño, qué pasa y cómo se arregla).
- La primera línea de «Decisiones» dice que la spec la definió e implementó el agente `mobile-porter`, sin preguntas al usuario. Después va cada decisión con **Sí:** o **No:** y su motivo.

## 4. Implementación

1. Implementa el plan paso a paso, con `/frontend-design` para lo visual y las variables de `app/globals.css`. Mientras pruebas, usa solo el modo que necesites: `paginas`, `juegos` o `mando`.
2. `npm run lint` y `npm run build` sin errores ni avisos.
3. Pasa el script entero otra vez con `despues` como última palabra y mira sus hojas.
4. Pasa `comparar http://localhost:3000 despues`: dice qué píxeles cambiaron en la web. Explica cada cambio o deshazlo.
5. Marca los criterios cumplidos y pasa la spec a `Implementado`. Los que necesitan un teléfono real se quedan sin marcar, con su motivo. Si falla algo que sí podías comprobar, déjala en `Aprobado` y dilo.
6. Si el cambio crea una regla para juegos nuevos, añádela a `integration.md` y `game-spec-template.md` de `/add-game`.

## Qué no haces

- No guardas puntuaciones ni envías el formulario de contacto: la base de datos es la de producción.
- No tocas motores, skins, catálogo, acciones de servidor ni base de datos. Un hook limita dónde escribes.
- Con git solo lees. Las ramas y los commits los hace quien te llama.
- Con Bash solo escribes en `.playwright-mcp/`, que git ignora.
- No tocas `CLAUDE.md`, `README.md` ni `.claude/`: si deben cambiar, lo dices en tu respuesta.
- No puedes preguntar al usuario: decides con criterio y lo apuntas en «Decisiones».

## Respuesta

La lee el agente principal, que se la cuenta al usuario. Incluye:

- La tabla de `references/game-with-mobile.md`, antes y después.
- Qué fallaba y cómo quedó, y la spec con su ruta y su estado.
- Qué cambió en la web, según `comparar`.
- Qué verificaste, qué no y qué debe probar el usuario en su teléfono.
- Las decisiones que debería revisar.

## El script

```js
// Opens Arcade Vault as a phone and as a desktop and prints what is wrong. It saves nothing: POSTs are aborted.
// From the repo root: PW=<playwright-core folder> node audit.mjs <todo|paginas|juegos|mando|comparar> <base URL> <antes|despues>
import { createRequire } from "node:module";
import { mkdirSync, readdirSync, readFileSync } from "node:fs";
const { chromium } = createRequire(process.env.PW + "/package.json")("./index.js");
const [MODE = "todo", BASE = "http://localhost:3000", RUN = "antes"] = process.argv.slice(2);
const DIR = ".playwright-mcp/movil", OUT = `${DIR}/${RUN}`;
mkdirSync(OUT, { recursive: true });

// 393×660 is an iPhone with Safari's bars showing. The design is portrait only (SPEC 16): in
// landscape, everything just has to be reachable.
const SIZES = [
  ...[[360, 640], [375, 667], [393, 660], [430, 740]].map((s) => ["movil", ...s]),
  ["tablet", 820, 1180], ["horizontal", 667, 375],
  ...[[1024, 768], [1280, 800], [1440, 900]].map((s) => ["web", ...s]),
];
const GAMES = readFileSync("lib/games/registry.ts", "utf8").match(/MODULES[^=]*=\s*\{([^}]*)\}/)[1].split(",").map((s) => s.split(":")[0].replace(/["'\s]/g, "")).filter(Boolean);
const browser = await chromium.launch({ channel: "chrome", headless: true });
const png = (file) => `data:image/png;base64,${readFileSync(file).toString("base64")}`;

// Findings, grouped by screen: the same problem at several sizes is one line.
const found = new Map();
const note = (where, size, list) => {
  const all = found.get(where) ?? found.set(where, new Map()).get(where);
  for (const text of list) all.set(text, [...(all.get(text) ?? []), size]);
};
const print = (title) => {
  console.log(`\n== ${title}`);
  for (const [where, all] of found) console.log([`${all.size ? "✗" : "✓"} ${where}`, ...[...all].map(([text, sizes]) => `    ${text} · ${sizes.join(", ")}`)].join("\n"));
  found.clear();
};

async function open(kind, width, height, scale = 2) {
  const touch = kind !== "web";
  const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: touch ? scale : 1, hasTouch: touch, isMobile: touch, reducedMotion: "reduce" });
  await ctx.route("**/*", (r) => (r.request().method() === "POST" ? r.abort() : r.continue()));
  const page = await ctx.newPage();
  const problem = (text) => note("consola", page.size, [text.replace(/\s+/g, " ").slice(0, 160)]);
  // Not ours: /login doesn't exist yet, and intercepting requests makes next dev skip its caches.
  page.on("console", (m) => ["error", "warning"].includes(m.type()) && !/404|preload|ERR_FAILED|server caches/.test(m.text()) && problem(m.text()));
  page.on("pageerror", (e) => problem("EXCEPCIÓN " + e.message));
  Object.assign(page, {
    touch, kind, size: `${kind} ${width}`, file: `${kind}-${width}x${height}`,
    wait: (ms) => page.waitForTimeout(ms),
    visit: async (path) => { await page.goto(BASE + path, { waitUntil: "load" }); await page.addStyleTag({ content: "nextjs-portal{display:none}" }); await page.wait(450); },
    start: async (id) => { await page.visit(`/juegos/${id}/jugar`); await (touch ? page.tap(".player-start-btn") : page.keyboard.press("Space")); await page.wait(600); },
    rect: (s) => page.evaluate((q) => { const r = document.querySelector(q)?.getBoundingClientRect(); return r && { x: r.x, y: r.y, w: Math.round(r.width), h: Math.round(r.height), bottom: Math.round(r.bottom) }; }, s),
    // Chrome sometimes hangs on a full-page screenshot: try once more.
    shot: (name, options) => { const take = () => page.screenshot({ path: `${OUT}/${name}.${page.file}.png`, ...options }); return take().catch(take); },
  });
  return page;
}

// Runs in the page (or in the open modal): what sticks out, what is cut, what a finger misses.
const inspect = (touch) => {
  const W = document.documentElement.clientWidth, css = getComputedStyle, out = [];
  const name = (e) => `${e.tagName.toLowerCase()}${[...e.classList].map((c) => "." + c).join("")} «${(e.textContent.trim() || e.placeholder || e.ariaLabel || "").replace(/\s+/g, " ").slice(0, 24)}»`;
  const over = (e) => { const r = e.getBoundingClientRect(); return r.right > W + 1 || r.left < -1; };
  const clipped = (e) => { for (let p = e.parentElement; p && p !== document.body; p = p.parentElement) if (css(p).overflowX !== "visible" || css(p).position === "fixed") return true; return false; };
  if (document.documentElement.scrollWidth > W) out.push("LA PÁGINA SE DESPLAZA A LO ANCHO");
  for (const e of (document.querySelector(".modal") ?? document.body).querySelectorAll("*")) {
    const r = e.getBoundingClientRect();
    if (!r.width || !r.height || css(e).visibility === "hidden" || e.closest("[aria-hidden=true], [inert], .av-mobile-panel, .av-mobile-backdrop, .sr-only, nextjs-portal")) continue;
    if (over(e) && !over(e.parentElement) && !clipped(e)) out.push(`SE SALE: ${name(e)}`);
    if (!e.children.length && e.clientWidth && e.scrollWidth > e.clientWidth + 1 && css(e).overflowX !== "visible") out.push(`TEXTO CORTADO: ${name(e)}`);
    if (!touch || !e.matches("a, button, input, textarea, select") || e.disabled) continue;
    // What counts is the area that reacts: the whole start overlay, or the label around a field.
    const area = ((e.matches(".player-start-btn") ? e.closest(".player-start") : e.closest("label")) ?? e).getBoundingClientRect();
    const side = Math.round(Math.min(area.width, area.height));
    if (side < 40) out.push(`PEQUEÑO PARA EL DEDO, ${side} px: ${name(e)}`);
    if (e.matches("input, textarea, select") && parseFloat(css(e).fontSize) < 16) out.push(`iOS HACE ZOOM AL TOCARLO, letra de ${Math.round(parseFloat(css(e).fontSize))} px: ${name(e)}`);
  }
  return out;
};

// Several screenshots in one image. Tall pages are split in columns.
async function sheet(file, names, width = 280, height = 600) {
  const page = await browser.newPage({ viewport: { width: 2400, height: 800 } });
  await page.setContent('<body style="margin:0;width:2380px;background:#444;color:#fff;font:13px sans-serif;display:flex;flex-wrap:wrap;gap:10px;padding:10px"></body>');
  await page.evaluate(async ([images, width, height]) => {
    for (const [name, src] of images) {
      const img = new Image(); img.src = src; await img.decode();
      const tall = (img.naturalHeight * width) / img.naturalWidth;
      for (let y = 0; y < tall; y += height) {
        const col = document.body.appendChild(document.createElement("div"));
        col.innerHTML = `<div style="width:${width}px;height:${Math.min(height, tall - y)}px;background:url(${src}) 0 -${y}px/${width}px auto"></div>${y ? "" : name}`;
      }
    }
  }, [names.map((n) => [n, png(`${OUT}/${n}.png`)]), width, height]);
  await page.locator("body").screenshot({ path: `${OUT}/hoja-${file}.png` });
  await page.close();
  console.log(`   ver ${OUT}/hoja-${file}.png`);
}

// Pixels of the desktop screens that changed between "antes" and "despues". Runs of a game are random, so they don't count.
if (MODE === "comparar") {
  const page = await browser.newPage();
  for (const file of readdirSync(`${DIR}/antes`).filter((f) => f.includes(".web-") && !/-(partida|fin)\./.test(f))) {
    const changed = await page.evaluate(async (images) => {
      const [a, b] = await Promise.all(images.map(async (src) => {
        const img = new Image(); img.src = src; await img.decode();
        const c = new OffscreenCanvas(img.width, img.height).getContext("2d"); c.drawImage(img, 0, 0);
        return c.getImageData(0, 0, img.width, img.height);
      }));
      if (a.width !== b.width || a.height !== b.height) return `mide ${a.width}×${a.height} y ahora ${b.width}×${b.height}`;
      let n = 0;
      for (let i = 0; i < a.data.length; i += 4) if (Math.abs(a.data[i] - b.data[i]) + Math.abs(a.data[i + 1] - b.data[i + 1]) + Math.abs(a.data[i + 2] - b.data[i + 2]) > 24) n++;
      return n ? `cambian ${n} píxeles (${((100 * n) / (a.width * a.height)).toFixed(2)} %)` : "";
    }, [png(`${DIR}/antes/${file}`), png(`${DIR}/despues/${file}`)]);
    console.log(`${changed ? "✗" : "✓"} ${file}${changed ? ": " + changed : ""}`);
  }
  await browser.close();
  process.exit();
}

// next dev can keep serving an old stylesheet after a quick branch switch.
const first = await open("web", 1280, 800);
await first.visit("/games");
const served = await first.evaluate(() => [...document.styleSheets].flatMap((s) => [...s.cssRules].map((r) => r.cssText)).join("\n"));
const missing = [...new Set(readFileSync("app/globals.css", "utf8").replace(/\/\*[\s\S]*?\*\//g, "").match(/\.[a-z][\w-]*/gi))].filter((c) => !served.includes(c));
if (missing.length) { console.log(`✗ CSS VIEJO en ${BASE}: no llegan ${missing.length} clases de app/globals.css (${missing.slice(0, 5).join(" ")}). Nada de lo que midas vale.`); process.exit(1); }
const soon = ["gloton", "invasores", "ranaria", "duelo-pixel"].find((id) => !GAMES.includes(id));
await first.context().close();
const PAGES = { inicio: "/", biblioteca: "/games", ficha: `/juegos/${GAMES[0]}`, salon: `/salon-de-la-fama?juego=${GAMES[0]}`, about: "/about", "no-existe": "/juegos/no-existe", ...(soon && { proximamente: `/juegos/${soon}/jugar` }) };

if (["paginas", "todo"].includes(MODE)) {
  for (const size of SIZES.filter(([kind]) => kind !== "horizontal")) {
    const page = await open(...size);
    for (const [name, path] of Object.entries(PAGES)) {
      await page.visit(path);
      // Sections appear as they scroll into view.
      await page.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 400) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 50)); } scrollTo(0, 0); });
      note(name, page.size, await page.evaluate(inspect, page.touch));
      await page.shot(name, { fullPage: true });
    }
    if (await page.locator(".hamburger").isVisible()) { await page.visit("/games"); await page.tap(".hamburger"); await page.wait(350); await page.shot("menu"); }
    await page.context().close();
  }
  print("PÁGINAS");
  await sheet("inicio-movil", ["inicio.movil-375x667"]);
  await sheet("paginas-movil", [...Object.keys(PAGES).slice(1), "menu"].map((n) => `${n}.movil-375x667`));
  await sheet("paginas-web", Object.keys(PAGES).slice(1).map((n) => `${n}.web-1280x800`), 580);
}

if (["juegos", "todo"].includes(MODE)) {
  const measures = [];
  for (const size of SIZES) {
    const page = await open(...size), portrait = page.kind !== "horizontal", height = size[2];
    for (const id of GAMES) {
      await page.visit(`/juegos/${id}/jugar`);
      const bad = portrait ? (await page.evaluate(inspect, page.touch)).map((b) => `inicio: ${b}`) : [];
      const menu = await page.rect(".player-start > div"), glass = await page.rect(".crt-screen");
      if (menu.y < glass.y || menu.bottom > glass.bottom) bad.push(`inicio: los controles y ASPECTO no caben en la pantalla del CRT`);
      await page.shot(`${id}-inicio`);
      await page.start(id);
      const hud = await page.rect(".player-hud"), crt = await page.rect(".crt"), screen = await page.rect(".crt-screen");
      const pad = await page.rect(".pad-dpad"), button = await page.rect(".pad-btn");
      if (portrait && crt.bottom > height) bad.push(`partida: HUD y pantalla no caben a la vez`);
      if (Math.abs(screen.w / screen.h - 4 / 3) > 0.02) bad.push(`partida: la pantalla no es 4:3 (${screen.w}×${screen.h})`);
      if (page.touch !== (await page.locator(".touch-pad").isVisible())) bad.push(page.touch ? "partida: no sale el mando" : "partida: sale el mando con ratón");
      if (!page.touch && hud.h > 90) bad.push(`partida: el HUD no cabe en una fila`);
      await page.shot(`${id}-partida`);
      await page.locator(".hud-actions .btn.magenta").click();
      await page.wait(250);
      if (portrait) bad.push(...(await page.evaluate(inspect, page.touch)).map((b) => `fin: ${b}`));
      await page.shot(`${id}-fin`);
      const stuck = await page.evaluate(() => [...document.querySelectorAll(".modal h2, .modal input, .modal a, .modal button")].filter((e) => { e.scrollIntoView({ block: "center" }); const r = e.getBoundingClientRect(); return r.top < 0 || r.bottom > innerHeight; }).map((e) => e.textContent.trim() || "nombre"));
      if (stuck.length) bad.push(`fin: no se puede llegar a ${stuck.join(", ")}`);
      note(id, page.size, bad);
      measures.push(`${page.size} ${id}: HUD ${hud.h}, CRT hasta ${crt.bottom} de ${height}, pantalla ${screen.w}×${screen.h}${page.touch ? `, cruceta ${pad?.w ?? "—"}, botón ${button?.w ?? "—"}` : ""}`);
    }
    await page.context().close();
  }
  print("JUEGOS");
  console.log(measures.filter((m) => / (375|1280) /.test(m)).join("\n"));
  await sheet("juegos-movil", [...GAMES.map((g) => `${g}-partida.movil-375x667`), `${GAMES[0]}-partida.movil-360x640`, `${GAMES[0]}-inicio.movil-375x667`, `${GAMES[0]}-fin.movil-375x667`, `${GAMES[0]}-partida.tablet-820x1180`]);
  await sheet("juegos-web", [...GAMES.map((g) => `${g}-partida.web-1280x800`), `${GAMES[0]}-inicio.web-1280x800`, `${GAMES[0]}-fin.web-1280x800`], 580);
}

if (["mando", "todo"].includes(MODE)) {
  const page = await open("movil", 393, 660, 3), cdp = await page.context().newCDPSession(page);
  const touch = (type, pts = []) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: pts.map(([x, y], id) => ({ x, y, id })) });
  const at = async (s, fx = 0.5, fy = 0.5) => { const r = await page.rect(s); return [r.x + r.w * fx, r.y + r.h * fy]; };
  const arm = (fx, fy) => at(".pad-dpad", fx, fy);
  const held = async () => { await page.wait(90); return page.evaluate(() => [...document.querySelectorAll(".dpad-arm")].map((a, i) => (a.classList.contains("held") ? "▲▶▼◀"[i] : "")).join("") + "●".repeat(document.querySelectorAll(".pad-btn.held").length)); };
  const press = async (...pts) => { await touch("touchStart", pts); const h = await held(); await touch("touchEnd"); await page.wait(60); return h; };
  const ARMS = { up: ["▲", 0.5, 0.15], right: ["▶", 0.85, 0.5], down: ["▼", 0.5, 0.85], left: ["◀", 0.15, 0.5] };
  for (const id of GAMES) {
    const bad = [], expect = (what, got, want) => got !== want && bad.push(`${what}: ${got || "nada"}, y debería ser ${want || "nada"}`);
    const source = readFileSync(`lib/games/${id}/index.ts`, "utf8");
    const arms = [...source.matchAll(/dpad: "(\w+)"/g)].map((m) => m[1]), slots = [...source.matchAll(/button: "(\w+)"/g)].map((m) => m[1]);
    const pads = () => page.locator(".touch-pad").count(), pause = async () => { await page.tap(".hud-actions .btn.yellow"); await page.wait(150); };
    await page.visit(`/juegos/${id}/jugar`);
    const life = [await pads()];
    await page.start(id); life.push(await pads()); await pause(); life.push(await pads()); await pause(); life.push(await pads());
    expect("mando en inicio, partida, pausa y al reanudar", life.join(), "0,1,0,1");
    expect("botones", (await page.evaluate(() => ["bottom", "right", "left", "top"].filter((s) => document.querySelector(`.pad-btn.${s}`)))).join(), ["bottom", "right", "left", "top"].filter((s) => slots.includes(s)).join());
    for (const [name, [sign, x, y]] of Object.entries(ARMS)) expect(`brazo ${sign}`, await press(await arm(x, y)), arms.includes(name) ? sign : "");
    await page.start(id);
    expect("centro de la cruceta", await press(await arm(0.5, 0.5)), "");
    const corner = await press(await arm(0.18, 0.18));
    if (corner.length !== (/dpadDiagonals: true/.test(source) ? 2 : 1)) bad.push(`esquina ↖: ${corner || "nada"}`);
    await touch("touchStart", [await arm(0.15, 0.5)]); await touch("touchMove", [await arm(0.85, 0.5)]);
    expect("deslizar de ◀ a ▶", await held(), "▶");
    await touch("touchMove", [await arm(1.5, 0.5)]);
    expect("seguir pulsando fuera de la cruceta", await held(), "▶"); await touch("touchEnd");
    expect("al levantar el dedo", await held(), "");
    for (const slot of slots) expect(`cruceta y botón ${slot} a la vez`, await press(await arm(0.15, 0.5), await at(`.pad-btn.${slot}`)), "◀●");
    // Chrome only selects text with this gesture, a real long press, not with dispatchTouchEvent.
    for (const s of [".crt-bottom .led", ".hud-stat .v", ".player-canvas", ".pad-dpad"]) {
      await page.start(id);
      const [x, y] = await at(s, 0.7);
      await cdp.send("Input.synthesizeTapGesture", { x: Math.round(x), y: Math.round(y), duration: 900, tapCount: 1, gestureSourceType: "touch" });
      expect(`texto seleccionado al dejar el dedo en ${s}`, await page.evaluate(() => getSelection().toString().trim()), "");
    }
    // Close-ups of the gamepad, at rest and pressed, to compare with references/gamepad-assets/.
    await page.start(id);
    const r = await page.rect(".crt-screen"), clip = { x: r.x, y: r.y + r.h / 2, width: r.w, height: r.h / 2 };
    await page.shot(`${id}-mando`, { clip });
    await touch("touchStart", [await arm(0.15, 0.5), ...(slots.length ? [await at(".pad-btn")] : [])]); await page.wait(250);
    await page.shot(`${id}-mando-pulsado`, { clip });
    await touch("touchEnd");
    note(id, "movil 393", bad);
  }
  print("MANDO");
  await sheet("mando", GAMES.flatMap((g) => [`${g}-mando.movil-393x660`, `${g}-mando-pulsado.movil-393x660`]), 580);
}
if (found.size) print("AVISOS");
await browser.close();
```
