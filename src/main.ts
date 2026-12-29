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
  getCharacterTitle,
  getCurrentEvolution,
  getStoredEvolution,
  handleAvatarInteraction,
  handleEvolutionInteraction,
  loadAvatars,
  reactToPortalPayload,
  renderEvolutionControls,
  renderHeroPowerButton,
  setEvolution,
  setTvScreenMode,
  triggerHeroPower,
} from './avatars';
import { initClockGameModal } from './clock-game';
import { CONFIG } from './config';
import { vibrateTap } from './haptics';
import { initHqModal } from './hq-modal';
import {
  getElementCenter,
  spawnAchievementBanner,
  spawnComicBurst,
  spawnComicPop,
  spawnFloatingReward,
  spawnFlyingProjectile,
  spawnShockwave,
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
import {
  initInteractiveCameos,
  initSkibidiBattle,
  type SkibidiBattleController,
} from './skibidi-battle';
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
  compute24hOverlapMap,
  computeTogetherStatus,
  getEffectiveDate,
  initTimeMachineBar,
  isTimeTraveling,
} from './time-machine';
import type {
  ClockDOMElements,
  ClockPrefix,
  EvolutionLevel,
  ScheduleConfig,
  ZonedTime,
} from './types';

let activeSpeakingTimer: ReturnType<typeof setTimeout> | null = null;
let lastRenderedSecondKey = -1;
let lastHandFrameMs = 0;

function getClockDOMElements(prefix: ClockPrefix): ClockDOMElements {
  const analogContainer = document.getElementById(`analog-${prefix}`);
  return {
    column: document.getElementById(`col-${prefix}`),
    container: document.querySelector<HTMLElement>(`#col-${prefix} .avatar-container`),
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
    label.textContent = muted ? 'Silencio' : 'Sonido';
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

  vibrateTap();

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
  battle: SkibidiBattleController,
): void {
  const prefixes: ClockPrefix[] = ['co', 'es'];

  for (const prefix of prefixes) {
    const { column, container, evolutionSlot, card } = clocks[prefix];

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
          const origin = getElementCenter(container ?? column);
          const evoLevel = getCurrentEvolution(container ?? column);
          battle.blastByHeroPower(origin, prefix, evoLevel, triggeredCombo);
        });
      });
    }

    if (container) {
      const onPartyBonus = (): void => {
        addEnergy(3);
      };

      container.addEventListener('click', (e) => {
        e.stopPropagation();
        handleAvatarInteraction(clocks, prefix, onPartyBonus);
      });

      container.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          e.stopPropagation();
          handleAvatarInteraction(clocks, prefix, onPartyBonus);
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
  evolutionLevel: EvolutionLevel = 1,
): string {
  const location = prefix === 'co' ? 'en Colombia' : 'en España';
  const character = getCharacterTitle(prefix, evolutionLevel);
  return isAwake
    ? `Reloj de ${character} ${location} (despierto)`
    : `Reloj de ${character} ${location} (durmiendo)`;
}

function isReducedMotionPreferred(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

function updateClockFullUI(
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

    const currentEvo = getCurrentEvolution(clock.container ?? clock.column);
    updateAttributeIfChanged(
      clock.column,
      'aria-label',
      formatColumnAriaLabel(prefix, display.isAwake, currentEvo),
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

function updateAnalogHandsOnly(
  clocks: Record<ClockPrefix, ClockDOMElements>,
  effectiveNow: Date,
): void {
  const smoothSeconds = !isReducedMotionPreferred();
  for (const prefix of ['co', 'es'] as const) {
    const clock = clocks[prefix];
    if (!clock.analogClock) continue;
    const zoned = getTimeByZone(CONFIG.timezones[prefix], effectiveNow);
    const angles = calculateHandAngles(zoned, smoothSeconds);
    updateAnalogClock(clock.analogClock, angles);
  }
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
  forceFull = false,
): void {
  const effectiveNow = getEffectiveDate();
  const secondKey = Math.floor(effectiveNow.getTime() / 1000);

  if (forceFull || secondKey !== lastRenderedSecondKey) {
    lastRenderedSecondKey = secondKey;
    document.body.classList.toggle('time-travel-active', isTimeTraveling());

    const coZoned = updateClockFullUI(clocks, schedule, 'co', effectiveNow);
    const esZoned = updateClockFullUI(clocks, schedule, 'es', effectiveNow);
    updateRocketBridgeTimeDiff(coZoned, esZoned);

    const together = computeTogetherStatus(schedule, coZoned, esZoned);
    updateTogetherBadgeUI(together);
    return;
  }

  // Entre segundos: solo rotar las manecillas analógicas a ~15 fps suaves (ahorra 85%+ de CPU en tablet)
  const nowPerf = typeof performance !== 'undefined' ? performance.now() : Date.now();
  if (!isReducedMotionPreferred() && nowPerf - lastHandFrameMs >= 66) {
    lastHandFrameMs = nowPerf;
    updateAnalogHandsOnly(clocks, effectiveNow);
  }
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

  setTvScreenMode(clocks, 'normal');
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
  const battle = initSkibidiBattle(battleLayer, waveHudSlot, startWaveBtn, {
    onFlush: ({ energy }) => {
      addEnergy(energy, 'skibidisFlushed');
    },
    onBossDefeat: ({ energy }) => {
      addEnergy(energy, 'bossesDefeated');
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
    onTimeChange: () => updateAllClocks(clocks, schedule, true),
    onBackdropChange: (backdrop) => {
      setSceneBackdrop(starsContainer, backdrop);
      setSelectedBackdrop(backdrop);
    },
    getOverlapSlots: () => {
      const now = new Date();
      const coNow = getTimeByZone(CONFIG.timezones.co, now);
      const esNow = getTimeByZone(CONFIG.timezones.es, now);
      return compute24hOverlapMap(schedule, coNow, esNow);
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
    onPortalLaunch: ({ kind, from, to }) => {
      const fromEl = clocks[from].container ?? clocks[from].column;
      const toEl = clocks[to].container ?? clocks[to].column;
      const start = getElementCenter(fromEl);
      const end = getElementCenter(toEl);
      const item = PORTAL_PAYLOAD_BY_ID[kind];
      spawnFlyingProjectile(
        start.x,
        start.y,
        end.x,
        end.y,
        item.emoji,
        from === 'co' ? '#ef4444' : '#a855f7',
        580,
      );
    },
    onPortalDelivered: ({ kind, to }) => {
      reactToPortalPayload(clocks, to, kind);
      const targetEl = clocks[to].container ?? clocks[to].column;
      const center = getElementCenter(targetEl);
      const item = PORTAL_PAYLOAD_BY_ID[kind];
      const accent = to === 'co' ? '#ef4444' : '#a855f7';
      spawnShockwave(center.x, center.y, accent, 140, 6);
      spawnComicPop(center.x, center.y - 24, `¡${item.label.toUpperCase()}!`, accent);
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
  setupInteractions(clocks, () => schedule, battle);

  updateAllClocks(clocks, schedule, true);

  const tick = (): void => {
    if (typeof document === 'undefined' || !document.hidden) {
      updateAllClocks(clocks, schedule);
    }
    requestAnimationFrame(tick);
  };

  requestAnimationFrame(tick);
}

document.addEventListener('DOMContentLoaded', () => {
  void init();
});
