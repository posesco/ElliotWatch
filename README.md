# 🚀 Reloj Espacial de Elliot (v2)

Aplicación web progresiva (PWA) educativa e interactiva diseñada para conectar los mundos de **Elliot** (Colombia) y su **Papá** (España), ayudando a Elliot a aprender a leer la hora analógica y digital mientras ve qué está haciendo su papá en tiempo real.

## ✨ Características Principales (v2)

- **🌍 Doble Zona Horaria en Tiempo Real:** Visualización simultánea y sincronizada de Colombia (`America/Bogota`) y España (`Europe/Madrid`).
- **🕰️ Reloj Analógico Educativo + Digital:** Esfera analógica SVG interactiva con números de horas (1–12), pistas de minutos (:00, :15, :30, :45) y agujas diferenciadas por color y grosor sincronizadas con el reloj digital.
- **📅 Horario Diario de Actividades Configurable (`public/schedule.json`):** Muestra qué está haciendo Elliot y qué está haciendo Papá en cada franja del día (diferenciando días entre semana L–V y fines de semana, y soportando franjas nocturnas que cruzan la medianoche).
- **🗣️ Lector de Voz en Español (Web Speech API) y Sonidos Espaciales (Web Audio API):**
  - Al tocar la tarjeta de cualquiera de los relojes, la aplicación pronuncia en español natural la hora y la actividad actual (ej. *"En España son las tres y cuarto de la tarde. Papá está trabajando"*).
  - Efectos de sonido sintetizados en tiempo real (sin archivos de audio pesados) para el reloj, cada emoción, el modo sueño y el cohete, con control global de silencio persistido en `localStorage`.
- **👨‍🚀 Avatares Chibi Interactivos y Selector de Emociones:**
  - Cicla o elige directamente entre 6 emociones (`feliz`, `triste`, `ira`, `miedo`, `asco`, `sorpresa`) con micro-animaciones, parpadeo natural (`chibi-blink`) cuando están despiertos y reacción suave de sueño (`sleep-nuzzle`) cuando están durmiendo.
- **🪐 Escena Espacial Parallax y Puente Interplanetario (CO ↔ ES):**
  - Fondo multicapa con estrellas, nebulosas y planetas (Saturno y Neptuno) con parallax suave.
  - Puente espacial con cohete interactivo viajando entre Colombia y España que calcula la diferencia horaria exacta (+6 h / +7 h según horario de verano europeo) y despega a velocidad turbo al tocarlo.
- **♿ Accesibilidad y Modo Nocturno Legible:**
  - Contraste optimizado (WCAG AA) en modo `asleep` con estética nocturna suave que no deslumbra.
  - Etiquetas `aria-label` dinámicas y soporte completo para `prefers-reduced-motion` y navegación por teclado.

## 🛠️ Tech Stack

- **Build & Bundler:** [Vite](https://vitejs.dev/)
- **Lenguaje:** [TypeScript](https://www.typescriptlang.org/) (modo estricto)
- **Testing:** [Vitest](https://vitest.dev/) + `jsdom`
- **Calidad de Código:** ESLint 9 (Flat Config) + Prettier
- **PWA / Offline:** `vite-plugin-pwa` (Workbox Service Worker + Web App Manifest autogenerados)
- **CI/CD:** GitHub Actions (`.github/workflows/deploy-pages.yml`) con verificación de tipos, linter, tests unitarios y despliegue automático a GitHub Pages.

## 🚀 Desarrollo y Comandos Locales

1. **Clonar el repositorio e instalar dependencias:**
   ```bash
   git clone https://github.com/posesco/ElliotWatch.git
   cd ElliotWatch
   npm install
   ```

2. **Iniciar el servidor de desarrollo:**
   ```bash
   npm run dev
   ```

3. **Ejecutar verificaciones y tests:**
   ```bash
   npm test            # Ejecuta la suite de tests unitarios con Vitest
   npm run typecheck   # Verifica tipos con TypeScript (tsc --noEmit)
   npm run lint        # Analiza el código con ESLint
   npm run build       # Compila TypeScript y genera el bundle + PWA en dist/
   npm run preview     # Previsualiza localmente la build de producción
   ```

## ⚙️ Cómo personalizar los horarios (`public/schedule.json`)

Las actividades diarias de Elliot (`co`) y Papá (`es`) se configuran en el archivo estático `public/schedule.json` sin necesidad de modificar el código fuente. Cada bloque admite:

```json
{
  "start": "07:00",
  "end": "13:00",
  "days": "weekdays",
  "icon": "📚",
  "label": "En el cole estudiando",
  "speechText": "Elliot está estudiando en el colegio",
  "isAsleep": false
}
```

- `start` / `end`: Hora en formato 24h (`HH:MM`). Soporta cruces de medianoche (ej. `"21:00"` a `"07:00"`).
- `days`: `"all"` (todos los días), `"weekdays"` (lunes a viernes) o `"weekend"` (sábado y domingo). Las reglas específicas (`weekdays` / `weekend`) tienen prioridad sobre `"all"`.
- `icon`: Emoji mostrado en la insignia de actividad.
- `label`: Texto visible en la tarjeta del reloj.
- `speechText`: Frase natural que lee el sintetizador de voz en español.
- `isAsleep`: `true` para activar el modo nocturno (`asleep`) del avatar y la tarjeta.

## 📄 Licencia

Este proyecto está bajo la licencia [MIT](LICENSE).

---
*Desarrollado con ❤️ y mentalidad SRE para el futuro de Elliot.*
