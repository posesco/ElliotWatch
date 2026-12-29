# 🔊 Base de La Alianza: Elliot Speakerman y Papá TV Man 📺

Consola web progresiva (PWA) interactiva y educativa inspirada en el universo **Skibidi Toilet (`@skibidi` / DaFuq!?Boom!)**, diseñada especialmente para una **tablet de 11 pulgadas** para conectar a **Elliot (Speakerman en Colombia)** y su **Papá (TV Man en España)** mientras Elliot aprende a leer la hora analógica y digital y juega a defender La Alianza.

## ✨ Características Principales

- **⚡ Motor Ultra-Rápido para Tablet de 11" (Zero-Scroll):**
  - Formateadores `Intl.DateTimeFormat` cacheados por zona horaria + actualización DOM a 1 Hz (cero thrashing por frame) con barrido ligero de manecillas.
  - Fondos optimizados en **WebP** (~446 KB totales, >85% más livianos y precacheados offline en la PWA).
  - Capa global `<canvas>` GPU-acelerada para ondas sónicas, rayos láser y chispas que se duerme automáticamente al **0% CPU** en reposo.
  - Layout tipo cabina sin scroll en **11" horizontal (`1180×820`)** y cabina de 2 columnas + portal panorámico en **11" vertical (`820×1180`)**, con objetivos táctiles amplios (`>=44px`), `touch-action: manipulation` y vibración háptica (`navigator.vibrate`).
- **🌍 Doble Zona Horaria + Reloj Analógico Educativo y Voz en Español:**
  - Sincronización en vivo entre **Bogotá (`America/Bogota`)** y **Madrid (`Europe/Madrid`)**.
  - Tocar cualquiera de las tarjetas lee la hora y actividad en español natural con la Web Speech API.
- **🔊 Elliot Speakerman & 📺 Papá TV Man Auténticos (sin selector de estados de ánimo):**
  - **Elliot (Speakerman → Dark Speakerman → Titan Speakerman):** Núcleo rojo reactivo, barras ecualizadoras, woofer pulsante y **Pulso Sónico** al tocar el avatar.
  - **Papá (TV Man → Large TV Man → Titan TV Man):** Pantallas CRT auténticas de `@skibidi` al tocarlo (`:3`, **Pantalla Roja `>:)`**, **Hipnosis Púrpura `O_O`**, **Rayo Naranja `>▽<`**, `^ω^` al recibir abrazos y `-_-` en modo sueño).
  - **¡Combo Titán de La Alianza!:** Activar `🔊 Onda Sónica` y `📺 Rayo TV` en menos de 5 segundos lanza rayos láser cruzados en canvas + onda expansiva dorada.
- **🚨 Invasión Skibidi & Astro 2.0 (con Jefe G-Toilet 4.0 y Poderes Titán):**
  - Oleadas táctiles de 30 segundos con **Skibidi Clásico**, **Jetpack Skibidi**, **Astro Interceptor** (con anillo warp naranja), **Golden Skibidi** y el jefe final **G-Toilet 4.0** con barra de **8 HP** y explosión *Mega Flush*.
  - Racha de combo (`x2` a `x5`) y barra de **Overdrive Titán** que desbloquea 3 definitivas jugables: `🔊 Cañón Titán`, `🔴 Pantalla Roja` y `📷 Martillo Titán` (Titan Cameraman).
- **🎧 Estudio DJ de Speakerman + Motor Web Audio Pro:**
  - Sintetizador Web Audio con limitador maestro (`DynamicsCompressorNode`), buffers de ruido blanco cacheados y filtros `BiquadFilter` para bajos 808, cajas, láseres, cuernos Titán y warp Astro.
  - **8 pads neón** (teclas `1–8`), **Secuenciador DJ visual de 3×8 pasos**, 3 grooves instantáneos (`🔥 Himno Alianza`, `⚡ Titan Drop`, `🛸 Astro Turbo`), selector de **BPM (`105 / 122 / 138`)** y barras VU animadas.
- **📡 Radar 24h de La Alianza y 🎯 Misión Escudo Reloj:**
  - Mapa visual de **24 horas** que ilumina en verde cuándo Elliot y Papá están despiertos juntos, con botón de un toque `📞 Juntos` y selector de las 3 bases (`Ciudad en Batalla`, `Cuartel`, `Avanzada`).
  - Mini-juego de reloj analógico de 3 niveles (`Cadete`, `Agente`, `Titán`) con ayuda digital codificada por color en modo Cadete.
- **🏆 Cuartel de La Alianza y Escuadrón Desbloqueable:**
  - Energía ⚡ persistida, 4 rangos, 7 medallas y **6 aliados interactivos** de `@skibidi` (**Plungerman**, **DJ Speakerman**, **Speakerwoman**, **TV Woman**, **Titan Cameraman** y **Garra Astro Detainer**).

## 🛠️ Tech Stack

- **Build & Bundler:** [Vite 8](https://vitejs.dev/)
- **Lenguaje:** [TypeScript 6](https://www.typescriptlang.org/) (modo estricto)
- **Testing:** [Vitest 5](https://vitest.dev/) + `jsdom`
- **Calidad de Código:** ESLint 10 (Flat Config) + Prettier
- **PWA / Offline:** `vite-plugin-pwa` (Workbox Service Worker + Web App Manifest autogenerados)

## 🚀 Desarrollo y Comandos Locales

```bash
npm install
npm run dev         # Servidor de desarrollo
npm test            # Suite de tests unitarios (Vitest)
npm run typecheck   # Verificación de tipos (tsc --noEmit)
npm run lint        # Linter (ESLint)
npm run build       # Compila TypeScript + bundle + PWA en dist/
npm run preview     # Previsualiza la build de producción
```

## ⚙️ Personalización de Horarios (`public/schedule.json`)

Las actividades diarias de Elliot (`co`) y Papá (`es`) se configuran en `public/schedule.json` con bloques `start`, `end`, `days` (`all` | `weekdays` | `weekend`), `icon`, `label`, `speechText` e `isAsleep`.

## 📄 Licencia

Este proyecto está bajo la licencia [MIT](LICENSE).

---
*Hecho con ❤️ para Elliot · Base de La Alianza (Colombia ↔ España).*
