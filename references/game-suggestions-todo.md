# Sugerencias de juegos (TODO)

Memoria persistente del agente `game-planner` (`.claude/agents/game-planner.md`): una fila por cada juego sugerido para Arcade Vault, lo proponga la gente o el propio agente. El agente lee la tabla antes de sugerir y la actualiza antes de responder, así no repite juegos ya sugeridos o descartados. Solo sugiere: el diseño de cada juego y su spec se hacen después con `/add-game`.

Para añadir una sugerencia, díselo a Claude («Ana sugiere un juego de…») o añade una fila a mano con estado `pendiente`.

- **Sugerida por:** el nombre de la persona, «anónimo» si no consta, o `game-planner`.
- **Encaje:** sobre 14 (competitividad, partidas cortas, encaje técnico, controles, variedad, estética y coste, de 0 a 2 cada uno), o «no encaja».
- **Estado:** `pendiente` (sin evaluar) · `evaluada` · `recomendada` (la elegida por el agente en una ronda) · `aceptada` · `descartada` · `en spec (SPEC NN)` · `implementada`. Las decisiones del usuario se apuntan aquí, con fecha y motivo.

## Sugerencias

| Id | Fecha | Sugerida por | Juego | Categoría | Idea | Encaje | Por qué encaja | Estado |
| --- | --- | --- | --- | --- | --- | ---: | --- | --- |
| S-001 | 2026-12-17 | `game-planner` | DUELO PIXEL | VERSUS | Duelo de palas contra una escalera de rivales de la CPU, cada uno más rápido que el anterior. | 13/14 | Estrena VERSUS, es barato y aprovecha la ficha `duelo-pixel` del catálogo, aunque hay que quitar de su texto el modo a dos jugadores. | recomendada (2026-12-17) |
| S-002 | 2026-12-17 | `game-planner` | ÓRBITA | ARCADE | Una nave gira alrededor de un núcleo y salta entre tres anillos esquivando chatarra. | 13/14 | Mecánica que ningún juego jugable tiene, con tres acciones; necesita ficha nueva. | evaluada |
| S-003 | 2026-12-17 | `game-planner` | INVASORES | SHOOTER | Oleadas de enemigos en formación contra un cañón que se recalienta al disparar. | 12/14 | Aprovecha la ficha `invasores`, pero repite categoría con ASTEROIDES y cuesta más. | evaluada |
| S-004 | 2026-12-17 | `game-planner` | ESTELA | VERSUS | Un cometa de luz deja un muro detrás y tienes que encerrar a los rivales de la CPU antes de que te encierren a ti. | 14/14 | Estrena VERSUS con coste pequeño y la puntuación premia la estrategia, no solo los reflejos; se parece algo a SERPENTINA. | recomendada (2026-12-17) |
| S-005 | 2026-12-17 | `game-planner`, anónimo (el usuario) | RANARIA | ARCADE | Una rana sube sin fin cruzando carriles de tráfico y ríos, perseguida por la oscuridad. | 13/14 | Aprovecha la ficha `ranaria`, pero su texto describe un clásico comercial y hay que reescribirlo. | aceptada (2026-12-17: el usuario la propuso con el tema de game jam «Cruza la carretera y el río sin convertirte en papilla»; se diseña como POR UN PELO en `specs/game-jam/por-un-pelo/`, en Borrador y pendiente de revisión; se descartó la oscuridad que persigue por parecerse a un juego comercial) |
| S-006 | 2026-12-17 | `game-planner` | GRAVITÓN | ARCADE | Corres sin parar por un túnel e inviertes la gravedad entre suelo y techo con una sola tecla. | 13/14 | Mecánica nueva y de lo más barato; con una sola tecla la habilidad pesa algo menos. | evaluada |
| S-007 | 2026-12-17 | `game-planner` | ASCENSO | ARCADE | Una chispa rebota sola de plataforma en plataforma hacia lo alto de una torre infinita. | 13/14 | Plataformas en vertical, algo que la plataforma no tiene, con tres acciones. | evaluada |
| S-008 | 2026-12-17 | `game-planner` | ORBES | PUZZLE | Disparas orbes contra un techo de colores que baja; tres iguales estallan. | 13/14 | Refuerza PUZZLE, que solo tiene CASCADA. | evaluada |
| S-009 | 2026-12-17 | `game-planner` | BLINDADOS | VERSUS | Duelos de tanques contra la CPU, con disparos que rebotan y muros que se rompen. | 13/14 | Estrena VERSUS con combate táctico y rondas cortas. | evaluada |
| S-010 | 2026-12-17 | `game-planner` | DERRAPE | VERSUS | Carreras vistas desde arriba contra coches de la CPU; derrapar carga el turbo. | 13/14 | Carreras de un minuto con una puntuación que el leaderboard ordena bien. | evaluada |
| S-011 | 2026-12-17 | `game-planner` | DOMINIO | ARCADE | Trazas líneas para reclamar el 75 % de la arena mientras unas chispas cazan tu trazo. | 13/14 | El riesgo de cuánta área abrir separa bien a los jugadores. | evaluada |
| S-012 | 2026-12-17 | `game-planner` | DESCENSO | ARCADE | Posas un módulo en plataformas con multiplicador, con el combustible justo. | 13/14 | Intentos cortos de precisión con riesgo. | evaluada |
| S-013 | 2026-12-17 | `game-planner` | GLOTÓN | ARCADE | Laberintos que cambian en cada nivel, con tres centinelas que te persiguen y un pulso que los aturde. | 12/14 | Aprovecha la ficha `gloton`, pero su texto calca un clásico comercial y es de lo más caro. | evaluada |
| S-014 | 2026-12-17 | `game-planner` | TORRE | ARCADE | Apilas con una sola tecla bloques que van y vienen; lo que sobresale se corta. | 12/14 | Una sola acción y el más barato de todos. | evaluada |
| S-015 | 2026-12-17 | `game-planner` | FUSIÓN | PUZZLE | Deslizas un tablero de 5×5 para fusionar piezas iguales mientras caen bloques que estorban. | 12/14 | Refuerza PUZZLE con muy poco coste. | evaluada |
| S-016 | 2026-12-17 | `game-planner` | MAREA | PUZZLE | Inundas el tablero desde una esquina eligiendo colores, con cambios limitados. | 12/14 | El PUZZLE más barato, por turnos. | evaluada |
| S-017 | 2026-12-17 | `game-planner` | CRISTALIA | PUZZLE | Intercambias cristales para alinear tres o más contra un reloj de 90 s. | 12/14 | Contrarreloj corto y muy competitivo. | evaluada |
| S-018 | 2026-12-17 | `game-planner` | CIRCUITO | PUZZLE | Colocas piezas de circuito por delante de la energía que avanza por la placa. | 12/14 | Puzzle con presión de tiempo, aunque usa muchas acciones. | evaluada |
| S-019 | 2026-12-17 | `game-planner` | DETONA | VERSUS | Pones cargas explosivas en un laberinto de bloques contra tres rivales de la CPU. | 12/14 | Rondas cortas, pero de lo más caro. | evaluada |
| S-020 | 2026-12-17 | `game-planner` | CADENA | VERSUS | Juntas parejas de piezas que caen y cada cadena le manda escombros al pozo de la CPU. | 12/14 | Puzzle contra la CPU, pero caro. | evaluada |
| S-021 | 2026-12-17 | `game-planner` | BARRERA | SHOOTER | Lanzas interceptores contra misiles que caen sobre seis ciudades. | 12/14 | Oleadas cortas, con puntero opcional. | evaluada |
| S-022 | 2026-12-17 | `game-planner` | TÚNEL | SHOOTER | Un cañón recorre el borde de un túnel en perspectiva y dispara a lo que sube. | 12/14 | Estética vectorial ideal para el neón y oleadas cortas. | evaluada |
| S-023 | 2026-12-17 | `game-planner` | PETACO | ARCADE | Una mesa de petaco de neón con flippers, dianas y multiplicador. | 10/14 | Encaja con cambios: la mesa vertical cuesta encajarla en 4:3 y su física es lo más caro. | evaluada |
