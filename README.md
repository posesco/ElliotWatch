# 🔊 Base de La Alianza: Elliot Speakerman y Papá TV Man 📺

Aplicación web progresiva (PWA) educativa e interactiva con temática **Skibidi Toilet** en estilo cómic urbano de alto contraste, diseñada para conectar a **Elliot (Speakerman en Colombia)** y su **Papá (TV Man en España)** ayudando a Elliot a leer la hora analógica y digital mientras ve qué está haciendo su papá en tiempo real.

## ✨ Características Principales

- **🌍 Doble Zona Horaria en Tiempo Real:** Visualización simultánea y sincronizada de Colombia (`America/Bogota`) y España (`Europe/Madrid`).
- **🕰️ Reloj Analógico Educativo + Digital:** Esfera analógica SVG con números de horas (1–12), pistas de minutos (`:00`, `:15`, `:30`, `:45`) y agujas diferenciadas por color y grosor sincronizadas con el reloj digital tabular.
- **⚡ Personajes Interactivos con 3 Evoluciones (persistidas en `localStorage`):**
  - **Elliot (Speakerman):** `Speakerman` → `Dark Speakerman` (jetpack, audífonos tácticos y cuchillos gemelos) → `Titan Speakerman` (cañones parlantes de hombro, núcleo rojo, alas jetpack y blásters de plasma).
  - **Papá (TV Man):** `TV Man` → `Large TV Man` (4 pantallas proyectoras laterales) → `Titan TV Man` (TVs de hombro desmontables, núcleo púrpura con garras, TV de cinturón y espada de plasma).
- **🎭 Selector de 6 Emociones y Modo Sueño:**
  - Emociones interactivas (`feliz`, `triste`, `ira` con **Modo Pantalla Roja** en TV Man, `miedo`, `asco`, `sorpresa`), parpadeo natural y reacción suave de sueño (`sleep-nuzzle`) cuando están descansando.
- **🏙️ Escenario Urbano de Batalla Skibidi y Portal de Teletransporte (CO ↔ ES):**
  - Fondo multicapa con parallax inspirado en la ciudad en batalla de la serie: rascacielos, reflectores aéreos, Titan Cameraman en el horizonte, helicóptero Speakerman, dron cámara, torre de parlantes, muro CRT y cameos animados de **Plungerman (Cameraman)** y **G-Man Skibidi Toilet**.
  - **Portal Morado de TV Man con ondas de Speakerman** que calcula la diferencia horaria exacta (`+6 h` / `+7 h` según horario de verano europeo) y envía ondas interactivas de cariño al tocarlo.
- **🔊 Audio Sintetizado (Web Audio API) y Voz en Español (Web Speech API):**
  - Efectos de sonido sintetizados estilo Speakerman y TV Man para el reloj, cada emoción, cada evolución (incluyendo acorde Titán), el modo sueño y el portal, con control global de silencio persistido en `localStorage`.
  - Al tocar la tarjeta de cualquiera de los relojes se pronuncia en español natural la hora y la actividad del personaje.
- **📅 Horario Diario Configurable (`public/schedule.json`):**
  - Diferencia días entre semana (`weekdays`), fines de semana (`weekend`) y reglas generales (`all`), soportando franjas nocturnas que cruzan la medianoche.
- **♿ Accesibilidad y Modo Nocturno Legible:**
  - Contraste optimizado (WCAG AA) en modo `asleep`, etiquetas `aria-label` dinámicas, navegación por teclado y soporte completo para `prefers-reduced-motion`.

## 🛠️ Tech Stack

- **Build & Bundler:** [Vite 8](https://vitejs.dev/)
- **Lenguaje:** [TypeScript 6](https://www.typescriptlang.org/) (modo estricto)
- **Testing:** [Vitest 5](https://vitest.dev/) + `jsdom`
- **Calidad de Código:** ESLint 10 (Flat Config) + Prettier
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

Las actividades diarias de Elliot (`co`) y Papá (`es`) se configuran en `public/schedule.json` sin necesidad de modificar el código fuente. Cada bloque admite:

```json
{
  "start": "07:00",
  "end": "13:00",
  "days": "weekdays",
  "icon": "📚",
  "label": "Entrenando en la Academia",
  "speechText": "Elliot Speakerman está entrenando en la academia",
  "isAsleep": false
}
```

- `start` / `end`: Hora en formato 24h (`HH:MM`). Soporta cruces de medianoche (ej. `"21:00"` a `"07:00"`).
- `days`: `"all"` (todos los días), `"weekdays"` (lunes a viernes) o `"weekend"` (sábado y domingo). Las reglas específicas (`weekdays` / `weekend`) tienen prioridad sobre `"all"`.
- `icon`: Emoji mostrado en la insignia de actividad.
- `label`: Texto visible en la tarjeta del reloj.
- `speechText`: Frase natural que lee el sintetizador de voz en español (se adapta automáticamente al título evolucionado del personaje).
- `isAsleep`: `true` para activar el modo nocturno (`asleep`) del avatar y la tarjeta.

## 🎨 Diseño de Personajes

Consulta [`avatar.md`](avatar.md) para ver la arquitectura SVG, la paleta de colores, las 3 fases de evolución y los hooks de animación de Speakerman y TV Man.

## 📄 Licencia

Este proyecto está bajo la licencia [MIT](LICENSE).

---
*Hecho con ❤️ para Elliot · Base de La Alianza (Colombia ↔ España).*
