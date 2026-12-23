# Design System: Avatares de La Alianza — Speakerman & TV Man (v3.0)

Especificación visual y técnica de los avatares SVG interactivos de **Elliot (Speakerman)** y **Papá (TV Man)** en estilo cómic urbano de alto contraste, fieles a la serie *Skibidi Toilet* manteniendo una estética divertida, expresiva y amigable para niños.

## 1. Estilo Visual y Geometría

* **Dirección Artística:** Cómic urbano de alto contraste con sombreado plano estilizado (*cel shading*) y contornos de tinta negra intensa (`#07080c`) de `4–8` unidades SVG en siluetas y piezas estructurales.
* **Proporción y Diferenciación:**
  * **Elliot (`co` — Speakerman):** Escala base `0.90x` (crece a `0.95x` en Nivel 2 y `1.04x` en Modo Titán) con animación de flotación rápida y energética (`2.8s`).
  * **Papá (`es` — TV Man):** Escala base `1.00x` (crece a `1.04x` en Nivel 2 y `1.10x` en Modo Titán) con animación serena y elegante (`5.6s`).
* **Identidad fiel a la serie + toque infantil:**
  * **Speakerman:** Cabeza de gabinete estéreo negro rectangular con rejilla acústica punteada, tornillos metálicos, puertos de graves y un gran **woofer central acanalado** que late al ritmo del bajo; traje oscuro con **camisa roja clásica**, corbata negra y guantes de cuero. Las expresiones cómic (ojos grandes luminosos y bocas expresivas) se proyectan directamente sobre el woofer.
  * **TV Man:** Cabeza de **monitor CRT vintage ancho** con diales rotativos, rejillas de ventilación, antenas de conejo y líneas de escaneo (*scanlines*); gabardina negra larga con cuello alto levantado, camisa grafito, corbata con acento violeta y nubes de **humo morado de teletransporte**. Muestra los icónicos emoticonos CRT luminosos y activa su **Modo Pantalla Roja** en la emoción `ira`.

## 2. Paleta de Colores (Referencia Hex)

| Elemento | Código Hex | Uso |
| :--- | :--- | :--- |
| **Tinta Cómic (Contornos)** | `#07080c` | Trazos estructurales y sombras sólidas |
| **Chasis / Gabinete Metálico** | `#3c4252` → `#101219` | Gabinete de altavoz y carcasa CRT |
| **Traje / Gabardina Oscura** | `#2e3342` → `#090a10` | Saco de Speakerman y gabardina de TV Man |
| **Rojo Speakerman** | `#ff4d5a`, `#ef4444`, `#dc2626` | Camisa, anillo acústico, ondas sónicas y armas Titán |
| **Violeta TV Man** | `#a855f7`, `#c084fc`, `#e9d5ff` | Pantalla CRT, energía de teletransporte y espada de plasma |
| **Núcleo / Energía Dorada** | `#fffbeb`, `#fde047` | Núcleos de pecho Titán, chispas y alertas |
| **Pantalla Roja (Ira TV Man)** | `#dc2626` → `#1f090d` | Capa `.tv-crt-redscreen-overlay` en estado `emotion-ira` |

## 3. Sistema de 3 Evoluciones (`.evo-layer`)

Cada SVG contiene capas modulares controladas por las clases `.evo-1`, `.evo-2` y `.evo-3` aplicadas en `.clock-column` y `.avatar-container` desde `src/avatars.ts` (persistidas en `localStorage` bajo `elliot-watch-evolutions`):

### Elliot — Speakerman (`public/assets/elliot.svg`)
1. **Nivel 1 (`evo-1` — Speakerman):** Gabinete estéreo con woofer central pulsante, ondas sónicas laterales (`.sonic-waves-group`), camisa roja, corbata negra y traje clásico.
2. **Nivel 2 (`evo-2` — Dark Speakerman, `.evo-lv2`):** Jetpack táctico con propulsores (`.titan-thruster-flame`), hombreras con franja carmesí, audífonos tácticos rojos y cuchillos gemelos de combate.
3. **Nivel 3 (`evo-3` — Titan Speakerman, `.evo-lv3`):** Alas jetpack pesadas con propulsores dobles, **2 cañones parlantes gigantes en los hombros** (`.titan-shoulder-speaker`), mini-parlantes laterales en la cabeza, corona blindada roja, **núcleo de reactor rojo en el pecho** (`.titan-core-pulse`) y cañones de plasma dobles en ambos brazos.

### Papá — TV Man (`public/assets/papa.svg`)
1. **Nivel 1 (`evo-1` — TV Man):** Monitor CRT clásico con antenas de conejo, diales laterales, gabardina de cuello levantado y nubes de humo púrpura (`.tv-aura-group`).
2. **Nivel 2 (`evo-2` — Large TV Man / Polycephaly, `.evo-lv2`):** 4 pantallas proyectoras laterales articuladas con brillo púrpura-blanco y hombreras blindadas.
3. **Nivel 3 (`evo-3` — Titan TV Man, `.evo-lv3`):** Corona angular blindada, **2 TVs gigantes desmontables en los hombros** con emoticonos `^ ◡ ^` flotantes (`.titan-shoulder-tv`), garras traseras, **núcleo púrpura gigante con 4 garras metálicas** (`.titan-core-pulse`), TV en el cinturón y **espada de plasma púrpura** en el antebrazo derecho (`.titan-energy-sword`).

## 4. Arquitectura de Capas y Hooks de Expresión

Orden de apilado interno dentro de `<g class="chibi-master">`:
1. **Aura / Capas traseras de evolución:** Humo de teletransporte, alas/jetpacks, proyectores laterales y cañones/TVs de hombro.
2. **Cuerpo base (`.avatar-body`):** Botas, piernas, brazos con guantes, torso, camisa y corbata.
3. **Equipamiento frontal de evolución:** Hombreras, cuchillos, núcleos Titán, blásters de plasma y espada energética.
4. **Cabeza (`.speakerman-head` / `.tvman-head`):** Gabinete estéreo + `.speaker-woofer` o chasis CRT + `.tv-crt-screen-base` + `.tv-crt-redscreen-overlay`.
5. **Expresiones (`.expresiones`):** Conservan todos los hooks dinámicos manipulados por CSS:
   * **Ojos (`.ojos`):** `.eye-lid` (parpadeo `chibi-blink`), `.eye-surprise` (ojos abiertos de sorpresa) y `.eye-static` (arcos cerrados en modo `asleep`).
   * **Cejas y Bocas:** `.brow-sad`, `.brow-angry`, `.brow-surprise`, `.mouth-happy`, `.mouth-sad`, `.mouth-angry`, `.mouth-fear`, `.mouth-asco`, `.mouth-sorpresa`.
6. **Capa de sueño (`.zzz-group`):** Letras cómic `Z Z` flotantes activas únicamente en modo `.asleep`.

## 5. Especificaciones Técnicas y Animaciones

* **Formato Nativo:** SVG inline cargado desde `public/assets/elliot.svg` y `public/assets/papa.svg` por `src/avatars.ts`.
* **ViewBox:** `0 0 560 540` (ampliado para alojar holgadamente cañones de hombro, blásters y espada de plasma Titán sin recortes).
* **Prefijos de IDs:** `sp-*` en `elliot.svg` y `tv-*` en `papa.svg` para evitar cualquier colisión de degradados o patrones en el DOM compartido.
* **Animaciones CSS (solo propiedades de compositor `transform` y `opacity`):**
  * `woofer-thump`, `sonic-wave-pulse` (intensificadas en `emotion-ira` y `evo-3`).
  * `redscreen-pulse` (pantalla roja de TV Man en `emotion-ira`, desactivada automáticamente en `.asleep`), `tv-smoke-drift`, `crt-jitter` (`emotion-miedo`) y `shoulder-tv-hover`.
  * `titan-core-glow`, `thruster-flicker`, `sword-hum`, `evolution-surge`, `avatar-bounce` y `sleep-nuzzle`.
* **Accesibilidad:** Todas las animaciones se desactivan bajo `@media (prefers-reduced-motion: reduce)` y el modo `.asleep` atenúa brillos/propulsores garantizando lectura nocturna cómoda (WCAG AA).
