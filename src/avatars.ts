import { CONFIG } from './config';
import type { ClockDOMElements, ClockPrefix, Emotion } from './types';

const AVATAR_SOURCES: ReadonlyArray<{ prefix: ClockPrefix; path: string }> = [
  { prefix: 'co', path: 'assets/elliot.svg' },
  { prefix: 'es', path: 'assets/papa.svg' },
];

/**
 * Carga los SVGs de los avatares desde archivos externos e inyecta en el DOM.
 */
export async function loadAvatars(clocks: Record<ClockPrefix, ClockDOMElements>): Promise<void> {
  await Promise.all(
    AVATAR_SOURCES.map(async (avatar) => {
      try {
        const response = await fetch(avatar.path);
        if (!response.ok) {
          throw new Error(`HTTP ${response.status} al cargar ${avatar.path}`);
        }
        const svgText = await response.text();
        const container = clocks[avatar.prefix].container;
        if (container) {
          container.innerHTML = svgText;
        }
      } catch (error) {
        console.error(`Error cargando avatar ${avatar.prefix}:`, error);
      }
    }),
  );
}

/**
 * Cambia la emoción de un astronauta y sincroniza tanto el contenedor como la columna.
 */
export function setEmotion(
  clocks: Record<ClockPrefix, ClockDOMElements>,
  prefix: ClockPrefix,
  emotion: Emotion,
): void {
  const { container, column } = clocks[prefix];
  if (!container || !column) return;

  for (const e of CONFIG.emocionesCiclo) {
    container.classList.remove(`emotion-${e}`);
    column.classList.remove(`emotion-${e}`);
  }

  container.classList.add(`emotion-${emotion}`);
  column.classList.add(`emotion-${emotion}`);
}

/**
 * Avanza a la siguiente emoción del ciclo para el astronauta indicado.
 */
export function cycleEmotion(
  clocks: Record<ClockPrefix, ClockDOMElements>,
  prefix: ClockPrefix,
): Emotion {
  const { container } = clocks[prefix];
  const currentEmotion: Emotion =
    CONFIG.emocionesCiclo.find((e) => container?.classList.contains(`emotion-${e}`)) ?? 'feliz';
  const currentIndex = CONFIG.emocionesCiclo.indexOf(currentEmotion);
  const nextIndex = (currentIndex + 1) % CONFIG.emocionesCiclo.length;
  const nextEmotion = CONFIG.emocionesCiclo[nextIndex] ?? 'feliz';

  setEmotion(clocks, prefix, nextEmotion);
  return nextEmotion;
}
