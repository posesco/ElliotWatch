import { playGentleHintSound, playVictoryFanfare } from './audio';
import { vibrateTap, vibrateVictory } from './haptics';
import { getElementCenter, spawnComicBurst, spawnFloatingReward, spawnShockwave } from './particles';
import { addEnergy, loadProgress, updateClockStreak } from './progression';
import { formatClockChallengePromptEs, speakClockStatus } from './speech';
import type { ClockDifficulty, ClockTarget } from './types';

export interface DifficultyConfig {
  id: ClockDifficulty;
  label: string;
  rewardEnergy: number;
  minuteOptions: readonly number[];
  showFiveMinuteHints: boolean;
  showDigitalHelper: boolean;
}

export const CLOCK_DIFFICULTIES: Readonly<Record<ClockDifficulty, DifficultyConfig>> = {
  easy: {
    id: 'easy',
    label: '🎧 Cadete',
    rewardEnergy: 4,
    minuteOptions: [0, 30],
    showFiveMinuteHints: true,
    showDigitalHelper: true,
  },
  medium: {
    id: 'medium',
    label: '🔊 Agente',
    rewardEnergy: 6,
    minuteOptions: [0, 15, 30, 45],
    showFiveMinuteHints: true,
    showDigitalHelper: false,
  },
  hard: {
    id: 'hard',
    label: '👑 Titán',
    rewardEnergy: 10,
    minuteOptions: [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55],
    showFiveMinuteHints: false,
    showDigitalHelper: false,
  },
};

export interface ClockEvaluation {
  correct: boolean;
  hint: string;
}

const SVG_NS = 'http://www.w3.org/2000/svg';
const CENTER = 100;

function normalizeHours12(hours: number): number {
  const mod = ((Math.round(hours) % 12) + 12) % 12;
  return mod === 0 ? 12 : mod;
}

function normalizeMinutes5(minutes: number): number {
  const snapped = Math.round(minutes / 5) * 5;
  return ((snapped % 60) + 60) % 60;
}

export function generateClockChallenge(
  difficulty: ClockDifficulty,
  prev?: ClockTarget,
  rng: () => number = Math.random,
): ClockTarget {
  const minuteOptions = CLOCK_DIFFICULTIES[difficulty].minuteOptions;
  for (let attempt = 0; attempt < 20; attempt++) {
    const hours12 = Math.floor(rng() * 12) + 1;
    const minutes = minuteOptions[Math.floor(rng() * minuteOptions.length)] ?? 0;
    if (!prev || prev.hours12 !== hours12 || prev.minutes !== minutes) {
      return { hours12, minutes };
    }
  }
  return {
    hours12: prev ? normalizeHours12(prev.hours12 + 1) : 3,
    minutes: minuteOptions[0] ?? 0,
  };
}

export function evaluateClockAnswer(selected: ClockTarget, target: ClockTarget): ClockEvaluation {
  const selH = normalizeHours12(selected.hours12);
  const selM = normalizeMinutes5(selected.minutes);
  const tgtH = normalizeHours12(target.hours12);
  const tgtM = normalizeMinutes5(target.minutes);

  if (selH === tgtH && selM === tgtM) {
    return { correct: true, hint: '¡Escudo Titán activado! ¡Misión cumplida!' };
  }
  if (selH === tgtH && selM !== tgtM) {
    return {
      correct: false,
      hint: '¡Casi! La aguja corta (dorada) está perfecta. Ajusta la aguja larga (celeste).',
    };
  }
  if (selH !== tgtH && selM === tgtM) {
    return {
      correct: false,
      hint: '¡Casi! La aguja larga (celeste) está genial. Mueve la aguja corta (dorada).',
    };
  }
  return {
    correct: false,
    hint: 'Pista: la aguja dorada marca la hora y la celeste marca los minutos.',
  };
}

export function pointerPointToClockValue(
  dx: number,
  dy: number,
): { hours12: number; minutes: number; radius: number } {
  const radius = Math.hypot(dx, dy);
  const rawDeg = (Math.atan2(dy, dx) * 180) / Math.PI + 90;
  const deg = ((rawDeg % 360) + 360) % 360;
  return {
    hours12: normalizeHours12(Math.round(deg / 30)),
    minutes: normalizeMinutes5(deg / 6),
    radius,
  };
}

function createSvgEl<K extends keyof SVGElementTagNameMap>(
  tag: K,
  attrs: Record<string, string>,
): SVGElementTagNameMap[K] {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    el.setAttribute(k, v);
  }
  return el;
}

function buildInteractiveDialSvg(showFiveMinuteHints: boolean): {
  svg: SVGSVGElement;
  hourHand: SVGLineElement;
  minuteHand: SVGLineElement;
  minuteHintsGroup: SVGGElement;
} {
  const svg = createSvgEl('svg', {
    viewBox: '0 0 200 200',
    class: 'game-clock-svg',
    role: 'img',
    'aria-label': 'Reloj interactivo de entrenamiento de La Alianza',
  });

  svg.append(
    createSvgEl('circle', { class: 'game-clock-bezel', cx: '100', cy: '100', r: '96' }),
    createSvgEl('circle', { class: 'game-clock-face', cx: '100', cy: '100', r: '91' }),
    createSvgEl('circle', { class: 'game-clock-inner-ring', cx: '100', cy: '100', r: '52' }),
  );

  const ticks = createSvgEl('g', { class: 'game-clock-ticks' });
  for (let i = 0; i < 60; i++) {
    const isMajor = i % 5 === 0;
    const rad = ((i * 6 - 90) * Math.PI) / 180;
    const rOuter = 88;
    const rInner = isMajor ? 80 : 84;
    ticks.appendChild(
      createSvgEl('line', {
        class: isMajor ? 'analog-tick analog-tick-major' : 'analog-tick analog-tick-minor',
        x1: (CENTER + rInner * Math.cos(rad)).toFixed(2),
        y1: (CENTER + rInner * Math.sin(rad)).toFixed(2),
        x2: (CENTER + rOuter * Math.cos(rad)).toFixed(2),
        y2: (CENTER + rOuter * Math.sin(rad)).toFixed(2),
      }),
    );
  }
  svg.appendChild(ticks);

  const minuteHintsGroup = createSvgEl('g', { class: 'game-minute-hints' });
  minuteHintsGroup.style.display = showFiveMinuteHints ? '' : 'none';
  for (let m = 0; m < 60; m += 5) {
    const rad = ((m * 6 - 90) * Math.PI) / 180;
    const hint = createSvgEl('text', {
      class: 'game-minute-hint',
      x: (CENTER + 46 * Math.cos(rad)).toFixed(2),
      y: (CENTER + 46 * Math.sin(rad)).toFixed(2),
      'text-anchor': 'middle',
      'dominant-baseline': 'central',
    });
    hint.textContent = String(m).padStart(2, '0');
    minuteHintsGroup.appendChild(hint);
  }
  svg.appendChild(minuteHintsGroup);

  const hoursGroup = createSvgEl('g', { class: 'game-hours-group' });
  for (let h = 1; h <= 12; h++) {
    const rad = ((h * 30 - 90) * Math.PI) / 180;
    const num = createSvgEl('text', {
      class: 'analog-hour-number game-hour-number',
      x: (CENTER + 69 * Math.cos(rad)).toFixed(2),
      y: (CENTER + 69 * Math.sin(rad)).toFixed(2),
      'text-anchor': 'middle',
      'dominant-baseline': 'central',
    });
    num.textContent = String(h);
    hoursGroup.appendChild(num);
  }
  svg.appendChild(hoursGroup);

  const hourHand = createSvgEl('line', {
    class: 'analog-hand analog-hand-hour game-hour-hand',
    x1: '100',
    y1: '108',
    x2: '100',
    y2: '52',
    'stroke-linecap': 'round',
    transform: 'rotate(0 100 100)',
  });
  const minuteHand = createSvgEl('line', {
    class: 'analog-hand analog-hand-minute game-minute-hand',
    x1: '100',
    y1: '112',
    x2: '100',
    y2: '24',
    'stroke-linecap': 'round',
    transform: 'rotate(0 100 100)',
  });
  const cap = createSvgEl('circle', { class: 'analog-center-cap', cx: '100', cy: '100', r: '7' });
  const dot = createSvgEl('circle', { class: 'analog-center-dot', cx: '100', cy: '100', r: '3' });

  svg.append(hourHand, minuteHand, cap, dot);
  return { svg, hourHand, minuteHand, minuteHintsGroup };
}

/**
 * Inicializa el modal táctil "Misión Reloj de La Alianza" de 3 niveles para tablets.
 */
export function initClockGameModal(
  modalRoot: HTMLElement | null,
  triggerButton: HTMLElement | null,
): { open: () => void; close: () => void } {
  if (!modalRoot) return { open: () => {}, close: () => {} };

  let difficulty: ClockDifficulty = 'easy';
  let target: ClockTarget = generateClockChallenge(difficulty);
  let selected: ClockTarget = { hours12: 12, minutes: 0 };
  let solvedCurrent = false;
  let draggingHand: 'hour' | 'minute' | null = null;

  modalRoot.innerHTML = `
    <div class="space-modal-backdrop" id="clock-game-backdrop">
      <div class="space-modal-card clock-game-card" role="dialog" aria-modal="true" aria-labelledby="clock-game-title">
        <div class="space-modal-header">
          <h2 id="clock-game-title">🎯 Misión Escudo Reloj</h2>
          <button type="button" class="space-modal-close" id="clock-game-close" aria-label="Cerrar misión del reloj">×</button>
        </div>

        <div class="game-top-bar">
          <div class="game-difficulty-tabs" role="tablist" aria-label="Nivel de entrenamiento">
            <button type="button" class="game-diff-btn active" data-diff="easy" role="tab" aria-selected="true">🎧 Cadete</button>
            <button type="button" class="game-diff-btn" data-diff="medium" role="tab" aria-selected="false">🔊 Agente</button>
            <button type="button" class="game-diff-btn" data-diff="hard" role="tab" aria-selected="false">👑 Titán</button>
          </div>
          <div class="game-streak-pill" id="game-streak-pill">🔥 Racha: 0</div>
        </div>

        <div class="game-prompt-box">
          <div class="game-prompt-text" id="game-prompt-text">Pon las doce en punto</div>
          <button type="button" class="game-speak-btn" id="game-speak-btn" aria-label="Escuchar misión en voz alta">
            🔊 Escuchar
          </button>
        </div>

        <div class="game-tablet-layout">
          <div class="game-dial-column">
            <div class="game-dial-wrapper" id="game-dial-wrapper"></div>
            <div class="game-digital-helper" id="game-digital-helper" aria-live="polite">
              Tu reloj: <span class="helper-h" id="helper-h">12</span>:<span class="helper-m" id="helper-m">00</span>
            </div>
          </div>

          <div class="game-side-controls">
            <div class="game-dial-legend" aria-hidden="true">
              <span class="analog-legend-item analog-legend-hour"><span class="analog-legend-dot"></span>Hora (dorada)</span>
              <span class="analog-legend-item analog-legend-minute"><span class="analog-legend-dot"></span>Minutos (celeste)</span>
            </div>

            <div class="game-controls-row">
              <div class="game-hand-controls game-hand-controls-hour">
                <span class="game-hand-label">Hora</span>
                <div class="game-hand-btns">
                  <button type="button" class="game-step-btn" id="game-hour-minus" aria-label="Restar una hora">-1 h</button>
                  <button type="button" class="game-step-btn" id="game-hour-plus" aria-label="Sumar una hora">+1 h</button>
                </div>
              </div>
              <div class="game-hand-controls game-hand-controls-minute">
                <span class="game-hand-label">Minuto</span>
                <div class="game-hand-btns">
                  <button type="button" class="game-step-btn" id="game-min-minus" aria-label="Restar cinco minutos">-5 min</button>
                  <button type="button" class="game-step-btn" id="game-min-plus" aria-label="Sumar cinco minutos">+5 min</button>
                </div>
              </div>
            </div>

            <div class="game-feedback" id="game-feedback" aria-live="polite"></div>

            <div class="game-actions-row">
              <button type="button" class="game-check-btn" id="game-check-btn">✅ Activar Escudo</button>
              <button type="button" class="game-next-btn" id="game-next-btn" hidden>⚡ Siguiente misión</button>
            </div>
          </div>
        </div>
      </div>
    </div>
  `;

  modalRoot.hidden = true;

  const dialWrapper = modalRoot.querySelector<HTMLElement>('#game-dial-wrapper')!;
  const { svg, hourHand, minuteHand, minuteHintsGroup } = buildInteractiveDialSvg(true);
  dialWrapper.appendChild(svg);

  const promptTextEl = modalRoot.querySelector<HTMLElement>('#game-prompt-text')!;
  const feedbackEl = modalRoot.querySelector<HTMLElement>('#game-feedback')!;
  const streakEl = modalRoot.querySelector<HTMLElement>('#game-streak-pill')!;
  const digitalHelperEl = modalRoot.querySelector<HTMLElement>('#game-digital-helper')!;
  const helperHEl = modalRoot.querySelector<HTMLElement>('#helper-h')!;
  const helperMEl = modalRoot.querySelector<HTMLElement>('#helper-m')!;
  const checkBtn = modalRoot.querySelector<HTMLButtonElement>('#game-check-btn')!;
  const nextBtn = modalRoot.querySelector<HTMLButtonElement>('#game-next-btn')!;

  const syncHands = (): void => {
    const hourAngle = ((selected.hours12 % 12) + selected.minutes / 60) * 30;
    const minuteAngle = selected.minutes * 6;
    hourHand.setAttribute('transform', `rotate(${hourAngle} 100 100)`);
    minuteHand.setAttribute('transform', `rotate(${minuteAngle} 100 100)`);
    helperHEl.textContent = String(selected.hours12);
    helperMEl.textContent = String(selected.minutes).padStart(2, '0');
  };

  const syncStreak = (): void => {
    streakEl.textContent = `🔥 Racha: ${loadProgress().stats.clockStreak}`;
  };

  const loadNewChallenge = (): void => {
    solvedCurrent = false;
    target = generateClockChallenge(difficulty, target);
    selected = { hours12: 12, minutes: 0 };
    const cfg = CLOCK_DIFFICULTIES[difficulty];
    minuteHintsGroup.style.display = cfg.showFiveMinuteHints ? '' : 'none';
    digitalHelperEl.hidden = !cfg.showDigitalHelper;
    promptTextEl.textContent = formatClockChallengePromptEs(target.hours12, target.minutes);
    feedbackEl.textContent = 'Ajusta el reloj para cargar el Escudo de La Alianza.';
    feedbackEl.className = 'game-feedback';
    checkBtn.hidden = false;
    nextBtn.hidden = true;
    syncHands();
    syncStreak();
  };

  const handleCheck = (): void => {
    if (solvedCurrent) return;
    const evaluation = evaluateClockAnswer(selected, target);
    if (evaluation.correct) {
      solvedCurrent = true;
      const diffConfig = CLOCK_DIFFICULTIES[difficulty];
      const afterStreak = updateClockStreak(true);
      const streakBonus =
        afterStreak.stats.clockStreak > 0 && afterStreak.stats.clockStreak % 3 === 0 ? 3 : 0;
      const totalAward = diffConfig.rewardEnergy + streakBonus;
      addEnergy(totalAward, 'clockSolved');

      const formattedTime = `${target.hours12}:${String(target.minutes).padStart(2, '0')}`;
      feedbackEl.textContent =
        streakBonus > 0
          ? `🎉 ¡Escudo activado (${formattedTime})! +${diffConfig.rewardEnergy} ⚡ + ${streakBonus} ⚡ bonus`
          : `🎉 ¡Escudo activado (${formattedTime})! +${totalAward} ⚡`;
      feedbackEl.className = 'game-feedback is-correct';
      checkBtn.hidden = true;
      nextBtn.hidden = false;
      syncStreak();

      playVictoryFanfare();
      vibrateVictory();
      const center = getElementCenter(svg);
      spawnShockwave(center.x, center.y, '#38bdf8', 180, 8);
      spawnComicBurst(center.x, center.y, { emojis: ['⚡', '🎯', '🛡️'], count: 16, spread: 120 });
      spawnFloatingReward(center.x, center.y - 34, `+${totalAward} ⚡`);
    } else {
      updateClockStreak(false);
      syncStreak();
      feedbackEl.textContent = evaluation.hint;
      feedbackEl.className = 'game-feedback is-hint';
      playGentleHintSound();
    }
  };

  const updateFromPointer = (clientX: number, clientY: number, isStart: boolean): void => {
    const rect = svg.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    const svgX = ((clientX - rect.left) / rect.width) * 200;
    const svgY = ((clientY - rect.top) / rect.height) * 200;
    const mapped = pointerPointToClockValue(svgX - CENTER, svgY - CENTER);

    if (isStart) {
      draggingHand = mapped.radius < 54 ? 'hour' : 'minute';
      vibrateTap();
    }
    if (draggingHand === 'hour') {
      selected.hours12 = mapped.hours12;
    } else if (draggingHand === 'minute') {
      selected.minutes = mapped.minutes;
    }
    syncHands();
  };

  svg.addEventListener('pointerdown', (event: PointerEvent) => {
    if (solvedCurrent) return;
    event.preventDefault();
    if (typeof svg.setPointerCapture === 'function') {
      svg.setPointerCapture(event.pointerId);
    }
    updateFromPointer(event.clientX, event.clientY, true);
  });
  svg.addEventListener('pointermove', (event: PointerEvent) => {
    if (!draggingHand || solvedCurrent) return;
    updateFromPointer(event.clientX, event.clientY, false);
  });
  const endDrag = (): void => {
    draggingHand = null;
  };
  svg.addEventListener('pointerup', endDrag);
  svg.addEventListener('pointercancel', endDrag);

  modalRoot.querySelector('#game-hour-minus')?.addEventListener('click', () => {
    vibrateTap();
    selected.hours12 = normalizeHours12(selected.hours12 - 1);
    syncHands();
  });
  modalRoot.querySelector('#game-hour-plus')?.addEventListener('click', () => {
    vibrateTap();
    selected.hours12 = normalizeHours12(selected.hours12 + 1);
    syncHands();
  });
  modalRoot.querySelector('#game-min-minus')?.addEventListener('click', () => {
    vibrateTap();
    selected.minutes = normalizeMinutes5(selected.minutes - 5);
    syncHands();
  });
  modalRoot.querySelector('#game-min-plus')?.addEventListener('click', () => {
    vibrateTap();
    selected.minutes = normalizeMinutes5(selected.minutes + 5);
    syncHands();
  });

  modalRoot.querySelector('#game-speak-btn')?.addEventListener('click', () => {
    speakClockStatus(formatClockChallengePromptEs(target.hours12, target.minutes));
  });
  checkBtn.addEventListener('click', handleCheck);
  nextBtn.addEventListener('click', loadNewChallenge);

  const diffButtons = modalRoot.querySelectorAll<HTMLButtonElement>('.game-diff-btn');
  for (const btn of diffButtons) {
    btn.addEventListener('click', () => {
      const nextDiff = btn.dataset.diff as ClockDifficulty | undefined;
      if (!nextDiff || !CLOCK_DIFFICULTIES[nextDiff]) return;
      difficulty = nextDiff;
      vibrateTap();
      for (const other of diffButtons) {
        const active = other === btn;
        other.classList.toggle('active', active);
        other.setAttribute('aria-selected', active ? 'true' : 'false');
      }
      loadNewChallenge();
    });
  }

  const open = (): void => {
    modalRoot.hidden = false;
    loadNewChallenge();
    modalRoot.querySelector<HTMLButtonElement>('#clock-game-close')?.focus();
  };

  const close = (): void => {
    modalRoot.hidden = true;
    draggingHand = null;
    triggerButton?.focus();
  };

  triggerButton?.addEventListener('click', open);
  modalRoot.querySelector('#clock-game-close')?.addEventListener('click', close);
  modalRoot.querySelector('#clock-game-backdrop')?.addEventListener('click', (event) => {
    if (event.target === event.currentTarget) close();
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !modalRoot.hidden) close();
  });

  return { open, close };
}
