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
  getCharacterTitle,
  getCurrentEmotion,
  getCurrentEvolution,
  getStoredEvolution,
  handleAvatarInteraction,
  handleEvolutionInteraction,
  loadAvatars,
  renderEmotionPicker,
  renderEvolutionControls,
  setEmotion,
  setEvolution,
  syncEmotionPickerState,
} from './avatars';
import { CONFIG } from './config';
import { DEFAULT_SCHEDULE, getCurrentActivity, loadSchedule } from './schedule';
import {
  initRocketBridge,
  initSpaceParallax,
  updateRocketBridgeTimeDiff,
} from './space-scene';
import {
  formatSpokenTimeEs,
  initSpeech,
  speakClockStatus,
  stopSpeaking,
} from './speech';
import { createStars } from './stars';
import { formatClockDisplay, getTimeByZone } from './time';
import type {
  ClockDOMElements,
  ClockPrefix,
  Emotion,
  EvolutionLevel,
  ScheduleConfig,
  ZonedTime,
} from './types';

let activeSpeakingTimer: ReturnType<typeof setTimeout> | null = null;

function getClockDOMElements(prefix: ClockPrefix): ClockDOMElements {
  const analogContainer = document.getElementById(`analog-${prefix}`);
  return {
    column: document.getElementById(`col-${prefix}`),
    container: document.querySelector<HTMLElement>(`#col-${prefix} .avatar-container`),
    emotionPickerSlot: document.getElementById(`emotions-${prefix}`),
    evolutionSlot: document.getElementById(`evolution-${prefix}`),
    personLabel: document.getElementById(`person-label-${prefix}`),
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

function adaptSpeechToEvolution(
  prefix: ClockPrefix,
  speechText: string,
  level: EvolutionLevel,
): string {
  if (level === 1) return speechText;
  const evolvedTitle = getCharacterTitle(prefix, level);
  const baseTitle = prefix === 'co' ? 'Elliot Speakerman' : 'Papá TV Man';
  if (speechText.includes(baseTitle)) {
    return speechText.replace(baseTitle, evolvedTitle);
  }
  const shortName = prefix === 'co' ? 'Elliot' : 'Papá';
  return speechText.replace(shortName, evolvedTitle);
}

function handleCardActivation(
  clocks: Record<ClockPrefix, ClockDOMElements>,
  getSchedule: () => ScheduleConfig,
  prefix: ClockPrefix,
): void {
  const { card, column } = clocks[prefix];
  if (!card) return;

  const pulseTargets = card.querySelectorAll<HTMLElement>(
    '.time-display, .analog-clock-container',
  );
  for (const target of pulseTargets) {
    target.classList.remove('zoom-pulse');
    void target.offsetWidth;
    target.classList.add('zoom-pulse');
  }

  const zoned = getTimeByZone(CONFIG.timezones[prefix]);
  const activity = getCurrentActivity(getSchedule(), prefix, zoned);
  const evoLevel = getCurrentEvolution(column);
  const evolvedSpeech = adaptSpeechToEvolution(prefix, activity.speechText, evoLevel);
  const spokenText = formatSpokenTimeEs(prefix, zoned.hours24, zoned.minutes, evolvedSpeech);

  clearSpeakingState(clocks);

  if (isMuted()) {
    return;
  }

  playClockChime();

  card.classList.add('speaking');
  activeSpeakingTimer = setTimeout(() => {
    clearSpeakingState(clocks);
  }, 9000);

  speakClockStatus(spokenText, () => {
    clearSpeakingState(clocks);
  });
}

function setupInteractions(
  clocks: Record<ClockPrefix, ClockDOMElements>,
  getSchedule: () => ScheduleConfig,
): void {
  const prefixes: ClockPrefix[] = ['co', 'es'];

  for (const prefix of prefixes) {
    const { column, container, emotionPickerSlot, evolutionSlot, card } = clocks[prefix];

    if (evolutionSlot) {
      renderEvolutionControls(
        evolutionSlot,
        prefix,
        getCurrentEvolution(container ?? column),
        (selectedLevel) => {
          handleEvolutionInteraction(clocks, prefix, selectedLevel);
        },
        () => {
          handleEvolutionInteraction(clocks, prefix);
        },
      );
    }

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
  evolutionLevel: EvolutionLevel = 1,
): string {
  const location = prefix === 'co' ? 'en Colombia' : 'en España';
  const character = getCharacterTitle(prefix, evolutionLevel);
  return `Reloj de ${character} ${location}: ${hours}:${minutes} ${ampm}, ${activityLabel}. Toca para escuchar la hora en voz alta`;
}

export function formatColumnAriaLabel(
  prefix: ClockPrefix,
  isAwake: boolean,
  emotion: Emotion,
  evolutionLevel: EvolutionLevel = 1,
): string {
  const location = prefix === 'co' ? 'en Colombia' : 'en España';
  const character = getCharacterTitle(prefix, evolutionLevel);
  if (!isAwake) {
    return `Reloj de ${character} ${location} (durmiendo)`;
  }
  const emotionLabel = EMOTION_META[emotion]?.label ?? emotion;
  return `Reloj de ${character} ${location} (despierto, ${emotionLabel})`;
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
    const currentEvo = getCurrentEvolution(clock.container ?? clock.column);
    if (!clock.container?.classList.contains('sleep-nuzzle')) {
      syncEmotionPickerState(clock.column, currentEmotion, !display.isAwake);
    }

    updateAttributeIfChanged(
      clock.column,
      'aria-label',
      formatColumnAriaLabel(prefix, display.isAwake, currentEmotion, currentEvo),
    );
    updateAttributeIfChanged(
      clock.card,
      'aria-label',
      formatCardAriaLabel(
        prefix,
        display.hours,
        display.minutes,
        display.ampm,
        activity.label,
        currentEvo,
      ),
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
  setEvolution(clocks, 'co', getStoredEvolution('co'));
  setEvolution(clocks, 'es', getStoredEvolution('es'));

  createStars(starsContainer, CONFIG.starsCount);
  initSpaceParallax(starsContainer);
  initRocketBridge(bridgeContainer);

  const [, loadedSchedule] = await Promise.all([loadAvatars(clocks), loadSchedule()]);
  schedule = loadedSchedule;

  initSpeech();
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
