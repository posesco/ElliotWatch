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
  reactToPortalPayload,
  renderEmotionPicker,
  renderEvolutionControls,
  renderHeroPowerButton,
  setEmotion,
  setEvolution,
  syncEmotionPickerState,
  triggerHeroPower,
} from './avatars';
import { initClockGameModal } from './clock-game';
import { CONFIG } from './config';
import { initHqModal } from './hq-modal';
import {
  getElementCenter,
  spawnAchievementBanner,
  spawnComicBurst,
  spawnFloatingReward,
} from './particles';
import {
  addEnergy,
  getAllianceRank,
  loadProgress,
  recordBestWaveScore,
  setSelectedBackdrop,
  subscribeAchievements,
  subscribeProgress,
} from './progression';
import { DEFAULT_SCHEDULE, getCurrentActivity, loadSchedule } from './schedule';
import { initInteractiveCameos, initSkibidiBattle } from './skibidi-battle';
import { initSoundboardModal } from './soundboard';
import {
  PORTAL_PAYLOAD_BY_ID,
  initRocketBridge,
  initSpaceParallax,
  setSceneBackdrop,
  updateRocketBridgeTimeDiff,
  updateTogetherBadgeUI,
} from './space-scene';
import {
  formatSpokenTimeEs,
  initSpeech,
  speakClockStatus,
  stopSpeaking,
} from './speech';
import { createStars } from './stars';
import { formatClockDisplay, getTimeByZone } from './time';
import {
  computeTogetherStatus,
  getEffectiveDate,
  initTimeMachineBar,
  isTimeTraveling,
} from './time-machine';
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

  const zoned = getTimeByZone(CONFIG.timezones[prefix], getEffectiveDate());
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
      renderHeroPowerButton(evolutionSlot, prefix, () => {
        triggerHeroPower(clocks, prefix, ({ triggeredCombo, wasAsleep }) => {
          if (wasAsleep) return;
          addEnergy(1, 'powersUsed');
          if (triggeredCombo) {
            addEnergy(5, 'combosTriggered');
          }
        });
      });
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
  effectiveNow: Date,
): ZonedTime {
  const timezone = CONFIG.timezones[prefix];
  const zoned = getTimeByZone(timezone, effectiveNow);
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

function updateHudEnergyUI(): void {
  const progress = loadProgress();
  const rank = getAllianceRank(progress.energy);
  const countEl = document.getElementById('hud-energy-count');
  const rankEl = document.getElementById('hud-rank-label');
  if (countEl) countEl.textContent = String(progress.energy);
  if (rankEl) rankEl.textContent = rank.title;
}

let lastPortalRewardAtMs = 0;

function updateAllClocks(
  clocks: Record<ClockPrefix, ClockDOMElements>,
  schedule: ScheduleConfig,
): void {
  const effectiveNow = getEffectiveDate();
  document.body.classList.toggle('time-travel-active', isTimeTraveling());

  const coZoned = updateClockUI(clocks, schedule, 'co', effectiveNow);
  const esZoned = updateClockUI(clocks, schedule, 'es', effectiveNow);
  updateRocketBridgeTimeDiff(coZoned, esZoned);

  const together = computeTogetherStatus(schedule, coZoned, esZoned);
  updateTogetherBadgeUI(together);
}

async function init(): Promise<void> {
  const starsContainer = document.getElementById('stars');
  const battleLayer = document.getElementById('battle-layer');
  const waveHudSlot = document.getElementById('wave-hud-slot');
  const startWaveBtn = document.getElementById('start-wave-btn');
  const bridgeContainer = document.getElementById('space-bridge');
  const timeMachineDock = document.getElementById('time-machine-dock');
  const clockGameModal = document.getElementById('clock-game-modal');
  const clockGameBtn = document.getElementById('open-clock-game-btn');
  const soundboardModal = document.getElementById('soundboard-modal');
  const soundboardBtn = document.getElementById('open-soundboard-btn');
  const hqModal = document.getElementById('hq-modal');
  const hudEnergyBtn = document.getElementById('hud-energy-btn');
  const clocks: Record<ClockPrefix, ClockDOMElements> = {
    co: getClockDOMElements('co'),
    es: getClockDOMElements('es'),
  };

  let schedule: ScheduleConfig = DEFAULT_SCHEDULE;

  setEmotion(clocks, 'co', 'feliz');
  setEmotion(clocks, 'es', 'feliz');
  setEvolution(clocks, 'co', getStoredEvolution('co'));
  setEvolution(clocks, 'es', getStoredEvolution('es'));

  updateHudEnergyUI();
  subscribeProgress(() => updateHudEnergyUI());
  subscribeAchievements((badge) => {
    spawnAchievementBanner(badge.icon, badge.title);
  });

  createStars(starsContainer, CONFIG.starsCount);
  initSpaceParallax(starsContainer);
  initClockGameModal(clockGameModal, clockGameBtn);
  const soundboard = initSoundboardModal(soundboardModal, soundboardBtn);
  document.getElementById('sound-toggle')?.addEventListener('click', () => {
    if (isMuted()) {
      soundboard.stopLoop();
    }
  });
  initInteractiveCameos(starsContainer, ({ energy }) => {
    addEnergy(energy);
  });
  initSkibidiBattle(battleLayer, waveHudSlot, startWaveBtn, {
    onFlush: ({ energy }) => {
      addEnergy(energy, 'skibidisFlushed');
    },
    onWaveComplete: ({ score, bonusEnergy }) => {
      recordBestWaveScore(score);
      if (bonusEnergy > 0) {
        addEnergy(bonusEnergy);
      }
    },
  });
  const initialProgress = loadProgress();
  setSceneBackdrop(starsContainer, initialProgress.selectedBackdrop);
  const timeMachine = initTimeMachineBar(timeMachineDock, {
    initialBackdrop: initialProgress.selectedBackdrop,
    onTimeChange: () => updateAllClocks(clocks, schedule),
    onBackdropChange: (backdrop) => {
      setSceneBackdrop(starsContainer, backdrop);
      setSelectedBackdrop(backdrop);
    },
  });
  initHqModal(hqModal, hudEnergyBtn, {
    onSelectBackdrop: (backdrop) => {
      setSceneBackdrop(starsContainer, backdrop);
      setSelectedBackdrop(backdrop);
      timeMachine.syncBackdrop(backdrop);
    },
  });
  initRocketBridge(bridgeContainer, {
    onPortalDelivered: ({ kind, to }) => {
      reactToPortalPayload(clocks, to, kind);
      const targetEl = clocks[to].container ?? clocks[to].column;
      const center = getElementCenter(targetEl);
      const item = PORTAL_PAYLOAD_BY_ID[kind];
      spawnComicBurst(center.x, center.y, {
        emojis: [item.emoji, '⚡', '✨'],
        count: 14,
      });
      const nowMs = Date.now();
      if (nowMs - lastPortalRewardAtMs >= 2000) {
        lastPortalRewardAtMs = nowMs;
        addEnergy(2, 'portalsSent');
        spawnFloatingReward(center.x, center.y - 44, '+2 ⚡');
      }
    },
  });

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
