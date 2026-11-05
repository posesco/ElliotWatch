# Feature: ElliotWatch v2 — Educativo, Interactivo y Profesional

- **Feature ID:** `elliot-watch-v2`
- **Locator:** `odd/tasks/elliot-watch-v2.md`
- **Engram Topic:** `odd/elliot-watch-v2/tasks`
- **Engram Mirror Status:** `pending` (Engram MCP / CLI no disponible en este entorno de ejecución; progreso preservado localmente)
- **Delivery Strategy:** `exception-ok` (commits directos por unidad de trabajo en `master` por decisión explícita del usuario; sin `git push` automático)
- **Forecast Authored Changed Lines:** ~1,600 líneas (acumulado previsto en 8 unidades de trabajo)
- **Running Changed Lines:** 4,959 (T1: 835, T2: 57, T3: 786, T4: 657, T5: 800, T6: 697, T7: 905, T8: 222)
- **TDD Mode:** `off` (source: configuración de proyecto inexistente; se ejecutan verificaciones funcionales ordinarias + suite Vitest, typecheck y linter en cada tarea. Runner: `npm test && npm run typecheck && npm run lint && npm run build`)
- **RDD Status:** `unavailable` (`gentle-ai` CLI no instalado en el entorno; se aplican verificaciones completas de compilación, tipos, lint y tests en cada cierre de tarea)

## Objetivo
Transformar el Reloj Espacial de Elliot en una aplicación web progresiva (PWA) educativa, interactiva y técnicamente profesional para que Elliot (5–7 años, desde tablet o móvil) aprenda a leer la hora (analógica y digital, con voz en español), vea qué está haciendo su papá en tiempo real según su horario diario (y viceversa), e interactúe con los avatares y el universo espacial.

## Problema y Por Qué
- **Problema actual:** El proyecto es un prototipo estático sin sistema de build, sin tipado ni tests, con un `sw.js` manual básico, interacciones limitadas (solo clic de emoción sin sonido y pulso de zoom), un bug de contraste/accesibilidad en modo `asleep`, selectores CSS huérfanos y sin contexto sobre qué hace Papá o Elliot en cada franja horaria.
- **Por qué:** Elliot tiene entre 5 y 7 años, está aprendiendo a leer y a entender la hora, y usa el reloj en tablet o móvil para sentirse conectado con su papá en España mientras él está en Colombia.

## Alcance Autorizado (Scope)
1. **Stack profesional:** Migración a Vite + TypeScript estricto + Vitest + ESLint + Prettier + `vite-plugin-pwa`.
2. **CI/CD moderno:** Actualización de `.github/workflows/deploy-pages.yml` con Node LTS, ejecución de `lint`, `typecheck`, `test` y `build` antes de publicar el artefacto `dist/` en GitHub Pages.
3. **Horarios configurables (`public/schedule.json` + motor tipado):**
   - **Papá (`es` - `Europe/Madrid`):**
     - 21:00–07:00: Durmiendo 😴
     - 07:00–08:00: Despertando y desayunando ☕
     - 08:00–13:00 (L-V): Trabajando 💻 (Fin de semana: Tiempo libre / paseo 🚀)
     - 13:00–14:00: Comiendo 🍽️
     - 14:00–17:00 (L-V): Trabajando 💻 (Fin de semana: Tiempo libre 🎮)
     - 17:00–21:00: Tiempo libre y descanso 🌟
   - **Elliot (`co` - `America/Bogota`):**
     - 21:00–06:00: Durmiendo 😴
     - 06:00–07:00: Despertando y desayunando 🥣
     - 07:00–13:00 (L-V): Estudiando en el cole 📚 (Fin de semana: Jugando 🚀)
     - 13:00–14:00: Almorzando 🍽️
     - 14:00–21:00: Jugando y haciendo tareas del cole 🎨📝
4. **Reloj Analógico + Digital siempre visibles:** Esfera analógica SVG educativa con números de horas (1–12), marcas de minutos y agujas de hora, minuto y segundo sincronizadas junto al reloj digital en cada tarjeta.
5. **Voz (Web Speech API) y Sonido (Web Audio API):**
   - Al tocar el reloj/tarjeta, lee la hora y la actividad en español natural para niños (ej. *"En España son las tres y cuarto de la tarde. Papá está trabajando"*).
   - Efectos de sonido espaciales/chibi sintetizados con Web Audio API (sin archivos pesados) y botón global de silencio persistido en `localStorage`.
6. **Avatares interactivos:** Ciclar emociones al tocar el avatar con micro-animaciones, partículas/reacción visual, sonido por emoción y parpadeo natural en estado despierto (`chibi-blink`), respetando el modo dormido (`asleep`).
7. **Rediseño espacial con parallax y conexión CO-ES:** Fondo multicapa con estrellas dinámicas, planetas y puente espacial con cohete animado viajando entre Colombia (Elliot) y España (Papá), optimizado para tablet en horizontal y móvil, respetando `prefers-reduced-motion`.
8. **Accesibilidad, contraste y documentación:** Etiquetas `aria-label` dinámicas, corrección de contraste en modo `asleep` para que la hora y actividad sigan siendo legibles sin deslumbrar, y actualización de `README.md` y `GEMINI.md`.

## Restricciones (Constraints)
- Mantener la identidad de los avatares Chibi (`assets/elliot.svg` y `assets/papa.svg`, escala diferenciada Elliot vs Papá) y zonas horarias (`America/Bogota` y `Europe/Madrid`).
- Sin backend externo; horario configurable mediante archivo JSON estático (`public/schedule.json`).
- Commits por unidad de trabajo en `master` usando Conventional Commits; **no ejecutar `git push`** (queda a decisión del usuario).

## Checklist de Tareas y Rutas de Delegación

- [x] **T1 — Migración a Vite, TypeScript, Vitest, ESLint/Prettier y PWA**
  - **Ruta:** `delegated direct` (Writer trigger: crea/modifica >2 archivos no triviales: `package.json`, `tsconfig.json`, `vite.config.ts`, `eslint.config.js`, `index.html`, `src/main.ts`, `src/time.ts`, `src/avatars.ts`, `src/stars.ts`, `src/types.ts`, `src/__tests__/time.test.ts`).
  - **Criterio de aceptación:** El proyecto compila con Vite (`npm run build`), pasa `npm run typecheck`, `npm run lint` y `npm test` con Vitest, y genera el Service Worker y manifiesto PWA con `vite-plugin-pwa`.
  - **Checks:** `npm run typecheck && npm run lint && npm test && npm run build` — **OBSERVADO (PASS, 9/9 tests)**
  - **Evidencia:** Commit `04c3916` (`build: migrate project to Vite, TypeScript, Vitest, ESLint and vite-plugin-pwa`). RDD assessment: `unavailable` (`gentle-ai` CLI no instalado).

- [x] **T2 — Actualización de CI/CD para GitHub Pages**
  - **Ruta:** `direct inline` (1 archivo mecánico/configuración: `.github/workflows/deploy-pages.yml`).
  - **Criterio de aceptación:** El workflow instala dependencias con Node LTS, ejecuta `npm run typecheck`, `npm run lint`, `npm test` y `npm run build`, y sube `dist/` a GitHub Pages con las últimas versiones estables de las acciones.
  - **Checks:** Validación de sintaxis YAML y verificación de scripts referenciados en `package.json` — **OBSERVADO (PASS)**
  - **Evidencia:** Commit `96804d3` (`ci: add Node 22 typecheck, lint, test and Vite build steps before Pages deploy`). RDD assessment: `unavailable`.

- [x] **T3 — Motor y UI de horarios de actividades (`schedule.json`)**
  - **Ruta:** `delegated direct` (Writer trigger: `public/schedule.json`, `src/schedule.ts`, `src/__tests__/schedule.test.ts`, más integración en `index.html`, `src/main.ts` y estilos).
  - **Criterio de aceptación:** `public/schedule.json` refleja los horarios exactos de Papá y Elliot (con soporte L-V vs fin de semana y franjas que cruzan medianoche como 21:00–07:00 y 21:00–06:00). Cada tarjeta muestra un badge claro con icono y texto de la actividad actual. Suite de tests unitarios para `getCurrentActivity`.
  - **Checks:** `npm run typecheck && npm run lint && npm test && npm run build` — **OBSERVADO (PASS, 25/25 tests)**
  - **Evidencia:** Commit `0dd948b` (`feat(schedule): add configurable daily activity schedule for Papa and Elliot`). RDD assessment: `unavailable`.

- [x] **T4 — Reloj Analógico educativo sincronizado junto al Digital**
  - **Ruta:** `delegated direct` (Writer trigger: `src/analog-clock.ts`, `src/__tests__/analog-clock.test.ts`, actualización de `index.html`, `src/main.ts` y `src/styles/main.css`).
  - **Criterio de aceptación:** Cada tarjeta muestra un reloj analógico SVG con números del 1 al 12, marcas de minutos y agujas de hora, minuto y segundo con ángulos exactos y colores diferenciados para que Elliot aprenda a leer las agujas comparándolas con el reloj digital.
  - **Checks:** `npm run typecheck && npm run lint && npm test && npm run build` — **OBSERVADO (PASS, 32/32 tests)**
  - **Evidencia:** Commit `3bfccb1` (`feat(clock): add educational SVG analog clock synchronized with digital display`). RDD assessment: `unavailable`.

- [x] **T5 — Voz en español (Web Speech API) y Efectos de Sonido (Web Audio API)**
  - **Ruta:** `delegated direct` (Writer trigger: `src/audio.ts`, `src/speech.ts`, `src/__tests__/speech.test.ts`, integración en `index.html`, `src/main.ts` y estilos).
  - **Criterio de aceptación:** Al tocar la tarjeta/reloj, la app pronuncia en español natural la hora (ej. *"Son las diez y veinticinco de la mañana en Colombia"*) y la actividad actual, con sonido y botón de silencio persistente en la cabecera (`localStorage`). Tests unitarios para el formateador de hora hablada en español.
  - **Checks:** `npm run typecheck && npm run lint && npm test && npm run build` — **OBSERVADO (PASS, 40/40 tests)**
  - **Evidencia:** Commit `1d72aa3` (`feat(audio): add Spanish voice time reader and synthesized sound effects`). RDD assessment: `unavailable`.

- [x] **T6 — Avatares interactivos mejorados y selector de emociones**
  - **Ruta:** `delegated direct` (Writer trigger: `src/avatars.ts`, `src/__tests__/avatars.test.ts`, `src/styles/main.css`, `index.html`).
  - **Criterio de aceptación:** Tocar el avatar o los botones de emoción cambia la expresión con sonido propio por emoción, etiqueta visible de la emoción actual (ej. "¡Feliz!", "¡Sorprendido!"), parpadeo automático (`chibi-blink`) cuando está despierto y reacción suave si está dormido.
  - **Checks:** `npm run typecheck && npm run lint && npm test && npm run build` — **OBSERVADO (PASS, 48/48 tests)**
  - **Evidencia:** Commit `1a8a8fa` (`feat(avatars): add interactive emotion picker, eye blinking and sleep reactions`). RDD assessment: `unavailable`.

- [x] **T7 — Rediseño espacial con parallax, planetas y cohete entre Colombia y España**
  - **Ruta:** `delegated direct` (Writer trigger: `src/space-scene.ts`, `src/styles/main.css`, `index.html`).
  - **Criterio de aceptación:** Escena espacial enriquecida con nebulosa/estrellas con parallax suave, planetas decorativos y un puente/ruta interplanetaria con una nave espacial viajando entre el reloj de Elliot (Colombia) y el de Papá (España), diseño impecable en tablet horizontal y móvil, y soporte completo de `prefers-reduced-motion`.
  - **Checks:** `npm run typecheck && npm run lint && npm test && npm run build` — **OBSERVADO (PASS, 53/53 tests)**
  - **Evidencia:** Commit `adaa025` (`feat(space): add parallax planetary scene and interactive rocket bridge between CO and ES`). RDD assessment: `unavailable`.

- [x] **T8 — Accesibilidad, auditoría de contraste en modo `asleep` y documentación**
  - **Ruta:** `delegated direct` (Writer trigger: `src/styles/main.css`, `src/main.ts`, `README.md`, `GEMINI.md`).
  - **Criterio de aceptación:** Contraste legible (WCAG AA) en modo `asleep` sin perder la estética nocturna, atributos `aria-label` y `aria-live` dinámicos sin spam cada fotograma, limpieza de variables CSS huérfanas y documentación técnica actualizada en `README.md` y `GEMINI.md`.
  - **Checks:** `npm run typecheck && npm run lint && npm test && npm run build` — **OBSERVADO (PASS, 53/53 tests)**
  - **Evidencia:** Commit `650f793` (`docs(a11y): improve asleep mode contrast, dynamic aria-labels and project documentation`). RDD assessment: `unavailable`.

## Progreso y Evidencia de Verificación
- **Estado actual:** **COMPLETADO (8/8 tareas cerradas y verificadas)**.
- **Checks ejecutados y observados:**
  - `npm run typecheck`: PASS (`tsc --noEmit` — 0 errores)
  - `npm run lint`: PASS (`eslint src` — 0 advertencias/errores)
  - `npm test`: PASS (`vitest run` — 6 archivos de test, 53/53 tests pasando)
  - `npm run build`: PASS (`vite build` + `vite-plugin-pwa` — `dist/` y Service Worker Workbox generados)
- **Checks pendientes / no disponibles:**
  - Espejo Engram (`odd/elliot-watch-v2/tasks`): `pending` (MCP / CLI de Engram no instalado en el entorno).
  - Evaluación nativa RDD (`gentle-ai review assess`): `unavailable` (`gentle-ai` CLI no instalado en el entorno).
- **Siguiente paso:** Revisión local con `npm run dev` y `git push origin master` cuando el usuario decida publicar en GitHub Pages.
