import { playTimeWarpSound } from './audio';
import { vibrateTap } from './haptics';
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

export interface OverlapHourSlot {
  offsetHours: number;
  coHour24: number;
  esHour24: number;
  coAwake: boolean;
  esAwake: boolean;
  bothAwake: boolean;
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
 * Calcula un mapa visual de 24 horas mostrando cuándo Elliot (CO) y Papá (ES) están despiertos juntos.
 */
export function compute24hOverlapMap(
  schedule: ScheduleConfig,
  coZoned: Pick<ZonedTime, 'hours24' | 'minutes' | 'dayOfWeek'>,
  esZoned: Pick<ZonedTime, 'hours24' | 'minutes' | 'dayOfWeek'>,
): OverlapHourSlot[] {
  const slots: OverlapHourSlot[] = [];
  for (let h = 0; h < 24; h++) {
    const coFuture = advanceClockArithmetic(coZoned, h * 60);
    const esFuture = advanceClockArithmetic(esZoned, h * 60);
    const coAwake = !getCurrentActivity(schedule, 'co', coFuture).isAsleep;
    const esAwake = !getCurrentActivity(schedule, 'es', esFuture).isAsleep;
    slots.push({
      offsetHours: h,
      coHour24: coFuture.hours24,
      esHour24: esFuture.hours24,
      coAwake,
      esAwake,
      bothAwake: coAwake && esAwake,
    });
  }
  return slots;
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
  getOverlapSlots?: () => OverlapHourSlot[];
}

function formatShortHour12(hour24: number): string {
  const h12 = hour24 % 12 || 12;
  return `${h12}${hour24 >= 12 ? 'p' : 'a'}`;
}

function syncTimeMachineDOM(
  dock: HTMLElement,
  activeBackdrop: BackdropId,
  slots?: OverlapHourSlot[],
): void {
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

  const radarStrip = dock.querySelector<HTMLElement>('#alliance-radar-strip');
  if (radarStrip && slots && slots.length === 24) {
    const activeHour = Math.min(23, Math.round(currentOffsetMinutes / 60));
    radarStrip.innerHTML = slots
      .map((slot) => {
        const cls = slot.bothAwake
          ? 'is-both'
          : slot.coAwake
            ? 'is-co'
            : slot.esAwake
              ? 'is-es'
              : 'is-sleep';
        const isCurrent = slot.offsetHours === activeHour;
        const label = slot.bothAwake
          ? `En +${slot.offsetHours}h: ambos despiertos (CO ${formatShortHour12(slot.coHour24)} / ES ${formatShortHour12(slot.esHour24)})`
          : `En +${slot.offsetHours}h: CO ${formatShortHour12(slot.coHour24)} / ES ${formatShortHour12(slot.esHour24)}`;
        return `<button type="button" class="radar-hour-cell ${cls}${isCurrent ? ' is-selected' : ''}" data-hour="${slot.offsetHours}" title="${label}" aria-label="${label}">${slot.offsetHours === 0 ? 'YA' : `+${slot.offsetHours}`}</button>`;
      })
      .join('');
  }
}

/**
 * Inicializa la consola desplegable del Radar Temporal 24h + Selector de 3 Bases de La Alianza.
 */
export function initTimeMachineBar(
  dockContainer: HTMLElement | null,
  options: TimeMachineOptions,
): {
  syncBackdrop: (backdrop: BackdropId) => void;
  setOpen: (open: boolean) => void;
  refreshRadar: () => void;
} {
  if (!dockContainer) {
    return { syncBackdrop: () => {}, setOpen: () => {}, refreshRadar: () => {} };
  }

  let activeBackdrop: BackdropId = options.initialBackdrop;
  let isOpen = false;

  dockContainer.innerHTML = `
    <div class="time-machine-bar" id="time-machine-bar">
      <div class="time-machine-header">
        <div class="time-machine-title">
          <span aria-hidden="true">📡</span>
          <strong>Radar 24h de La Alianza</strong>
        </div>
        <div class="time-machine-status" id="time-machine-status" aria-live="polite">En vivo ahora</div>
        <div class="time-machine-header-actions">
          <button
            type="button"
            class="time-jump-together-btn"
            id="time-jump-together-btn"
            aria-label="Saltar a la próxima hora en que Elliot y Papá estén despiertos juntos"
          >
            📞 Juntos
          </button>
          <button
            type="button"
            class="time-machine-reset-btn"
            id="time-machine-reset-btn"
            hidden
            aria-label="Volver a la hora real"
          >
            ⚡ Ahora
          </button>
        </div>
      </div>

      <div class="alliance-radar-wrap">
        <div class="alliance-radar-strip" id="alliance-radar-strip" role="group" aria-label="Mapa de 24 horas para ver cuándo coinciden despiertos"></div>
        <div class="alliance-radar-legend" aria-hidden="true">
          <span><i class="radar-dot is-both"></i>Juntos</span>
          <span><i class="radar-dot is-co"></i>Solo Elliot</span>
          <span><i class="radar-dot is-es"></i>Solo Papá</span>
          <span><i class="radar-dot is-sleep"></i>Durmiendo</span>
        </div>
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

  const refreshRadar = (): void => {
    syncTimeMachineDOM(dockContainer, activeBackdrop, options.getOverlapSlots?.());
  };

  const setOpen = (open: boolean): void => {
    isOpen = open;
    dockContainer.hidden = !open;
    const toggleBtn = document.getElementById('toggle-time-machine-btn');
    if (toggleBtn) {
      toggleBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
      toggleBtn.classList.toggle('is-active', open || isTimeTraveling());
    }
    if (open) {
      refreshRadar();
    }
  };

  const applyOffset = (minutes: number, playAudio: boolean): void => {
    const prev = currentOffsetMinutes;
    const next = setTimeOffsetMinutes(minutes);
    refreshRadar();

    const toggleBtn = document.getElementById('toggle-time-machine-btn');
    if (toggleBtn) {
      toggleBtn.classList.toggle('is-active', isOpen || next > 0);
    }

    if (playAudio && next !== prev) {
      vibrateTap();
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
  const jumpTogetherBtn = dockContainer.querySelector<HTMLButtonElement>('#time-jump-together-btn');
  const radarStrip = dockContainer.querySelector<HTMLElement>('#alliance-radar-strip');
  const presetBtns = dockContainer.querySelectorAll<HTMLButtonElement>('.time-preset-btn');
  const baseBtns = dockContainer.querySelectorAll<HTMLButtonElement>('.base-switch-btn');

  slider?.addEventListener('input', () => applyOffset(Number(slider.value), true));
  resetBtn?.addEventListener('click', () => applyOffset(0, true));

  jumpTogetherBtn?.addEventListener('click', () => {
    const slots = options.getOverlapSlots?.() ?? [];
    const nextSlot = slots.find((s) => s.bothAwake && s.offsetHours > 0) ?? slots.find((s) => s.bothAwake);
    if (nextSlot) {
      applyOffset(nextSlot.offsetHours * 60, true);
    }
  });

  radarStrip?.addEventListener('click', (event) => {
    const target = (event.target as HTMLElement | null)?.closest<HTMLButtonElement>('.radar-hour-cell');
    if (!target) return;
    const hour = Number(target.dataset.hour ?? '0');
    applyOffset(hour * 60, true);
  });

  for (const btn of presetBtns) {
    btn.addEventListener('click', () => applyOffset(Number(btn.dataset.offset ?? '0'), true));
  }

  for (const btn of baseBtns) {
    btn.addEventListener('click', () => {
      const id = btn.dataset.backdrop as BackdropId | undefined;
      if (id === 'battleground' || id === 'hq' || id === 'outpost') {
        activeBackdrop = id;
        vibrateTap();
        refreshRadar();
        options.onBackdropChange(id);
      }
    });
  }

  const toggleBtn = document.getElementById('toggle-time-machine-btn');
  toggleBtn?.addEventListener('click', () => setOpen(!isOpen));

  refreshRadar();

  return {
    syncBackdrop: (backdrop: BackdropId) => {
      activeBackdrop = backdrop;
      refreshRadar();
    },
    setOpen,
    refreshRadar,
  };
}
