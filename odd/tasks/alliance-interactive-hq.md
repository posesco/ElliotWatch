# Base de La Alianza — Modo Operaciones (v4 Interactivo)

- Feature: `alliance-interactive-hq`; locator: `odd/tasks/alliance-interactive-hq.md`.
- Branch: `feat/alliance-interactive-hq` (creada desde `master` actualizado `d32e0f1`).
- Objetivo: llevar **Base de La Alianza** (Elliot Speakerman & Papá TV Man) a una experiencia 10x más divertida e interactiva para Elliot (7 años) sin perder ni romper la estética cómic, evoluciones (`evo-1/2/3`), horarios, voz ni tests existentes (55/55).
- TDD: `off` (heredado del repositorio); verificación por unidad: `npm test && npm run typecheck && npm run lint && npm run build`.
- Engram mirror: `pending (unknown_project: "elliotwatch" rechazado por mem_save)`.
- RDD: `unavailable/unassessable (active runtime antigravity not supported by immutable receipt review; supported: claude-code, opencode, codex)`. No se modifica el modo ni se presume aprobación.
- Restricciones: cero dependencias npm nuevas; UI en español neutro ("tú"); respetar `prefers-reduced-motion`, WCAG AA y el sueño de los avatares; sin push ni PR.

## Specs

- S1 (Progresión, medallas, FX y audio): Store persistente (`elliot-alliance-progress-v1`) con Energía de La Alianza ⚡, 4 rangos (`Agente Novato` → `Comandante Titán`), 6 medallas desbloqueables con banner cómic, motor `#effects-layer` limitado y respetuoso de `prefers-reduced-motion`, y efectos Web Audio para poderes, combo, Skibidi flush, alerta, cameos, victoria y mesa sónica.
- S2 (Simulador temporal y 3 escenarios): Deslizador `0..1440` min (paso `15`) con accesos rápidos y `Volver al ahora`, cálculo memoizado O(1) de coincidencia despierto/dormido (`Alianza Activa` / `Base en Recarga`), y selector en vivo de las 3 imágenes de base ya presentes en `src/assets/images/`.
- S3 (Portal direccional, poderes y Combo Titán): 5 transmisiones temáticas en el portal conservando todos los IDs/clases y el toast por defecto (`¡Teletransportando onda de cariño!`), cambio de dirección `CO ↔ ES`, botones de poder `Onda Sónica` (Speakerman) y `Rayo TV` (TV Man) con burbujas cómicas, respeto estricto al sueño y **Combo de La Alianza** al activar ambos poderes en < 4.5 s.
- S4 (¡Alerta Skibidi! y cameos interactivos): Plungerman, G-Man, Dron Cámara y Helicóptero clicables/tecleables con cooldown de recompensa; capa `#battle-layer` con invasores Skibidi SVG atrapables (Normal, Jet, Mini G-Man) en modo ambiente y en oleada cronometrada de 25 s (`🚨 Alerta Skibidi`) con récord persistido.
- S5 (Misión Reloj de La Alianza): Mini-juego modal de 3 niveles (`easy` Cadete, `medium` Agente, `hard` Titán) con voz en español neutro, arrastre directo de agujas + botones táctiles (`-1 h`, `+1 h`, `-5 min`, `+5 min`), pistas educativas y bonus de racha.
- S6 (Mesa Sónica de Speakerman + Cuartel + Docs + QA): Soundboard de 6 pads + loop rítmico opcional (`118 BPM`, se detiene al cerrar/silenciar), modal Cuartel con rango, estadísticas, selector visual de 3 bases y 6 medallas, actualización de `README.md` y QA real en Chromium headless (`1440×960` y `390×844`).

## Tasks

- [x] T1 — S1 — Route: direct inline — Core Alliance progression, achievements, comic FX, and audio SFX — Commit: `4ea6929` (62/62 tests, typecheck, lint, build PASS)
- [x] T2 — S2 — Route: direct inline — Time simulator, 3-base backdrop switcher, and together scanner — Commit: `476946c` (66/66 tests, typecheck, lint, build PASS)
- [x] T3 — S3 — Route: direct inline — Portal transmissions, Speakerman/TV Man powers, and Alliance combo — Commit: `33a45ff` (71/71 tests, typecheck, lint, build PASS)
- [x] T4 — S4 — Route: direct inline — Interactive Alliance cameos and 25s Skibidi defense wave — Commit: `c128755` (73/73 tests, typecheck, lint, build PASS)
- [x] T5 — S5 — Route: direct inline — 3-level Alliance analog clock training game — Commit: `5dbc89e` (77/77 tests, typecheck, lint, build PASS)
- [x] T6 — S6 — Route: direct inline — Speakerman soundboard, HQ badges modal, docs, and Chromium QA — Commit: pending (this commit)

## Verification Summary

- Base verificada: `master` actualizado desde `origin` (`d32e0f1`, Base de La Alianza).
- Suite completa: `npm test` PASS (**12 archivos, 77/77 tests** — incluye todos los 55 tests previos de Base de La Alianza sin regresiones).
- Tipos, lint, build y diff: `npm run typecheck`, `npm run lint`, `npm run build` (`dist/sw.js`, 9 entradas precacheadas, las 3 imágenes reales de escenarios empaquetadas) y `git diff --check` PASS.
- QA real en Chromium headless (`1440×960` escritorio + `390×844` móvil):
  - Primera pasada detectó que `.wave-hud-slot` y `.time-machine-dock` necesitaban `position: relative; z-index: 4;` para quedar por encima del fondo; corregido y re-verificado visualmente en capturas.
  - Segunda pasada: `consoleErrors: []`, `duplicateSvgIds: []`, escritorio `overflowX: -15` (sin desbordamiento), móvil `overflowX: 0`.
  - Smoke interactivo PASS: Titan Speakerman + `Onda Sónica`, oleada `¡Alerta Skibidi!` (barra 25 s visible + Mini G-Man Dorado `+5 ⚡` atrapable), cambio de escenario a `Cuartel de La Alianza`, envío de `Saludo Plunger` por portal con medalla `Primer Portal` y burbuja de sueño en Papá TV Man, Mesa Sónica de Speakerman, Misión Reloj de La Alianza y Cuartel con las 3 bases y 6 medallas.
- RDD: `unavailable/unassessable` (runtime `antigravity` no soportado por immutable receipt review; no se cambió el modo ni se presume aprobación).
- Engram mirror: `pending` (`unknown_project: "elliotwatch"` en `mem_save`).

## Log

- L1: User requested interactive upgrade on latest `master` ("Base de La Alianza: Elliot Speakerman y Papá TV Man") and authorized `git pull origin master` (`d32e0f1`).
- L2: Baseline on `master` (`d32e0f1`) verified: `npm test` PASS (6 test files, 55/55 tests).
