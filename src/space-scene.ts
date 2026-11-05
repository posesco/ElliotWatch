import { playRocketBoostSound } from './audio';
import type { ZonedTime } from './types';

let activeBoostTimer: ReturnType<typeof setTimeout> | null = null;

function isReducedMotionPreferred(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

/**
 * Calcula la diferencia horaria en horas enteras entre Colombia y España
 * (soportando cambios de horario de invierno/verano y cruce de medianoche).
 */
export function getHoursDifference(coZoned: ZonedTime, esZoned: ZonedTime): number {
  const coTotalMinutes = coZoned.hours24 * 60 + coZoned.minutes;
  const esTotalMinutes = esZoned.hours24 * 60 + esZoned.minutes;
  const diffMinutes = (((esTotalMinutes - coTotalMinutes) % 1440) + 1440) % 1440;
  return Math.round(diffMinutes / 60);
}

/**
 * Formatea la diferencia horaria corta para el badge del puente espacial (ej. "+6 h" o "+7 h").
 */
export function formatHoursDifference(coZoned: ZonedTime, esZoned: ZonedTime): string {
  const diffHours = getHoursDifference(coZoned, esZoned);
  if (diffHours === 0) {
    return '0 h';
  }
  return `+${diffHours} h`;
}

/**
 * Formatea la etiqueta descriptiva de diferencia horaria en español (ej. "6 horas de diferencia").
 */
export function formatHoursDifferenceLabel(coZoned: ZonedTime, esZoned: ZonedTime): string {
  const diffHours = getHoursDifference(coZoned, esZoned);
  return diffHours === 1 ? '1 hora de diferencia' : `${diffHours} horas de diferencia`;
}

/**
 * Inicializa las capas decorativas de nebulosa y planetas SVG con efecto parallax suave.
 * Devuelve una función de limpieza para eliminar el listener de movimiento si es necesario.
 */
export function initSpaceParallax(sceneContainer: HTMLElement | null): () => void {
  if (!sceneContainer) {
    return () => {};
  }

  let backdropLayer = sceneContainer.querySelector<HTMLElement>('.space-backdrop-layer');
  if (!backdropLayer) {
    backdropLayer = document.createElement('div');
    backdropLayer.className = 'space-backdrop-layer';
    backdropLayer.setAttribute('aria-hidden', 'true');

    backdropLayer.innerHTML = `
      <div class="nebula-orb nebula-orb-cyan" data-depth="0.015"></div>
      <div class="nebula-orb nebula-orb-purple" data-depth="0.02"></div>
      <div class="nebula-orb nebula-orb-gold" data-depth="0.01"></div>

      <div class="space-planet planet-saturn" data-depth="0.04">
        <svg viewBox="0 0 180 120" class="planet-svg" aria-hidden="true">
          <defs>
            <linearGradient id="saturnBodyGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stop-color="#ffd166" />
              <stop offset="55%" stop-color="#f77f00" />
              <stop offset="100%" stop-color="#d62828" />
            </linearGradient>
            <linearGradient id="saturnRingGrad" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stop-color="rgba(255, 209, 102, 0.15)" />
              <stop offset="50%" stop-color="rgba(0, 210, 255, 0.7)" />
              <stop offset="100%" stop-color="rgba(255, 209, 102, 0.2)" />
            </linearGradient>
          </defs>
          <ellipse cx="90" cy="62" rx="76" ry="20" fill="none" stroke="url(#saturnRingGrad)" stroke-width="9" transform="rotate(-16 90 62)" opacity="0.55" />
          <circle cx="90" cy="60" r="34" fill="url(#saturnBodyGrad)" stroke="#1b1438" stroke-width="3" />
          <path d="M58 52 Q90 62 122 50" fill="none" stroke="rgba(255,255,255,0.35)" stroke-width="4" stroke-linecap="round" />
          <path d="M62 69 Q90 78 118 67" fill="none" stroke="rgba(27,20,56,0.35)" stroke-width="4" stroke-linecap="round" />
          <path d="M 18 82 A 76 20 0 0 0 162 42" fill="none" stroke="url(#saturnRingGrad)" stroke-width="7" stroke-linecap="round" transform="rotate(-16 90 62)" />
        </svg>
      </div>

      <div class="space-planet planet-neptune" data-depth="0.02">
        <svg viewBox="0 0 120 120" class="planet-svg" aria-hidden="true">
          <defs>
            <linearGradient id="neptuneBodyGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stop-color="#00f5d4" />
              <stop offset="55%" stop-color="#00bbf9" />
              <stop offset="100%" stop-color="#7b2ff7" />
            </linearGradient>
          </defs>
          <circle cx="60" cy="60" r="36" fill="url(#neptuneBodyGrad)" stroke="#121638" stroke-width="3" />
          <circle cx="46" cy="46" r="7" fill="rgba(255, 255, 255, 0.25)" />
          <circle cx="74" cy="70" r="9" fill="rgba(18, 22, 56, 0.28)" />
          <circle cx="48" cy="74" r="5" fill="rgba(18, 22, 56, 0.22)" />
          <circle cx="102" cy="28" r="7" fill="#ffda79" opacity="0.85" />
        </svg>
      </div>
    `;

    sceneContainer.prepend(backdropLayer);
  }

  const handlePointerMove = (event: PointerEvent): void => {
    if (isReducedMotionPreferred()) {
      return;
    }
    const width = window.innerWidth || 1;
    const height = window.innerHeight || 1;
    const normX = Math.max(-1, Math.min(1, (event.clientX / width - 0.5) * 2));
    const normY = Math.max(-1, Math.min(1, (event.clientY / height - 0.5) * 2));

    document.documentElement.style.setProperty('--parallax-x', normX.toFixed(3));
    document.documentElement.style.setProperty('--parallax-y', normY.toFixed(3));
  };

  if (typeof window !== 'undefined' && !isReducedMotionPreferred()) {
    window.addEventListener('pointermove', handlePointerMove, { passive: true });
  }

  return () => {
    if (typeof window !== 'undefined') {
      window.removeEventListener('pointermove', handlePointerMove);
    }
  };
}

function triggerRocketBoost(bridgeContainer: HTMLElement): void {
  const rocket = bridgeContainer.querySelector<SVGElement | HTMLElement>('.bridge-rocket');
  const toast = bridgeContainer.querySelector<HTMLElement>('.rocket-trail-toast');

  if (activeBoostTimer !== null) {
    clearTimeout(activeBoostTimer);
    activeBoostTimer = null;
  }

  bridgeContainer.classList.remove('is-boosting');
  rocket?.classList.remove('rocket-boost');
  void bridgeContainer.offsetWidth;

  bridgeContainer.classList.add('is-boosting');
  rocket?.classList.add('rocket-boost');
  if (toast) {
    toast.textContent = '🚀✨❤️ ¡Viajando a velocidad estelar!';
  }

  playRocketBoostSound();

  activeBoostTimer = setTimeout(() => {
    bridgeContainer.classList.remove('is-boosting');
    rocket?.classList.remove('rocket-boost');
    if (toast) {
      toast.textContent = '🚀✨❤️ Toca el cohete para enviar cariño';
    }
    activeBoostTimer = null;
  }, 1400);
}

/**
 * Inicializa el puente interplanetario entre Colombia (Elliot) y España (Papá),
 * con trayectoria cósmica SVG, diferencia horaria y cohete interactivo.
 */
export function initRocketBridge(bridgeContainer: HTMLElement | null): void {
  if (!bridgeContainer) return;

  bridgeContainer.innerHTML = `
    <div class="bridge-card">
      <div class="bridge-endpoints" aria-hidden="true">
        <span class="bridge-endpoint bridge-endpoint-co">🇨🇴 Bogotá</span>
        <span class="bridge-diff-badge" id="bridge-diff-badge">+6 h</span>
        <span class="bridge-endpoint bridge-endpoint-es">🇪🇸 Madrid</span>
      </div>

      <div class="bridge-stage" role="presentation">
        <svg class="bridge-trajectory-svg" viewBox="0 0 240 110" aria-hidden="true">
          <defs>
            <linearGradient id="bridgeArcGrad" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stop-color="#ffb703" />
              <stop offset="50%" stop-color="#00d2ff" />
              <stop offset="100%" stop-color="#ff5252" />
            </linearGradient>
          </defs>

          <!-- Arco luminoso de fondo -->
          <path
            class="bridge-arc-glow"
            d="M 28 82 Q 120 14 212 82"
            fill="none"
            stroke="url(#bridgeArcGrad)"
            stroke-width="6"
            stroke-linecap="round"
            opacity="0.22"
          />

          <!-- Ruta estelar punteada -->
          <path
            class="bridge-arc-path"
            d="M 28 82 Q 120 14 212 82"
            fill="none"
            stroke="url(#bridgeArcGrad)"
            stroke-width="3"
            stroke-dasharray="6 6"
            stroke-linecap="round"
          />

          <!-- Estrellas de ruta -->
          <circle class="bridge-waypoint-star" cx="75" cy="52" r="2.5" fill="#fff" />
          <circle class="bridge-waypoint-star" cx="120" cy="44" r="3" fill="#ffda79" />
          <circle class="bridge-waypoint-star" cx="165" cy="52" r="2.5" fill="#fff" />

          <!-- Planeta Colombia (Izquierda) -->
          <g class="bridge-node bridge-node-co" transform="translate(28, 82)">
            <circle r="14" fill="#00b4d8" stroke="#ffda79" stroke-width="2.5" />
            <path d="M-7 -4 Q0 -9 6 -2 Q9 5 2 8 Q-6 7 -7 -4 Z" fill="#4caf50" />
          </g>

          <!-- Planeta España (Derecha) -->
          <g class="bridge-node bridge-node-es" transform="translate(212, 82)">
            <circle r="14" fill="#3a86ff" stroke="#ff5252" stroke-width="2.5" />
            <path d="M-5 -6 Q4 -8 7 -1 Q4 7 -3 6 Q-8 2 -5 -6 Z" fill="#ffb703" />
          </g>

          <!-- Nave espacial Chibi viajando entre mundos -->
          <g class="bridge-rocket" transform="translate(120, 44)">
            <g class="bridge-rocket-inner">
              <!-- Llama propulsora -->
              <path
                class="rocket-flame"
                d="M -22 0 Q -34 -6 -40 0 Q -34 6 -22 0 Z"
                fill="#ffb703"
              />
              <path
                class="rocket-flame-core"
                d="M -20 0 Q -28 -3 -32 0 Q -28 3 -20 0 Z"
                fill="#ff5252"
              />
              <!-- Aletas -->
              <path d="M -14 -8 L -22 -16 L -8 -10 Z" fill="#e63946" stroke="#1b1438" stroke-width="2" />
              <path d="M -14 8 L -22 16 L -8 10 Z" fill="#e63946" stroke="#1b1438" stroke-width="2" />
              <!-- Fuselaje -->
              <path
                d="M -18 -9 Q 4 -14 22 0 Q 4 14 -18 9 Z"
                fill="#ffffff"
                stroke="#1b1438"
                stroke-width="2.5"
              />
              <!-- Punta roja -->
              <path
                d="M 8 -7 Q 17 -4 22 0 Q 17 4 8 7 Z"
                fill="#e63946"
              />
              <!-- Ventana celeste -->
              <circle cx="-1" cy="0" r="5.5" fill="#00d2ff" stroke="#1b1438" stroke-width="2" />
              <circle cx="-2.5" cy="-1.5" r="1.8" fill="#ffffff" />
            </g>
          </g>
        </svg>
      </div>

      <div class="bridge-diff-label" id="bridge-diff-label">6 horas de diferencia</div>

      <button
        type="button"
        class="rocket-boost-btn"
        id="rocket-boost-btn"
        aria-label="Enviar cohete de cariño"
      >
        <span class="rocket-boost-btn-icon" aria-hidden="true">🚀</span>
        <span class="rocket-boost-btn-text">Enviar cohete de cariño</span>
      </button>

      <div class="rocket-trail-toast" id="rocket-trail-toast" aria-live="polite">
        🚀✨❤️ Toca el cohete para enviar cariño
      </div>
    </div>
  `;

  const boostButton = bridgeContainer.querySelector<HTMLButtonElement>('#rocket-boost-btn');
  const stage = bridgeContainer.querySelector<HTMLElement>('.bridge-stage');

  boostButton?.addEventListener('click', () => {
    triggerRocketBoost(bridgeContainer);
  });

  stage?.addEventListener('click', () => {
    triggerRocketBoost(bridgeContainer);
  });
}

/**
 * Actualiza dinámicamente la insignia y el texto de diferencia horaria entre Colombia y España.
 */
export function updateRocketBridgeTimeDiff(coZoned: ZonedTime, esZoned: ZonedTime): void {
  const badge = document.getElementById('bridge-diff-badge');
  const label = document.getElementById('bridge-diff-label');

  const shortDiff = formatHoursDifference(coZoned, esZoned);
  const fullLabel = formatHoursDifferenceLabel(coZoned, esZoned);

  if (badge && badge.textContent !== shortDiff) {
    badge.textContent = shortDiff;
  }
  if (label && label.textContent !== fullLabel) {
    label.textContent = fullLabel;
  }
}
