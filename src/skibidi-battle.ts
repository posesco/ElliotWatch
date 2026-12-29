import {
  playAlertSirenSound,
  playCameoSound,
  playSkibidiFlushSound,
  playVictoryFanfare,
} from './audio';
import { getElementCenter, spawnComicBurst, spawnFloatingReward } from './particles';

export type SkibidiKind = 'normal' | 'jet' | 'golden';
export type CameoKind = 'plungerman' | 'gman' | 'drone' | 'heli';

export interface SkibidiFlushPayload {
  kind: SkibidiKind;
  energy: number;
  inWave: boolean;
  waveScore: number;
}

export interface CameoRewardPayload {
  kind: CameoKind;
  energy: number;
}

export interface WaveCompletePayload {
  score: number;
  bonusEnergy: number;
}

const CAMEO_COOLDOWN_MS = 5000;
const AMBIENT_MIN_MS = 11000;
const AMBIENT_MAX_MS = 18000;
const WAVE_DURATION_SEC = 25;
const WAVE_SPAWN_MS = 1350;
const MAX_WAVE_ACTIVE = 3;

const SKIBIDI_META: Readonly<
  Record<SkibidiKind, { name: string; energy: number; ttlMs: number; accent: string }>
> = {
  normal: { name: 'Skibidi Toilet', energy: 2, ttlMs: 6200, accent: '#e2e8f0' },
  jet: { name: 'Jet Skibidi', energy: 3, ttlMs: 5300, accent: '#ef4444' },
  golden: { name: 'Mini G-Man Dorado', energy: 5, ttlMs: 4900, accent: '#fbbf24' },
};

const CAMEO_CONFIG: ReadonlyArray<{
  kind: CameoKind;
  selector: string;
  ariaLabel: string;
  energy: number;
  quote: string;
  emojis: string[];
}> = [
  {
    kind: 'plungerman',
    selector: '.bg-cameo-cameraman',
    ariaLabel: 'Saludar a Plungerman de La Alianza',
    energy: 1,
    quote: '🪠 ¡Por La Alianza! +1 ⚡',
    emojis: ['🪠', '📹', '⚡'],
  },
  {
    kind: 'gman',
    selector: '.bg-cameo-skibidi',
    ariaLabel: 'Tocar a G-Man Skibidi para frenarlo',
    energy: 2,
    quote: '💥 ¡Skibidi bloqueado! +2 ⚡',
    emojis: ['💥', '🕶️', '⚡'],
  },
  {
    kind: 'drone',
    selector: '.bg-cameo-camera-drone',
    ariaLabel: 'Activar escaneo del Dron Cámara',
    energy: 1,
    quote: '📹 ¡Escáner listo! +1 ⚡',
    emojis: ['📹', '✨', '⚡'],
  },
  {
    kind: 'heli',
    selector: '.skibidi-helicopter',
    ariaLabel: 'Activar patrulla del Helicóptero Speakerman',
    energy: 1,
    quote: '🚁 ¡Patrulla sónica! +1 ⚡',
    emojis: ['🚁', '🔊', '⚡'],
  },
];

function isReducedMotionPreferred(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

function buildSkibidiSvg(kind: SkibidiKind): string {
  const isGolden = kind === 'golden';
  const isJet = kind === 'jet';
  const bowlFill = isGolden ? '#fde047' : '#f1f5f9';
  const headFill = isGolden ? '#fed7aa' : '#fde68a';
  const glasses = isGolden
    ? `<rect x="26" y="18" width="13" height="8" rx="2" fill="#07080c" />
       <rect x="41" y="18" width="13" height="8" rx="2" fill="#07080c" />
       <circle cx="32" cy="22" r="2.2" fill="#fde047" />
       <circle cx="47" cy="22" r="2.2" fill="#fde047" />`
    : `<circle cx="33" cy="22" r="3" fill="#07080c" />
       <circle cx="47" cy="22" r="3" fill="#07080c" />
       <circle cx="34" cy="21" r="1" fill="#ffffff" />
       <circle cx="48" cy="21" r="1" fill="#ffffff" />`;
  const jetPack = isJet
    ? `<rect x="6" y="34" width="10" height="20" rx="4" fill="#ef4444" stroke="#07080c" stroke-width="3" />
       <rect x="64" y="34" width="10" height="20" rx="4" fill="#ef4444" stroke="#07080c" stroke-width="3" />
       <polygon points="8,54 14,54 11,66" fill="#fbbf24" />
       <polygon points="66,54 72,54 69,66" fill="#fbbf24" />`
    : '';

  return `
    <svg viewBox="0 0 80 76" class="skibidi-target-svg" aria-hidden="true">
      ${jetPack}
      <!-- Cisterna -->
      <rect x="16" y="28" width="16" height="26" rx="4" fill="${bowlFill}" stroke="#07080c" stroke-width="3.5" />
      <!-- Cabeza cómica -->
      <ellipse cx="40" cy="24" rx="16" ry="15" fill="${headFill}" stroke="#07080c" stroke-width="3.5" />
      ${glasses}
      <path d="M 31 30 Q 40 37 49 30 Z" fill="#ffffff" stroke="#07080c" stroke-width="2.5" />
      <!-- Taza -->
      <path d="M 18 42 L 62 42 L 56 66 Q 40 72 24 66 Z" fill="${bowlFill}" stroke="#07080c" stroke-width="3.5" stroke-linejoin="round" />
      <rect x="15" y="38" width="50" height="7" rx="3.5" fill="#cbd5e1" stroke="#07080c" stroke-width="3" />
    </svg>
  `;
}

/**
 * Vuelve interactivos los cameos de La Alianza en el fondo (Plungerman, G-Man, Dron y Helicóptero).
 */
export function initInteractiveCameos(
  sceneContainer: HTMLElement | null,
  onReward?: (payload: CameoRewardPayload) => void,
): () => void {
  if (!sceneContainer) return () => {};

  const lastRewardAt = new Map<CameoKind, number>();
  const activeTimers = new Map<CameoKind, ReturnType<typeof setTimeout>>();
  const cleanups: Array<() => void> = [];

  for (const cfg of CAMEO_CONFIG) {
    const el = sceneContainer.querySelector<HTMLElement>(cfg.selector);
    if (!el) continue;

    el.setAttribute('role', 'button');
    el.setAttribute('tabindex', '0');
    el.setAttribute('aria-label', cfg.ariaLabel);
    el.removeAttribute('aria-hidden');

    const activate = (): void => {
      const prevTimer = activeTimers.get(cfg.kind);
      if (prevTimer !== undefined) clearTimeout(prevTimer);

      el.classList.remove('cameo-active');
      void el.offsetWidth;
      el.classList.add('cameo-active');

      playCameoSound(cfg.kind);
      const center = getElementCenter(el);
      spawnComicBurst(center.x, center.y, { emojis: cfg.emojis, count: 10, spread: 75 });

      const nowMs = Date.now();
      const prev = lastRewardAt.get(cfg.kind) ?? 0;
      if (nowMs - prev >= CAMEO_COOLDOWN_MS) {
        lastRewardAt.set(cfg.kind, nowMs);
        spawnFloatingReward(center.x, center.y - 26, cfg.quote);
        onReward?.({ kind: cfg.kind, energy: cfg.energy });
      }

      const timer = setTimeout(() => {
        el.classList.remove('cameo-active');
        activeTimers.delete(cfg.kind);
      }, 900);
      activeTimers.set(cfg.kind, timer);
    };

    const onClick = (event: Event): void => {
      event.stopPropagation();
      activate();
    };

    const onKey = (event: KeyboardEvent): void => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        event.stopPropagation();
        activate();
      }
    };

    el.addEventListener('click', onClick);
    el.addEventListener('keydown', onKey);
    cleanups.push(() => {
      el.removeEventListener('click', onClick);
      el.removeEventListener('keydown', onKey);
      const timer = activeTimers.get(cfg.kind);
      if (timer !== undefined) clearTimeout(timer);
    });
  }

  return () => {
    for (const fn of cleanups) fn();
  };
}

/**
 * Crea un invasor Skibidi SVG atrapable dentro de `#battle-layer`.
 */
export function spawnSkibidiInvader(
  layer: HTMLElement,
  kind: SkibidiKind,
  onFlush?: (payload: { kind: SkibidiKind; energy: number }) => void,
): HTMLButtonElement {
  const meta = SKIBIDI_META[kind];
  const reduced = isReducedMotionPreferred();
  const fromRight = Math.random() < 0.5;

  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = `skibidi-target skibidi-${kind}${fromRight ? ' from-right' : ''}${reduced ? ' is-reduced-motion' : ''}`;
  btn.dataset.skibidiKind = kind;
  btn.setAttribute('aria-label', `Derrotar a ${meta.name} y ganar ${meta.energy} de energía`);
  btn.innerHTML = `
    ${buildSkibidiSvg(kind)}
    <span class="skibidi-target-tag" aria-hidden="true">+${meta.energy} ⚡</span>
  `;

  const topPercent = 14 + Math.random() * 54;
  btn.style.top = `${topPercent.toFixed(1)}%`;
  if (reduced) {
    btn.style.left = `${(12 + Math.random() * 72).toFixed(1)}%`;
  }

  let flushed = false;
  const expiryTimer = setTimeout(() => {
    if (!flushed) btn.remove();
  }, meta.ttlMs);

  btn.addEventListener('click', (event) => {
    if (flushed) return;
    flushed = true;
    event.stopPropagation();
    clearTimeout(expiryTimer);

    const center = getElementCenter(btn);
    btn.remove();
    playSkibidiFlushSound();
    spawnComicBurst(center.x, center.y, {
      emojis: kind === 'golden' ? ['💥', '🕶️', '⚡'] : ['💥', '🚽', '⚡'],
      count: 14,
      spread: 95,
    });
    spawnFloatingReward(center.x, center.y - 22, `¡FLUSH! +${meta.energy} ⚡`);
    onFlush?.({ kind, energy: meta.energy });
  });

  layer.appendChild(btn);
  return btn;
}

export interface SkibidiBattleCallbacks {
  onFlush?: (payload: SkibidiFlushPayload) => void;
  onWaveComplete?: (payload: WaveCompletePayload) => void;
}

/**
 * Inicializa tanto las apariciones ambientales de Skibidis como el modo Oleada de 25 s (`🚨 Alerta Skibidi`).
 */
export function initSkibidiBattle(
  layer: HTMLElement | null,
  waveHudSlot: HTMLElement | null,
  startWaveBtn: HTMLElement | null,
  callbacks: SkibidiBattleCallbacks = {},
): { startWave: () => void; stopWave: () => void; cleanup: () => void } {
  if (!layer) {
    return { startWave: () => {}, stopWave: () => {}, cleanup: () => {} };
  }

  let waveActive = false;
  let waveRemaining = WAVE_DURATION_SEC;
  let waveScore = 0;
  let ambientTimer: ReturnType<typeof setTimeout> | null = null;
  let waveCountdownTimer: ReturnType<typeof setInterval> | null = null;
  let waveSpawnTimer: ReturnType<typeof setInterval> | null = null;
  let stopped = false;

  const pickRandomKind = (): SkibidiKind => {
    const roll = Math.random();
    if (roll < 0.56) return 'normal';
    if (roll < 0.86) return 'jet';
    return 'golden';
  };

  const renderWaveHud = (finished = false): void => {
    if (!waveHudSlot) return;
    if (!waveActive && !finished) {
      waveHudSlot.hidden = true;
      return;
    }

    waveHudSlot.hidden = false;
    if (finished) {
      const bonus = waveScore >= 5 ? 5 : 0;
      waveHudSlot.innerHTML = `
        <div class="wave-hud-bar is-finished" role="status" aria-live="polite">
          <div class="wave-hud-summary">
            <span>🏆 ¡Oleada completada!</span>
            <strong>💥 ${waveScore} Skibidis derrotados</strong>
            ${bonus > 0 ? `<span class="wave-bonus-pill">+${bonus} ⚡ Bonus</span>` : ''}
          </div>
          <div class="wave-hud-actions">
            <button type="button" class="wave-hud-btn is-replay" id="wave-replay-btn">🔁 Otra oleada</button>
            <button type="button" class="wave-hud-btn" id="wave-close-btn">Cerrar</button>
          </div>
        </div>
      `;
      waveHudSlot.querySelector('#wave-replay-btn')?.addEventListener('click', startWave);
      waveHudSlot.querySelector('#wave-close-btn')?.addEventListener('click', () => {
        waveHudSlot.hidden = true;
      });
      return;
    }

    waveHudSlot.innerHTML = `
      <div class="wave-hud-bar is-live" role="status" aria-live="polite">
        <div class="wave-hud-summary">
          <span class="wave-alert-tag">🚨 ¡ALERTA SKIBIDI!</span>
          <span class="wave-timer">⏱️ ${waveRemaining} s</span>
          <span class="wave-score">💥 ${waveScore} derrotados</span>
        </div>
        <button type="button" class="wave-hud-btn" id="wave-stop-btn" aria-label="Detener oleada">Detener</button>
      </div>
    `;
    waveHudSlot.querySelector('#wave-stop-btn')?.addEventListener('click', () => stopWave(false));
  };

  const spawnOne = (inWave: boolean): void => {
    const kind = pickRandomKind();
    spawnSkibidiInvader(layer, kind, ({ energy }) => {
      if (inWave && waveActive) {
        waveScore += 1;
        renderWaveHud(false);
      }
      callbacks.onFlush?.({
        kind,
        energy,
        inWave: inWave && waveActive,
        waveScore,
      });
    });
  };

  const clearWaveTimers = (): void => {
    if (waveCountdownTimer !== null) {
      clearInterval(waveCountdownTimer);
      waveCountdownTimer = null;
    }
    if (waveSpawnTimer !== null) {
      clearInterval(waveSpawnTimer);
      waveSpawnTimer = null;
    }
  };

  const stopWave = (completed = false): void => {
    if (!waveActive) return;
    waveActive = false;
    clearWaveTimers();
    startWaveBtn?.classList.remove('is-active');

    if (completed) {
      const bonusEnergy = waveScore >= 5 ? 5 : 0;
      playVictoryFanfare();
      callbacks.onWaveComplete?.({ score: waveScore, bonusEnergy });
      renderWaveHud(true);
    } else {
      layer.innerHTML = '';
      renderWaveHud(false);
    }
  };

  const startWave = (): void => {
    if (waveActive) return;
    waveActive = true;
    waveRemaining = WAVE_DURATION_SEC;
    waveScore = 0;
    layer.innerHTML = '';
    startWaveBtn?.classList.add('is-active');
    playAlertSirenSound();
    renderWaveHud(false);

    // Primer invasor inmediato para acción instantánea
    spawnOne(true);

    waveSpawnTimer = setInterval(() => {
      if (!waveActive) return;
      if (layer.querySelectorAll('.skibidi-target').length < MAX_WAVE_ACTIVE) {
        spawnOne(true);
      }
    }, WAVE_SPAWN_MS);

    waveCountdownTimer = setInterval(() => {
      if (!waveActive) return;
      waveRemaining -= 1;
      if (waveRemaining <= 0) {
        stopWave(true);
      } else {
        renderWaveHud(false);
      }
    }, 1000);
  };

  const scheduleAmbient = (): void => {
    if (stopped) return;
    const delay = AMBIENT_MIN_MS + Math.random() * (AMBIENT_MAX_MS - AMBIENT_MIN_MS);
    ambientTimer = setTimeout(() => {
      ambientTimer = null;
      if (stopped) return;
      const isHidden = typeof document !== 'undefined' && document.hidden;
      if (!waveActive && !isHidden && layer.querySelector('.skibidi-target') === null) {
        spawnOne(false);
      }
      scheduleAmbient();
    }, delay);
  };

  startWaveBtn?.addEventListener('click', () => {
    if (waveActive) {
      stopWave(false);
    } else {
      startWave();
    }
  });

  ambientTimer = setTimeout(() => {
    ambientTimer = null;
    if (!stopped && !waveActive && !(typeof document !== 'undefined' && document.hidden)) {
      if (layer.querySelector('.skibidi-target') === null) {
        spawnOne(false);
      }
    }
    scheduleAmbient();
  }, 7500);

  return {
    startWave,
    stopWave: () => stopWave(false),
    cleanup: () => {
      stopped = true;
      clearWaveTimers();
      if (ambientTimer !== null) {
        clearTimeout(ambientTimer);
        ambientTimer = null;
      }
      layer.innerHTML = '';
    },
  };
}
