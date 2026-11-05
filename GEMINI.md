# Reloj Espacial de Elliot — Project Context

Contexto operativo para el desarrollo y mantenimiento del reloj dual educativo e interactivo (CO/ES).

## Arquitectura & Stack
- **Build & Tooling:** Vite + TypeScript estricto (`tsconfig.json`), Vitest + `jsdom` para tests unitarios, ESLint + Prettier, y `vite-plugin-pwa` para Service Worker y manifiesto offline.
- **Módulos principales (`src/`):**
  - `src/main.ts`: Orquestación del ciclo `requestAnimationFrame`, eventos de UI y sincronización accesible (`aria-label` dinámicos por minuto/estado).
  - `src/time.ts`: Cálculo de zonas horarias (`Intl.DateTimeFormat`) y formateo de visualización 12h/24h.
  - `src/schedule.ts`: Motor de actividades diarias por franja horaria y día de la semana (`weekdays`, `weekend`, `all`) con soporte para cruces de medianoche.
  - `src/analog-clock.ts`: Reloj analógico educativo SVG con números 1–12, pistas de minutos y cálculo trigonométrico de agujas.
  - `src/speech.ts`: Formateador de hora hablada en español natural para niños y síntesis de voz con Web Speech API (`speechSynthesis`).
  - `src/audio.ts`: Efectos de sonido espaciales/chibi sintetizados con Web Audio API y persistencia de silencio en `localStorage`.
  - `src/avatars.ts`: Inyección de SVGs Chibi, selector interactivo de emociones, parpadeo (`chibi-blink`) y reacción de sueño (`sleep-nuzzle`).
  - `src/space-scene.ts`: Escena espacial con parallax (nebulosas, Saturno y Neptuno) y puente interplanetario CO ↔ ES con cohete interactivo.
  - `src/styles/main.css`: Estilos CSS3 con variables nativas, temas condicionales y contraste nocturno accesible (WCAG AA).
- **Assets y Datos (`public/`):** SVGs dinámicos en `public/assets/elliot.svg` y `public/assets/papa.svg`, e itinerario configurable en `public/schedule.json`.
- **Design System:** Avatar Chibi v2.0 (512x512, trazos 4px, Cel Shading 15%).

## Estados y Lógica
- **Ciclo de Emociones:** `feliz` (default), `triste`, `ira`, `miedo`, `asco`, `sorpresa`.
- **Modos de Tiempo y Horario (`public/schedule.json`):**
    - **Awake:** Animación de flotación, parpadeo periódico (`chibi-blink`), selector de emociones activo y colores de emoción activos.
    - **Asleep:** Animación de respiración lenta, ojos cerrados, estética nocturna con contraste legible WCAG AA (`#dbeafe` / `#c7d2fe` sobre fondo nocturno), Zzz activas y reacción suave (`sleep-nuzzle`) al tocar.
- **Interacciones de UI:**
    - **Lectura por Voz + Zoom Pulse:** Al tocar las tarjetas de tiempo (`.clock-card`), suena un chime espacial, se anima el reloj analógico/digital y se lee en voz alta la hora y actividad en español.
    - **Selector de Emociones y Avatar:** Al tocar el avatar o los botones de emoción se actualiza la expresión facial y suena su efecto sintetizado.
    - **Puente Espacial (Cohete CO ↔ ES):** Muestra la diferencia horaria en horas y permite lanzar el cohete con velocidad turbo.
    - **Footer Personal:** Créditos al final de la página.

## Diferenciación
- **Elliot (ID: co):** Escala `0.88x`, animaciones rápidas.
- **Papá (ID: es):** Escala `1.0x`, animaciones lentas.

## Configuración de Red
- **Timezones:** `America/Bogota` y `Europe/Madrid`.
- **Inyección:** Los SVGs se cargan desde `assets/elliot.svg` y `assets/papa.svg` (servidos desde `public/assets/`).

## Roadmap / Pendientes
- [x] Optimización de accesibilidad (aria-labels en estados dinámicos).
- [x] Auditoría de contraste en modo `asleep`.
- [x] Implementación de Service Worker para modo offline.

---
*Marco SRE Mentor - Automate or Die.*
