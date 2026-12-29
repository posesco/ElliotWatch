# Epic Skibidi Tablet Overhaul

Branch: `feat/epic-skibidi-tablet-overhaul`
Goal: Transform ElliotWatch into an ultra-fast, zero-scroll, hyper-creative @skibidi (DaFuq!?Boom!) Alliance command console tailored for a 7-year-old on an 11-inch tablet, completely removing the mood/emotion selector.
Checks: `npm test`, `npm run typecheck`, `npm run lint`, `npm run build`, headless Chromium visual/layout check at 1180x820 and 820x1180.

## Specs

- **S1 (Remove mood selector)**: "En cuanto a mi puedes quitar la seleccion de estados de animo ni mi hijo ni a mi nos gusta eso." Remove all mood/emotion selector UI, state cycling, types, sound triggers, CSS, and tests for both Elliot and Papá.
- **S2 (11-inch tablet speed & optimization)**: "mucho mas rapida y optima para su tablet" (11-inch tablet: ~1180x820 landscape, ~820x1180 portrait). Eliminate 60fps `Intl.DateTimeFormat` thrashing, replace 3 MB JPEGs with optimized WebP (<400 KB total), replace 150 animated star DOM nodes + giant `blur(85px)` orbs + heavy CSS filter animations with a single idle-sleeping `<canvas>` FX layer, ensure >=48px touch targets and zero-scroll 11" landscape cockpit + clean 2-column 11" portrait layout.
- **S3 (10x more fun & @skibidi authentic)**: "hacer esta web para mi hijo de 7 años que tiene una tablet de 11 pulgadas y que es super fan de https://www.youtube.com/@skibidi muchisimo mas divertida ... Usa todos tus superpoderes haz de esta web algo epico no te limites se disruptivo extremadamente creativo". Authentic Speakerman (pulsing sonic core/woofer, no cartoon mouth) & TV Man (iconic glowing CRT kaomoji screens + Red/Purple/Orange Screen powers), upgraded Skibidi/Astro Invasion 2.0 with Astro Interceptor & G-Toilet 4.0 Boss HP bar + playable Titan Ultimates, Speakerman DJ Beat Studio with 8-step visual sequencer, 24h Colombia-España Alliance Overlap Radar, upgraded Clock Mission, and unlockable Alliance Squad roster (Titan Cameraman, Plungerman, TV Woman, Speakerwoman, DJ Speakerman, Astro Trophy).
- **S4 (Core father-son dual clock preserved)**: Keep Elliot (Colombia, Bogotá) and Papá (España, Madrid) live dual analog+digital clocks, schedule activities, voice readout, Alliance teleport portal, and PWA offline support intact and front-and-center.

## Tasks

- [x] **T1** (S1, S2, S4) — Tablet performance engine (cached `Intl`, 1Hz clock updates, WebP backdrops, idle-sleeping `<canvas>` FX/stars, haptics) & complete mood selector removal + authentic Speakerman/TV Man CRT interactions | Route: inline | Commit: `bd52383`
- [x] **T2** (S2, S3) — Pro Web Audio synth (noise buffers, biquad filters, limiter, Titan/Astro SFX) & Speakerman DJ Beat Studio (8 pads + 8-step visual sequencer + 3 grooves) | Route: delegated (parallel writer A) | Commit: `62fdf34`
- [x] **T3** (S2, S3) — Skibidi & Astro Invasion 2.0 (Classic/Jet/Astro Interceptor/Golden + G-Toilet 4.0 Boss HP bar + Titan Overdrive ultimates + multi-touch hitboxes) | Route: delegated (parallel writer B) | Commit: `59272b9`
- [x] **T4** (S3, S4) — 24h Alliance Overlap Radar (Time Machine), tablet-optimized Clock Mission, and unlockable Alliance Squad HQ Roster & cameos | Route: inline | Commit: `e1ab1d9`
- [x] **T5** (S2, S3, S4) — 11-inch tablet-first zero-scroll cockpit UI & CSS overhaul (`1180x820` landscape & `820x1180` portrait), sleek HUD, PWA precache update | Route: inline | Commit: `6bc67df`
- [x] **T6** (S1, S2, S3, S4) — Full test suite, typecheck, lint, production build, headless Chromium visual verification (1180x820 & 820x1180), and README update | Route: inline | Commit: pending

## Log

- **L1 (User Request)**: "Un agente de AI me aseguro que podia hacer 10 veces mejor tu ultimo trabajo en este proyecto asi que hizo algunos cambios. Pero estoy seguro que tu eres capaz de mejorarlo 10 veces mas y hacer esta web para mi hijo de 7 años que tiene una tablet de 11 pulgadas y que es super fan de https://www.youtube.com/@skibidi muchisimo mas divertida y mucho mas rapida y optima para su tablet. En cuanto a mi puedes quitar la seleccion de estados de animo ni mi hijo ni a mi nos gusta eso. Usa todos tus superpoderes haz de esta web algo epico no te limites se disruptivo extremadamente creativo"
- **L2 (Baseline Audit)**: 77/77 tests pass, typecheck/lint/build pass. Critical perf defects found: `new Intl.DateTimeFormat` called 240-480x/sec in rAF; 3 backdrops total 2.9 MB JPEG; 150 animated `.star` DOM nodes + 3 `blur(85px)` orbs + continuous `drop-shadow` keyframes; landscape 1180x820 overflows vertically; touch targets 28-38px; mood selector rendered on both Elliot & Papá.
- **L3 (Final Verification & Visual Audit)**:
  - `npm run typecheck` (`tsc --noEmit`): PASS
  - `npm run lint` (`eslint src`): PASS (0 errors/warnings)
  - `npm test` (`vitest run`): 13/13 test files, 85/85 tests PASS
  - `npm run build`: PASS (~286ms); `dist/assets/` reduced from **3.1 MB → 684 KB** (-78%), all 3 WebP backdrops precached offline in PWA (`precache 16 entries`).
  - Headless Chromium visual verification at **1180x820 (11" landscape)** and **820x1180 (11" portrait)**: zero vertical scrollbar in both orientations, symmetrical single-row evolution+power bars, zero mood selector, authentic Speakerman sonic core + TV Man CRT kaomoji screens, solid night-mode contrast, 2-column portrait cockpit + panoramic portal.
  - Note: Engram mirror `odd/epic-skibidi-tablet-overhaul/tasks` remained pending because project `elliotwatch` is not registered in the local Engram store (`unknown_project`).
