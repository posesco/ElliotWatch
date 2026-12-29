import { playTimeWarpSound } from './audio';
import { getCurrentActivity } from './schedule';
import type { BackdropId, ScheduleConfig, TogetherStatus, ZonedTime } from './types';

export const MAX_TIME_OFFSET_MINUTES = 1440;
export const TIME_OFFSET_STEP_MINUTES = 15;

let currentOffsetMinutes = 0;
let lastSoundAtMs = 0;

interface CachedTogetherResult {
  key: string;
  status: TogetherStatus;
}

let togetherCache: CachedTogetherResult | null = null;
let cachedScheduleRef: ScheduleConfig | null = null;

function clampOffset(minutes: number): number {
  if (!Number.isFinite(minutes)) return 0;
  const rounded = Math.round(minutes / TIME_OFFSET_STEP_MINUTES) * TIME_OFFSET_STEP_MINUTES;
  return Math.max(0, Math.min(MAX_TIME_OFFSET_MINUTES, rounded));
}

export function getTimeOffsetMinutes(): number {
  return currentOffsetMinutes;
}

export function setTimeOffsetMinutes(minutes: number): number {
  currentOffsetMinutes = clampOffset(minutes);
  return currentOffsetMinutes;
}

export function resetTimeOffset(): void {
  currentOffsetMinutes = 0;
}

export function isTimeTraveling(): boolean {
  return currentOffsetMinutes > 0;
}

export function getEffectiveDate(baseDate: Date = new Date()): Date {
  return new Date(baseDate.getTime() + currentOffsetMinutes * 60_000);
}

export function formatDurationMinutesEs(totalMinutes: number): string {
  const safe = Math.max(0, Math.round(totalMinutes));
  const hours = Math.floor(safe / 60);
  const mins = safe % 60;
  if (hours > 0 && mins > 0) return `${hours} h ${mins} min`;
  if (hours > 0) return `${hours} h`;
  return `${mins} min`;
}

export function formatOffsetLabel(offsetMinutes: number): string {
  const safe = clampOffset(offsetMinutes);
  if (safe === 0) return 'En vivo ahora';
  return `⏳ Simulando +${formatDurationMinutesEs(safe)}`;
}

function advanceClockArithmetic(
  zoned: Pick<ZonedTime, 'hours24' | 'minutes' | 'dayOfWeek'>,
  deltaMinutes: number,
): { hours24: number; minutes: number; dayOfWeek: number } {
  const totalFromDayStart = zoned.hours24 * 60 + zoned.minutes + deltaMinutes;
  const daysDelta = Math.floor(totalFromDayStart / 1440);
  const minutesInDay = ((totalFromDayStart % 1440) + 1440) % 1440;
  return {
    hours24: Math.floor(minutesInDay / 60),
    minutes: minutesInDay % 60,
    dayOfWeek: (((zoned.dayOfWeek + daysDelta) % 7) + 7) % 7,
  };
}

/**
 * Escáner de coincidencia de La Alianza en O(1) memoizado por minuto.
 */
export function computeTogetherStatus(
  schedule: ScheduleConfig,
  coZoned: Pick<ZonedTime, 'hours24' | 'minutes' | 'dayOfWeek'>,
  esZoned: Pick<ZonedTime, 'hours24' | 'minutes' | 'dayOfWeek'>,
): TogetherStatus {
  const key = `${coZoned.dayOfWeek}-${coZoned.hours24}-${coZoned.minutes}|${esZoned.dayOfWeek}-${esZoned.hours24}-${esZoned.minutes}`;
  if (cachedScheduleRef === schedule && togetherCache && togetherCache.key === key) {
    return togetherCache.status;
  }

  const coNow = getCurrentActivity(schedule, 'co', coZoned);
  const esNow = getCurrentActivity(schedule, 'es', esZoned);
  const bothAwake = !coNow.isAsleep && !esNow.isAsleep;

  let minutesUntilChange = MAX_TIME_OFFSET_MINUTES;
  for (let delta = 1; delta <= MAX_TIME_OFFSET_MINUTES; delta++) {
    const coFuture = advanceClockArithmetic(coZoned, delta);
    const esFuture = advanceClockArithmetic(esZoned, delta);
    const coFutureAwake = !getCurrentActivity(schedule, 'co', coFuture).isAsleep;
    const esFutureAwake = !getCurrentActivity(schedule, 'es', esFuture).isAsleep;
    if ((coFutureAwake && esFutureAwake) !== bothAwake) {
      minutesUntilChange = delta;
      break;
    }
  }

  const durationText = formatDurationMinutesEs(minutesUntilChange);
  const status: TogetherStatus = bothAwake
    ? {
        bothAwake: true,
        minutesUntilChange,
        badgeText: '⚡ ¡Alianza Activa!',
        detailText: `Despiertos juntos · ${durationText}`,
      }
    : {
        bothAwake: false,
        minutesUntilChange,
        badgeText: '🔋 Base en Recarga',
        detailText: `Coinciden en ${durationText}`,
      };

  cachedScheduleRef = schedule;
  togetherCache = { key, status };
  return status;
}

export interface TimeMachineOptions {
  initialBackdrop: BackdropId;
  onTimeChange: () => void;
  onBackdropChange: (backdrop: BackdropId) => void;
}

function syncTimeMachineDOM(dock: HTMLElement, activeBackdrop: BackdropId): void {
  const slider = dock.querySelector<HTMLInputElement>('#time-machine-slider');
  const statusEl = dock.querySelector<HTMLElement>('#time-machine-status');
  const resetBtn = dock.querySelector<HTMLButtonElement>('#time-machine-reset-btn');
  const presetBtns = dock.querySelectorAll<HTMLButtonElement>('.time-preset-btn');
  const baseBtns = dock.querySelectorAll<HTMLButtonElement>('.base-switch-btn');

  if (slider && Number(slider.value) !== currentOffsetMinutes) {
    slider.value = String(currentOffsetMinutes);
  }
  if (statusEl) {
    statusEl.textContent = formatOffsetLabel(currentOffsetMinutes);
  }

  dock.classList.toggle('is-traveling', currentOffsetMinutes > 0);
  if (resetBtn) {
    resetBtn.hidden = currentOffsetMinutes === 0;
  }

  for (const btn of presetBtns) {
    const targetOffset = Number(btn.dataset.offset ?? '0');
    const isActive = targetOffset === currentOffsetMinutes;
    btn.classList.toggle('active', isActive);
    btn.setAttribute('aria-pressed', isActive ? 'true' : 'false');
  }

  for (const btn of baseBtns) {
    const isSelected = btn.dataset.backdrop === activeBackdrop;
    btn.classList.toggle('active', isSelected);
    btn.setAttribute('aria-pressed', isSelected ? 'true' : 'false');
  }
}

/**
 * Inicializa la consola desplegable del Simulador Temporal + Selector de 3 Bases de La Alianza.
 */
export function initTimeMachineBar(
  dockContainer: HTMLElement | null,
  options: TimeMachineOptions,
): { syncBackdrop: (backdrop: BackdropId) => void; setOpen: (open: boolean) => void } {
  if (!dockContainer) {
    return { syncBackdrop: () => {}, setOpen: () => {} };
  }

  let activeBackdrop: BackdropId = options.initialBackdrop;
  let isOpen = false;

  dockContainer.innerHTML = `
    <div class="time-machine-bar" id="time-machine-bar">
      <div class="time-machine-header">
        <div class="time-machine-title">
          <span aria-hidden="true">⏳</span>
          <strong>Simulador Temporal de La Alianza</strong>
        </div>
        <div class="time-machine-status" id="time-machine-status" aria-live="polite">En vivo ahora</div>
        <button
          type="button"
          class="time-machine-reset-btn"
          id="time-machine-reset-btn"
          hidden
          aria-label="Volver a la hora real"
        >
          ⚡ Volver al ahora
        </button>
      </div>

      <div class="time-machine-slider-row">
        <span class="time-slider-edge" aria-hidden="true">Ahora</span>
        <input
          type="range"
          id="time-machine-slider"
          class="time-machine-slider"
          min="0"
          max="${MAX_TIME_OFFSET_MINUTES}"
          step="${TIME_OFFSET_STEP_MINUTES}"
          value="0"
          aria-label="Simular hasta 24 horas en el futuro"
        />
        <span class="time-slider-edge" aria-hidden="true">+24 h</span>
      </div>

      <div class="time-machine-bottom-row">
        <div class="time-machine-presets" role="group" aria-label="Saltos rápidos de tiempo">
          <button type="button" class="time-preset-btn active" data-offset="0" aria-pressed="true">Ahora</button>
          <button type="button" class="time-preset-btn" data-offset="60" aria-pressed="false">+1 h</button>
          <button type="button" class="time-preset-btn" data-offset="180" aria-pressed="false">+3 h</button>
          <button type="button" class="time-preset-btn" data-offset="360" aria-pressed="false">+6 h</button>
          <button type="button" class="time-preset-btn" data-offset="720" aria-pressed="false">+12 h</button>
        </div>

        <div class="base-switcher-group" role="group" aria-label="Cambiar escenario de La Alianza">
          <button type="button" class="base-switch-btn" data-backdrop="battleground" aria-pressed="false">🏙️ Batalla</button>
          <button type="button" class="base-switch-btn" data-backdrop="hq" aria-pressed="false">🏛️ Cuartel</button>
          <button type="button" class="base-switch-btn" data-backdrop="outpost" aria-pressed="false">🗼 Avanzada</button>
        </div>
      </div>
    </div>
  `;

  dockContainer.hidden = true;

  const setOpen = (open: boolean): void => {
    isOpen = open;
    dockContainer.hidden = !open;
    const toggleBtn = document.getElementById('toggle-time-machine-btn');
    if (toggleBtn) {
      toggleBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
      toggleBtn.classList.toggle('is-active', open || isTimeTraveling());
    }
  };

  const applyOffset = (minutes: number, playAudio: boolean): void => {
    const prev = currentOffsetMinutes;
    const next = setTimeOffsetMinutes(minutes);
    syncTimeMachineDOM(dockContainer, activeBackdrop);

    const toggleBtn = document.getElementById('toggle-time-machine-btn');
    if (toggleBtn) {
      toggleBtn.classList.toggle('is-active', isOpen || next > 0);
    }

    if (playAudio && next !== prev) {
      const nowMs = Date.now();
      if (nowMs - lastSoundAtMs >= 180) {
        lastSoundAtMs = nowMs;
        playTimeWarpSound();
      }
    }

    options.onTimeChange();
  };

  const slider = dockContainer.querySelector<HTMLInputElement>('#time-machine-slider');
  const resetBtn = dockContainer.querySelector<HTMLButtonElement>('#time-machine-reset-btn');
  const presetBtns = dockContainer.querySelectorAll<HTMLButtonElement>('.time-preset-btn');
  const baseBtns = dockContainer.querySelectorAll<HTMLButtonElement>('.base-switch-btn');

  slider?.addEventListener('input', () => applyOffset(Number(slider.value), true));
  resetBtn?.addEventListener('click', () => applyOffset(0, true));

  for (const btn of presetBtns) {
    btn.addEventListener('click', () => applyOffset(Number(btn.dataset.offset ?? '0'), true));
  }

  for (const btn of baseBtns) {
    btn.addEventListener('click', () => {
      const id = btn.dataset.backdrop as BackdropId | undefined;
      if (id === 'battleground' || id === 'hq' || id === 'outpost') {
        activeBackdrop = id;
        syncTimeMachineDOM(dockContainer, activeBackdrop);
        options.onBackdropChange(id);
      }
    });
  }

  const toggleBtn = document.getElementById('toggle-time-machine-btn');
  toggleBtn?.addEventListener('click', () => setOpen(!isOpen));

  syncTimeMachineDOM(dockContainer, activeBackdrop);

  return {
    syncBackdrop: (backdrop: BackdropId) => {
      activeBackdrop = backdrop;
      syncTimeMachineDOM(dockContainer, activeBackdrop);
    },
    setOpen,
  };
}
