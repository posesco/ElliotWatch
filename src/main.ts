import './styles/main.css';
import {
  calculateHandAngles,
  renderAnalogClockFace,
  updateAnalogClock,
} from './analog-clock';
import { cycleEmotion, loadAvatars, setEmotion } from './avatars';
import { CONFIG } from './config';
import { DEFAULT_SCHEDULE, getCurrentActivity, loadSchedule } from './schedule';
import { createStars } from './stars';
import { formatClockDisplay, getTimeByZone } from './time';
import type { ClockDOMElements, ClockPrefix, ScheduleConfig } from './types';

function getClockDOMElements(prefix: ClockPrefix): ClockDOMElements {
  const analogContainer = document.getElementById(`analog-${prefix}`);
  return {
    column: document.getElementById(`col-${prefix}`),
    container: document.querySelector<HTMLElement>(`#col-${prefix} .avatar-container`),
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

function setupInteractions(clocks: Record<ClockPrefix, ClockDOMElements>): void {
  const prefixes: ClockPrefix[] = ['co', 'es'];

  for (const prefix of prefixes) {
    const { container, card } = clocks[prefix];

    if (container) {
      container.addEventListener('click', (e) => {
        e.stopPropagation();
        cycleEmotion(clocks, prefix);
      });
    }

    if (card) {
      card.addEventListener('click', () => {
        const pulseTargets = card.querySelectorAll<HTMLElement>(
          '.time-display, .analog-clock-container',
        );
        for (const target of pulseTargets) {
          target.classList.remove('zoom-pulse');
          void target.offsetWidth;
          target.classList.add('zoom-pulse');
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
): void {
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
    } else {
      clock.column.classList.add('asleep');
      clock.column.classList.remove('awake');
      clock.card.classList.add('theme-night');
      clock.card.classList.remove('theme-day');
    }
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
}

async function init(): Promise<void> {
  const starsContainer = document.getElementById('stars');
  const clocks: Record<ClockPrefix, ClockDOMElements> = {
    co: getClockDOMElements('co'),
    es: getClockDOMElements('es'),
  };

  let schedule: ScheduleConfig = DEFAULT_SCHEDULE;

  setEmotion(clocks, 'co', 'feliz');
  setEmotion(clocks, 'es', 'feliz');

  createStars(starsContainer, CONFIG.starsCount);
  const [, loadedSchedule] = await Promise.all([loadAvatars(clocks), loadSchedule()]);
  schedule = loadedSchedule;

  setupInteractions(clocks);

  const tick = (): void => {
    updateClockUI(clocks, schedule, 'co');
    updateClockUI(clocks, schedule, 'es');
    requestAnimationFrame(tick);
  };

  requestAnimationFrame(tick);
}

document.addEventListener('DOMContentLoaded', () => {
  void init();
});
