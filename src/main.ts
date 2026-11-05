import './styles/main.css';
import { cycleEmotion, loadAvatars, setEmotion } from './avatars';
import { CONFIG } from './config';
import { createStars } from './stars';
import { formatClockDisplay, getTimeByZone } from './time';
import type { ClockDOMElements, ClockPrefix } from './types';

function getClockDOMElements(prefix: ClockPrefix): ClockDOMElements {
  return {
    column: document.getElementById(`col-${prefix}`),
    container: document.querySelector<HTMLElement>(`#col-${prefix} .avatar-container`),
    card: document.getElementById(`card-${prefix}`),
    time: document.getElementById(`time-${prefix}`),
    secondsText: document.getElementById(`sec-text-${prefix}`),
    ampm: document.getElementById(`ampm-${prefix}`),
    icon: document.getElementById(`icon-${prefix}`),
    date: document.getElementById(`date-${prefix}`),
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
        const timeDisplay = card.querySelector<HTMLElement>('.time-display');
        if (timeDisplay) {
          timeDisplay.classList.remove('zoom-pulse');
          void timeDisplay.offsetWidth;
          timeDisplay.classList.add('zoom-pulse');
        }
      });
    }
  }
}

function updateClockUI(clocks: Record<ClockPrefix, ClockDOMElements>, prefix: ClockPrefix): void {
  const timezone = CONFIG.timezones[prefix];
  const zoned = getTimeByZone(timezone);
  const display = formatClockDisplay(zoned);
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

  if (clock.time) clock.time.textContent = `${display.hours}:${display.minutes}`;
  if (clock.secondsText) clock.secondsText.textContent = display.seconds;
  if (clock.ampm) clock.ampm.textContent = display.ampm;
  if (clock.icon) clock.icon.textContent = display.icon;
  if (clock.date) clock.date.textContent = display.formattedDate;
}

async function init(): Promise<void> {
  const starsContainer = document.getElementById('stars');
  const clocks: Record<ClockPrefix, ClockDOMElements> = {
    co: getClockDOMElements('co'),
    es: getClockDOMElements('es'),
  };

  setEmotion(clocks, 'co', 'feliz');
  setEmotion(clocks, 'es', 'feliz');

  createStars(starsContainer, CONFIG.starsCount);
  await loadAvatars(clocks);
  setupInteractions(clocks);

  const tick = (): void => {
    updateClockUI(clocks, 'co');
    updateClockUI(clocks, 'es');
    requestAnimationFrame(tick);
  };

  requestAnimationFrame(tick);
}

document.addEventListener('DOMContentLoaded', () => {
  void init();
});
