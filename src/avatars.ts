import { playEmotionSound, playSleepSound } from './audio';
import { CONFIG } from './config';
import type { ClockDOMElements, ClockPrefix, Emotion } from './types';

export interface EmotionMeta {
  emoji: string;
  label: string;
}

export const EMOTION_META: Record<Emotion, EmotionMeta> = {
  feliz: { emoji: '😊', label: '¡Feliz!' },
  sorpresa: { emoji: '😮', label: '¡Sorpresa!' },
  triste: { emoji: '😢', label: 'Triste' },
  ira: { emoji: '😠', label: 'Enojado' },
  miedo: { emoji: '😨', label: 'Asustado' },
  asco: { emoji: '🤢', label: 'Asco' },
};

const AVATAR_SOURCES: ReadonlyArray<{ prefix: ClockPrefix; path: string }> = [
  { prefix: 'co', path: 'assets/elliot.svg' },
  { prefix: 'es', path: 'assets/papa.svg' },
];

const reactionTimers = new Map<ClockPrefix, ReturnType<typeof setTimeout>>();

/**
 * Carga los SVGs de los avatares desde archivos externos e inyecta en el DOM.
 * Asegura que el SVG interno sea decorativo (`aria-hidden="true"`).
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
          const svgEl = container.querySelector('svg');
          if (svgEl) {
            svgEl.setAttribute('aria-hidden', 'true');
            svgEl.setAttribute('focusable', 'false');
          }
        }
      } catch (error) {
        console.error(`Error cargando avatar ${avatar.prefix}:`, error);
      }
    }),
  );
}

/**
 * Obtiene la emoción actual a partir de las clases CSS del contenedor o columna.
 */
export function getCurrentEmotion(element: HTMLElement | null): Emotion {
  if (!element) return 'feliz';
  return (
    CONFIG.emocionesCiclo.find((emotion) => element.classList.contains(`emotion-${emotion}`)) ??
    'feliz'
  );
}

/**
 * Sincroniza el estado visual y accesible de la barra de emociones (botón activo y etiqueta)
 * según la emoción actual y si el astronauta está dormido.
 */
export function syncEmotionPickerState(
  column: HTMLElement,
  emotion: Emotion,
  isAsleep: boolean,
): void {
  const picker = column.classList.contains('emotion-picker')
    ? column
    : column.querySelector<HTMLElement>('.emotion-picker');

  if (picker) {
    picker.classList.toggle('is-asleep', isAsleep);
  }

  const statusPill = column.querySelector<HTMLElement>('.emotion-status-pill');
  if (statusPill) {
    const meta = EMOTION_META[emotion] ?? EMOTION_META.feliz;
    const expectedText = isAsleep ? '😴 Durmiendo' : `${meta.emoji} ${meta.label}`;
    statusPill.classList.remove('is-nuzzling');
    if (statusPill.textContent !== expectedText) {
      statusPill.textContent = expectedText;
    }
  }

  const buttons = column.querySelectorAll<HTMLButtonElement>('.emotion-btn');
  for (const button of buttons) {
    const isSelected = button.dataset.emotion === emotion;
    const pressedValue = isSelected ? 'true' : 'false';
    if (button.getAttribute('aria-pressed') !== pressedValue) {
      button.setAttribute('aria-pressed', pressedValue);
    }
    button.classList.toggle('active', isSelected && !isAsleep);
  }
}

/**
 * Renderiza la barra interactiva de emociones (6 botones de emoji + etiqueta de estado)
 * para que Elliot pueda elegir cualquier emoción o ver cómo se siente cada astronauta.
 */
export function renderEmotionPicker(
  container: HTMLElement,
  prefix: ClockPrefix,
  currentEmotion: Emotion,
  onSelect: (emotion: Emotion) => void,
): void {
  container.innerHTML = '';

  const picker = document.createElement('div');
  picker.className = 'emotion-picker';
  picker.id = `emotion-picker-${prefix}`;
  picker.setAttribute('role', 'group');
  picker.setAttribute('aria-label', 'Cambiar emoción');

  const statusPill = document.createElement('div');
  statusPill.className = 'emotion-status-pill';
  statusPill.id = `emotion-status-${prefix}`;
  statusPill.setAttribute('aria-live', 'polite');

  const meta = EMOTION_META[currentEmotion] ?? EMOTION_META.feliz;
  statusPill.textContent = `${meta.emoji} ${meta.label}`;

  const btnList = document.createElement('div');
  btnList.className = 'emotion-btn-list';

  for (const emotion of CONFIG.emocionesCiclo) {
    const emotionMeta = EMOTION_META[emotion];
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'emotion-btn';
    button.dataset.emotion = emotion;
    button.textContent = emotionMeta.emoji;
    button.setAttribute('aria-label', emotionMeta.label);
    button.setAttribute('title', emotionMeta.label);
    const isSelected = emotion === currentEmotion;
    button.setAttribute('aria-pressed', isSelected ? 'true' : 'false');
    if (isSelected) {
      button.classList.add('active');
    }

    button.addEventListener('click', (event) => {
      event.stopPropagation();
      onSelect(emotion);
    });

    btnList.appendChild(button);
  }

  picker.appendChild(statusPill);
  picker.appendChild(btnList);
  container.appendChild(picker);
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
  if (!container && !column) return;

  for (const e of CONFIG.emocionesCiclo) {
    container?.classList.remove(`emotion-${e}`);
    column?.classList.remove(`emotion-${e}`);
  }

  container?.classList.add(`emotion-${emotion}`);
  column?.classList.add(`emotion-${emotion}`);

  if (column) {
    syncEmotionPickerState(column, emotion, column.classList.contains('asleep'));
  }
}

/**
 * Avanza a la siguiente emoción del ciclo para el astronauta indicado.
 */
export function cycleEmotion(
  clocks: Record<ClockPrefix, ClockDOMElements>,
  prefix: ClockPrefix,
): Emotion {
  const { container, column } = clocks[prefix];
  const currentEmotion = getCurrentEmotion(container ?? column);
  const currentIndex = CONFIG.emocionesCiclo.indexOf(currentEmotion);
  const nextIndex = (currentIndex + 1) % CONFIG.emocionesCiclo.length;
  const nextEmotion = CONFIG.emocionesCiclo[nextIndex] ?? 'feliz';

  setEmotion(clocks, prefix, nextEmotion);
  return nextEmotion;
}

/**
 * Gestiona la interacción con un avatar o con su selector de emociones:
 * - Si está `.asleep`: respeta el sueño (no despierta ni cambia la emoción), activa `.sleep-nuzzle`,
 *   muestra `💤 Shhh... está durmiendo` y reproduce el sonido de cuna.
 * - Si está `.awake`: cambia o cicla la emoción, activa `.avatar-bounce`, sincroniza el selector
 *   y reproduce el sonido de la emoción correspondiente.
 */
export function handleAvatarInteraction(
  clocks: Record<ClockPrefix, ClockDOMElements>,
  prefix: ClockPrefix,
  targetEmotion?: Emotion,
): Emotion {
  const { column, container } = clocks[prefix];
  const currentEmotion = getCurrentEmotion(container ?? column);
  const isAsleep = column?.classList.contains('asleep') ?? false;

  const existingTimer = reactionTimers.get(prefix);
  if (existingTimer !== undefined) {
    clearTimeout(existingTimer);
    reactionTimers.delete(prefix);
  }

  if (isAsleep) {
    if (container) {
      container.classList.remove('avatar-bounce', 'sleep-nuzzle');
      void container.offsetWidth;
      container.classList.add('sleep-nuzzle');
    }

    const statusPill = column?.querySelector<HTMLElement>('.emotion-status-pill');
    if (statusPill) {
      statusPill.textContent = '💤 Shhh... está durmiendo';
      statusPill.classList.add('is-nuzzling');
    }

    playSleepSound();

    const timer = setTimeout(() => {
      container?.classList.remove('sleep-nuzzle');
      if (column) {
        syncEmotionPickerState(
          column,
          getCurrentEmotion(container ?? column),
          column.classList.contains('asleep'),
        );
      }
      reactionTimers.delete(prefix);
    }, 2000);
    reactionTimers.set(prefix, timer);

    return currentEmotion;
  }

  const nextEmotion =
    targetEmotion !== undefined
      ? (setEmotion(clocks, prefix, targetEmotion), targetEmotion)
      : cycleEmotion(clocks, prefix);

  if (container) {
    container.classList.remove('sleep-nuzzle', 'avatar-bounce');
    void container.offsetWidth;
    container.classList.add('avatar-bounce');
  }

  if (column) {
    syncEmotionPickerState(column, nextEmotion, false);
  }

  playEmotionSound(nextEmotion);

  const timer = setTimeout(() => {
    container?.classList.remove('avatar-bounce');
    reactionTimers.delete(prefix);
  }, 650);
  reactionTimers.set(prefix, timer);

  return nextEmotion;
}
