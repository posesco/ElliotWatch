import './styles/main.css';
import {
  calculateHandAngles,
  renderAnalogClockFace,
  updateAnalogClock,
} from './analog-clock';
import {
  isMuted,
  playClockChime,
  playToggleSound,
  toggleMuted,
} from './audio';
import {
  EMOTION_META,
  getCurrentEmotion,
  handleAvatarInteraction,
  loadAvatars,
  renderEmotionPicker,
  setEmotion,
  syncEmotionPickerState,
} from './avatars';
import { CONFIG } from './config';
import { DEFAULT_SCHEDULE, getCurrentActivity, loadSchedule } from './schedule';
import {
  initRocketBridge,
  initSpaceParallax,
  updateRocketBridgeTimeDiff,
} from './space-scene';
import { formatSpokenTimeEs, speakClockStatus, stopSpeaking } from './speech';
import { createStars } from './stars';
import { formatClockDisplay, getTimeByZone } from './time';
import type { ClockDOMElements, ClockPrefix, Emotion, ScheduleConfig, ZonedTime } from './types';

let activeSpeakingTimer: ReturnType<typeof setTimeout> | null = null;

function getClockDOMElements(prefix: ClockPrefix): ClockDOMElements {
  const analogContainer = document.getElementById(`analog-${prefix}`);
  return {
    column: document.getElementById(`col-${prefix}`),
    container: document.querySelector<HTMLElement>(`#col-${prefix} .avatar-container`),
    emotionPickerSlot: document.getElementById(`emotions-${prefix}`),
    card: document.getElementById(`card-${prefix}`),
    analogContainer,
    analogClock: analogContainer ? renderAnalogClockFace(analogContainer, prefix) : null,
    time: document.getElementById(`time-${prefix}`),
    secondsText: document.getElementById(`sec-text-${prefix}`),
    ampm: document.getElementById(`ampm-${prefix}`),
    icon: document.getElementById(`icon-${prefix}`),
    date: document.getElementById(`date-${prefix}`),
    activityBadge: document.getElementById(`activity-${prefix}`),
    activityIcon: document.getElementById(`activity-icon-${prefix}`),
    activityText: document.getElementById(`activity-text-${prefix}`),
  };
}

function clearSpeakingState(clocks: Record<ClockPrefix, ClockDOMElements>): void {
  if (activeSpeakingTimer !== null) {
    clearTimeout(activeSpeakingTimer);
    activeSpeakingTimer = null;
  }
  clocks.co.card?.classList.remove('speaking');
  clocks.es.card?.classList.remove('speaking');
}

function updateSoundToggleUI(muted: boolean): void {
  const button = document.getElementById('sound-toggle');
  const icon = document.getElementById('sound-toggle-icon');
  const label = document.getElementById('sound-toggle-label');

  if (button) {
    button.setAttribute('aria-pressed', muted ? 'true' : 'false');
    button.setAttribute(
      'aria-label',
      muted ? 'Activar sonidos y voz' : 'Silenciar sonidos y voz',
    );
    button.classList.toggle('is-muted', muted);
  }
  if (icon) {
    icon.textContent = muted ? '🔇' : '🔊';
  }
  if (label) {
    label.textContent = muted ? 'Silenciado' : 'Sonido activo';
  }
}

function setupSoundToggle(clocks: Record<ClockPrefix, ClockDOMElements>): void {
  updateSoundToggleUI(isMuted());
  const button = document.getElementById('sound-toggle');
  if (!button) return;

  button.addEventListener('click', () => {
    const muted = toggleMuted();
    updateSoundToggleUI(muted);
    if (muted) {
      stopSpeaking();
      clearSpeakingState(clocks);
    } else {
      playToggleSound();
    }
  });
}

function handleCardActivation(
  clocks: Record<ClockPrefix, ClockDOMElements>,
  getSchedule: () => ScheduleConfig,
  prefix: ClockPrefix,
): void {
  const { card } = clocks[prefix];
  if (!card) return;

  const pulseTargets = card.querySelectorAll<HTMLElement>(
    '.time-display, .analog-clock-container',
  );
  for (const target of pulseTargets) {
    target.classList.remove('zoom-pulse');
    void target.offsetWidth;
    target.classList.add('zoom-pulse');
  }

  playClockChime();

  const zoned = getTimeByZone(CONFIG.timezones[prefix]);
  const activity = getCurrentActivity(getSchedule(), prefix, zoned);
  const spokenText = formatSpokenTimeEs(
    prefix,
    zoned.hours24,
    zoned.minutes,
    activity.speechText,
  );

  clearSpeakingState(clocks);
  if (!isMuted()) {
    card.classList.add('speaking');
    activeSpeakingTimer = setTimeout(() => {
      card.classList.remove('speaking');
      activeSpeakingTimer = null;
    }, 4500);
  }

  speakClockStatus(spokenText, () => {
    if (activeSpeakingTimer !== null) {
      clearTimeout(activeSpeakingTimer);
      activeSpeakingTimer = null;
    }
    card.classList.remove('speaking');
  });
}

function setupInteractions(
  clocks: Record<ClockPrefix, ClockDOMElements>,
  getSchedule: () => ScheduleConfig,
): void {
  const prefixes: ClockPrefix[] = ['co', 'es'];

  for (const prefix of prefixes) {
    const { column, container, emotionPickerSlot, card } = clocks[prefix];

    if (emotionPickerSlot) {
      renderEmotionPicker(
        emotionPickerSlot,
        prefix,
        getCurrentEmotion(container ?? column),
        (selectedEmotion) => {
          handleAvatarInteraction(clocks, prefix, selectedEmotion);
        },
      );
    }

    if (container) {
      container.addEventListener('click', (e) => {
        e.stopPropagation();
        handleAvatarInteraction(clocks, prefix);
      });

      container.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          e.stopPropagation();
          handleAvatarInteraction(clocks, prefix);
        }
      });
    }

    if (card) {
      card.addEventListener('click', () => {
        handleCardActivation(clocks, getSchedule, prefix);
      });

      card.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          handleCardActivation(clocks, getSchedule, prefix);
        }
      });
    }
  }
}

function updateTextIfChanged(element: HTMLElement | null, value: string): void {
  if (element && element.textContent !== value) {
    element.textContent = value;
  }
}

export function updateAttributeIfChanged(
  element: HTMLElement | null,
  attribute: string,
  value: string,
): void {
  if (element && element.getAttribute(attribute) !== value) {
    element.setAttribute(attribute, value);
  }
}

export function formatCardAriaLabel(
  prefix: ClockPrefix,
  hours: string,
  minutes: string,
  ampm: string,
  activityLabel: string,
): string {
  const personLocation = prefix === 'co' ? 'Elliot en Colombia' : 'Papá en España';
  return `Reloj de ${personLocation}: ${hours}:${minutes} ${ampm}, ${activityLabel}. Toca para escuchar la hora en voz alta`;
}

export function formatColumnAriaLabel(
  prefix: ClockPrefix,
  isAwake: boolean,
  emotion: Emotion,
): string {
  const personLocation = prefix === 'co' ? 'Elliot en Colombia' : 'Papá en España';
  if (!isAwake) {
    return `Reloj de ${personLocation} (durmiendo)`;
  }
  const emotionLabel = EMOTION_META[emotion]?.label ?? emotion;
  return `Reloj de ${personLocation} (despierto, ${emotionLabel})`;
}

function isReducedMotionPreferred(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

function updateClockUI(
  clocks: Record<ClockPrefix, ClockDOMElements>,
  schedule: ScheduleConfig,
  prefix: ClockPrefix,
): ZonedTime {
  const timezone = CONFIG.timezones[prefix];
  const zoned = getTimeByZone(timezone);
  const activity = getCurrentActivity(schedule, prefix, zoned);
  const display = formatClockDisplay(zoned, activity.isAsleep);
  const clock = clocks[prefix];

  if (clock.column && clock.card) {
    if (display.isAwake) {
      clock.column.classList.add('awake');
      clock.column.classList.remove('asleep');
      clock.card.classList.add('theme-day');
      clock.card.classList.remove('theme-night');
      clock.container?.classList.remove('sleep-nuzzle');
    } else {
      clock.column.classList.add('asleep');
      clock.column.classList.remove('awake');
      clock.card.classList.add('theme-night');
      clock.card.classList.remove('theme-day');
    }

    const currentEmotion = getCurrentEmotion(clock.container ?? clock.column);
    if (!clock.container?.classList.contains('sleep-nuzzle')) {
      syncEmotionPickerState(clock.column, currentEmotion, !display.isAwake);
    }

    updateAttributeIfChanged(
      clock.column,
      'aria-label',
      formatColumnAriaLabel(prefix, display.isAwake, currentEmotion),
    );
    updateAttributeIfChanged(
      clock.card,
      'aria-label',
      formatCardAriaLabel(prefix, display.hours, display.minutes, display.ampm, activity.label),
    );
  }

  if (clock.analogClock) {
    const smoothSeconds = !isReducedMotionPreferred();
    const angles = calculateHandAngles(zoned, smoothSeconds);
    updateAnalogClock(clock.analogClock, angles);
  }

  updateTextIfChanged(clock.time, `${display.hours}:${display.minutes}`);
  updateTextIfChanged(clock.secondsText, display.seconds);
  updateTextIfChanged(clock.ampm, display.ampm);
  updateTextIfChanged(clock.icon, display.icon);
  updateTextIfChanged(clock.date, display.formattedDate);
  updateTextIfChanged(clock.activityIcon, activity.icon);
  updateTextIfChanged(clock.activityText, activity.label);

  return zoned;
}

function updateAllClocks(
  clocks: Record<ClockPrefix, ClockDOMElements>,
  schedule: ScheduleConfig,
): void {
  const coZoned = updateClockUI(clocks, schedule, 'co');
  const esZoned = updateClockUI(clocks, schedule, 'es');
  updateRocketBridgeTimeDiff(coZoned, esZoned);
}

async function init(): Promise<void> {
  const starsContainer = document.getElementById('stars');
  const bridgeContainer = document.getElementById('space-bridge');
  const clocks: Record<ClockPrefix, ClockDOMElements> = {
    co: getClockDOMElements('co'),
    es: getClockDOMElements('es'),
  };

  let schedule: ScheduleConfig = DEFAULT_SCHEDULE;

  setEmotion(clocks, 'co', 'feliz');
  setEmotion(clocks, 'es', 'feliz');

  createStars(starsContainer, CONFIG.starsCount);
  initSpaceParallax(starsContainer);
  initRocketBridge(bridgeContainer);

  const [, loadedSchedule] = await Promise.all([loadAvatars(clocks), loadSchedule()]);
  schedule = loadedSchedule;

  setupSoundToggle(clocks);
  setupInteractions(clocks, () => schedule);

  const tick = (): void => {
    updateAllClocks(clocks, schedule);
    requestAnimationFrame(tick);
  };

  requestAnimationFrame(tick);
}

document.addEventListener('DOMContentLoaded', () => {
  void init();
});
