import {
  playComboBeamSound,
  playEmotionSound,
  playEvolutionSound,
  playSleepSound,
  playSonicBlastSound,
  playTvHypnoBeamSound,
} from './audio';
import { CONFIG } from './config';
import { getElementCenter, spawnComicBurst, spawnFloatingReward, triggerBaseShake } from './particles';
import { PORTAL_PAYLOAD_BY_ID } from './space-scene';
import type {
  ClockDOMElements,
  ClockPrefix,
  Emotion,
  EvolutionLevel,
  PortalPayloadKind,
} from './types';

export interface EmotionMeta {
  emoji: string;
  label: string;
}

export interface EvolutionMeta {
  name: string;
  shortLabel: string;
}

export const EVOLUTION_STORAGE_KEY = 'elliot-watch-evolutions';

export const EVOLUTION_LEVELS: readonly EvolutionLevel[] = [1, 2, 3];

export const EVOLUTION_META: Record<ClockPrefix, Record<EvolutionLevel, EvolutionMeta>> = {
  co: {
    1: { name: 'Speakerman', shortLabel: 'Normal' },
    2: { name: 'Dark Speakerman', shortLabel: 'Dark' },
    3: { name: 'Titan Speakerman', shortLabel: 'Titán' },
  },
  es: {
    1: { name: 'TV Man', shortLabel: 'Normal' },
    2: { name: 'Large TV Man', shortLabel: 'Large' },
    3: { name: 'Titan TV Man', shortLabel: 'Titán' },
  },
};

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
const evolutionTimers = new Map<ClockPrefix, ReturnType<typeof setTimeout>>();

/**
 * Lee el nivel de evolución guardado en localStorage para un personaje (por defecto 1).
 */
export function getStoredEvolution(prefix: ClockPrefix): EvolutionLevel {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const raw = window.localStorage.getItem(EVOLUTION_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<Record<ClockPrefix, unknown>>;
        const val = parsed[prefix];
        if (val === 1 || val === 2 || val === 3) {
          return val;
        }
      }
    }
  } catch {
    // Ignorar errores de almacenamiento
  }
  return 1;
}

/**
 * Persiste el nivel de evolución de un personaje en localStorage.
 */
export function saveStoredEvolution(prefix: ClockPrefix, level: EvolutionLevel): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const raw = window.localStorage.getItem(EVOLUTION_STORAGE_KEY);
      let state: Partial<Record<ClockPrefix, EvolutionLevel>> = {};
      if (raw) {
        state = JSON.parse(raw) as Partial<Record<ClockPrefix, EvolutionLevel>>;
      }
      state[prefix] = level;
      window.localStorage.setItem(EVOLUTION_STORAGE_KEY, JSON.stringify(state));
    }
  } catch {
    // Ignorar errores de almacenamiento
  }
}

/**
 * Obtiene el nivel de evolución actual (1, 2 o 3) desde las clases CSS del elemento.
 */
export function getCurrentEvolution(element: HTMLElement | null): EvolutionLevel {
  if (!element) return 1;
  if (element.classList.contains('evo-3')) return 3;
  if (element.classList.contains('evo-2')) return 2;
  return 1;
}

/**
 * Devuelve el nombre completo temático según el prefijo y el nivel de evolución.
 */
export function getCharacterTitle(prefix: ClockPrefix, level: EvolutionLevel): string {
  const roleName = EVOLUTION_META[prefix][level].name;
  return prefix === 'co' ? `Elliot ${roleName}` : `Papá ${roleName}`;
}

/**
 * Sincroniza el estado visual y accesible del panel de evolución.
 */
export function syncEvolutionControlsState(
  column: HTMLElement,
  prefix: ClockPrefix,
  level: EvolutionLevel,
): void {
  const buttons = column.querySelectorAll<HTMLButtonElement>('.evo-stage-btn');
  for (const button of buttons) {
    const isSelected = Number(button.dataset.level) === level;
    button.setAttribute('aria-pressed', isSelected ? 'true' : 'false');
    button.classList.toggle('active', isSelected);
  }

  const cycleBtn = column.querySelector<HTMLButtonElement>('.evo-cycle-btn');
  if (cycleBtn) {
    const nextLevel: EvolutionLevel = level === 3 ? 1 : ((level + 1) as EvolutionLevel);
    const nextName = EVOLUTION_META[prefix][nextLevel].name;
    cycleBtn.textContent = level === 3 ? '↺ Forma base' : `⚡ Evolucionar`;
    cycleBtn.setAttribute(
      'aria-label',
      level === 3 ? `Volver a ${nextName}` : `Evolucionar a ${nextName}`,
    );
    cycleBtn.classList.toggle('is-titan', level === 3);
  }
}

/**
 * Renderiza el control interactivo de evolución (botón principal Evolucionar + 3 niveles).
 */
export function renderEvolutionControls(
  container: HTMLElement,
  prefix: ClockPrefix,
  currentLevel: EvolutionLevel,
  onSelect: (level: EvolutionLevel) => void,
  onCycle: () => void,
): void {
  container.innerHTML = '';

  const bar = document.createElement('div');
  bar.className = 'evolution-bar';
  bar.id = `evolution-bar-${prefix}`;
  bar.setAttribute('role', 'group');
  bar.setAttribute(
    'aria-label',
    prefix === 'co' ? 'Evoluciones de Elliot Speakerman' : 'Evoluciones de Papá TV Man',
  );

  const cycleBtn = document.createElement('button');
  cycleBtn.type = 'button';
  cycleBtn.className = 'evo-cycle-btn';
  cycleBtn.id = `evo-cycle-${prefix}`;
  cycleBtn.textContent = currentLevel === 3 ? '↺ Forma base' : '⚡ Evolucionar';
  cycleBtn.addEventListener('click', (event) => {
    event.stopPropagation();
    onCycle();
  });

  const stagesGroup = document.createElement('div');
  stagesGroup.className = 'evo-stages';

  for (const level of EVOLUTION_LEVELS) {
    const meta = EVOLUTION_META[prefix][level];
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'evo-stage-btn';
    btn.dataset.level = String(level);
    btn.textContent = meta.shortLabel;
    btn.setAttribute('aria-label', meta.name);
    btn.setAttribute('title', meta.name);
    const isSelected = level === currentLevel;
    btn.setAttribute('aria-pressed', isSelected ? 'true' : 'false');
    if (isSelected) {
      btn.classList.add('active');
    }

    btn.addEventListener('click', (event) => {
      event.stopPropagation();
      onSelect(level);
    });

    stagesGroup.appendChild(btn);
  }

  bar.appendChild(cycleBtn);
  bar.appendChild(stagesGroup);
  container.appendChild(bar);
}

/**
 * Aplica un nivel de evolución (1, 2 o 3) al personaje, actualiza clases, etiqueta y modo Titán global.
 */
export function setEvolution(
  clocks: Record<ClockPrefix, ClockDOMElements>,
  prefix: ClockPrefix,
  level: EvolutionLevel,
): void {
  const { container, column, personLabel } = clocks[prefix];
  if (!container && !column) return;

  for (const lv of EVOLUTION_LEVELS) {
    container?.classList.remove(`evo-${lv}`);
    column?.classList.remove(`evo-${lv}`);
  }

  container?.classList.add(`evo-${level}`);
  column?.classList.add(`evo-${level}`);

  if (personLabel) {
    const flag = prefix === 'co' ? '🇨🇴' : '🇪🇸';
    const person = prefix === 'co' ? 'Elliot' : 'Papá';
    const roleName = EVOLUTION_META[prefix][level].name;
    const expectedText = `${flag} ${person} · ${roleName}`;
    if (personLabel.textContent !== expectedText) {
      personLabel.textContent = expectedText;
    }
  }

  if (column) {
    syncEvolutionControlsState(column, prefix, level);
  }

  if (typeof document !== 'undefined' && document.body) {
    const anyTitan =
      getCurrentEvolution(clocks.co.column) === 3 || getCurrentEvolution(clocks.es.column) === 3;
    document.body.classList.toggle('titan-active', anyTitan);
  }
}

/**
 * Cicla al siguiente nivel de evolución (1 -> 2 -> 3 -> 1).
 */
export function cycleEvolution(
  clocks: Record<ClockPrefix, ClockDOMElements>,
  prefix: ClockPrefix,
): EvolutionLevel {
  const { container, column } = clocks[prefix];
  const current = getCurrentEvolution(container ?? column);
  const next: EvolutionLevel = current === 3 ? 1 : ((current + 1) as EvolutionLevel);
  setEvolution(clocks, prefix, next);
  return next;
}

/**
 * Gestiona la transformación de evolución: actualiza el nivel, persiste en localStorage,
 * dispara el destello de poder `.evolution-surge` y reproduce el efecto sonoro correspondiente.
 */
export function handleEvolutionInteraction(
  clocks: Record<ClockPrefix, ClockDOMElements>,
  prefix: ClockPrefix,
  targetLevel?: EvolutionLevel,
): EvolutionLevel {
  const { container, column } = clocks[prefix];
  const nextLevel =
    targetLevel !== undefined
      ? (setEvolution(clocks, prefix, targetLevel), targetLevel)
      : cycleEvolution(clocks, prefix);

  saveStoredEvolution(prefix, nextLevel);

  const existingTimer = evolutionTimers.get(prefix);
  if (existingTimer !== undefined) {
    clearTimeout(existingTimer);
    evolutionTimers.delete(prefix);
  }

  if (container) {
    container.classList.remove('evolution-surge');
    void container.offsetWidth;
    container.classList.add('evolution-surge');
  }
  if (column) {
    column.classList.remove('is-evolving');
    void column.offsetWidth;
    column.classList.add('is-evolving');
  }

  playEvolutionSound(nextLevel, prefix);

  const timer = setTimeout(() => {
    container?.classList.remove('evolution-surge');
    column?.classList.remove('is-evolving');
    evolutionTimers.delete(prefix);
  }, 850);
  evolutionTimers.set(prefix, timer);

  return nextLevel;
}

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
 * según la emoción actual y si el personaje está dormido.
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
 * Renderiza la barra interactiva de emociones (6 botones de emoji + etiqueta de estado).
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
 * Cambia la emoción de un personaje y sincroniza tanto el contenedor como la columna.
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
 * Avanza a la siguiente emoción del ciclo para el personaje indicado.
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

const bubbleTimers = new Map<ClockPrefix, ReturnType<typeof setTimeout>>();
const powerTimers = new Map<ClockPrefix, ReturnType<typeof setTimeout>>();
const lastAwakePowerAt: Record<ClockPrefix, number> = { co: 0, es: 0 };
let comboFxTimer: ReturnType<typeof setTimeout> | null = null;

export function resetPowerComboState(): void {
  lastAwakePowerAt.co = 0;
  lastAwakePowerAt.es = 0;
}

/**
 * Muestra una burbuja de diálogo cómic encima del avatar indicado durante 3.2 s.
 */
export function showAvatarBubble(
  clocks: Record<ClockPrefix, ClockDOMElements>,
  prefix: ClockPrefix,
  text: string,
  variant: 'speakerman' | 'tvman' | 'dream' | 'combo' = prefix === 'co' ? 'speakerman' : 'tvman',
): void {
  const { column } = clocks[prefix];
  if (!column) return;

  const prev = bubbleTimers.get(prefix);
  if (prev !== undefined) clearTimeout(prev);

  let bubble = column.querySelector<HTMLElement>('.avatar-speech-bubble');
  if (!bubble) {
    bubble = document.createElement('div');
    bubble.className = 'avatar-speech-bubble';
    bubble.setAttribute('role', 'status');
    bubble.setAttribute('aria-live', 'polite');
    column.prepend(bubble);
  }

  bubble.className = `avatar-speech-bubble variant-${variant}`;
  bubble.textContent = text;
  void bubble.offsetWidth;
  bubble.classList.add('is-visible');

  const timer = setTimeout(() => {
    bubble?.classList.remove('is-visible');
    bubbleTimers.delete(prefix);
  }, 3200);
  bubbleTimers.set(prefix, timer);
}

/**
 * Reacción del avatar receptor cuando llega una transmisión por el Portal de La Alianza.
 * Respeta estrictamente el sueño si el personaje está `.asleep`.
 */
export function reactToPortalPayload(
  clocks: Record<ClockPrefix, ClockDOMElements>,
  recipient: ClockPrefix,
  kind: PortalPayloadKind,
): void {
  const { column, container } = clocks[recipient];
  if (!column) return;

  const item = PORTAL_PAYLOAD_BY_ID[kind];
  const isAsleep = column.classList.contains('asleep');

  if (isAsleep) {
    showAvatarBubble(clocks, recipient, item.dreamText, 'dream');
    if (container) {
      container.classList.remove('avatar-bounce', 'sleep-nuzzle');
      void container.offsetWidth;
      container.classList.add('sleep-nuzzle');
      setTimeout(() => container.classList.remove('sleep-nuzzle'), 1800);
    }
    playSleepSound();
    return;
  }

  const nextEmotion: Emotion = kind === 'titan-charge' || kind === 'plunger' ? 'sorpresa' : 'feliz';
  setEmotion(clocks, recipient, nextEmotion);
  showAvatarBubble(
    clocks,
    recipient,
    recipient === 'es' ? item.replyToEs : item.replyToCo,
    recipient === 'co' ? 'speakerman' : 'tvman',
  );

  if (container) {
    container.classList.remove('sleep-nuzzle', 'avatar-bounce');
    void container.offsetWidth;
    container.classList.add('avatar-bounce');
    setTimeout(() => container.classList.remove('avatar-bounce'), 650);
  }
  playEmotionSound(nextEmotion);
}

/**
 * Renderiza el botón de poder especial de cada héroe (Onda Sónica / Rayo TV) dentro de `.evolution-bar`.
 */
export function renderHeroPowerButton(
  evolutionSlot: HTMLElement | null,
  prefix: ClockPrefix,
  onActivate: () => void,
): void {
  if (!evolutionSlot) return;
  const bar = evolutionSlot.querySelector<HTMLElement>('.evolution-bar') ?? evolutionSlot;

  let powerBtn = bar.querySelector<HTMLButtonElement>(`#hero-power-${prefix}`);
  if (!powerBtn) {
    powerBtn = document.createElement('button');
    powerBtn.type = 'button';
    powerBtn.id = `hero-power-${prefix}`;
    powerBtn.className = `hero-power-btn hero-power-${prefix}`;
    powerBtn.textContent = prefix === 'co' ? '🔊 Onda Sónica' : '📺 Rayo TV';
    powerBtn.setAttribute(
      'aria-label',
      prefix === 'co'
        ? 'Activar Onda Sónica de Elliot Speakerman'
        : 'Activar Rayo Hipnótico de Papá TV Man',
    );
    powerBtn.addEventListener('click', (event) => {
      event.stopPropagation();
      onActivate();
    });
    bar.appendChild(powerBtn);
  }
}

export interface HeroPowerOutcome {
  triggeredCombo: boolean;
  wasAsleep: boolean;
}

/**
 * Dispara el poder especial de Elliot Speakerman o Papá TV Man.
 * Si ambos poderes despiertos se disparan en menos de 4.5 s, activa el ¡COMBO DE LA ALIANZA!
 */
export function triggerHeroPower(
  clocks: Record<ClockPrefix, ClockDOMElements>,
  prefix: ClockPrefix,
  onPower?: (outcome: HeroPowerOutcome) => void,
): HeroPowerOutcome {
  const { column, container } = clocks[prefix];
  const isAsleep = column?.classList.contains('asleep') ?? false;

  if (isAsleep) {
    showAvatarBubble(clocks, prefix, '🛡️ Escudo silencioso · recargando...', 'dream');
    if (container) {
      container.classList.remove('avatar-bounce', 'sleep-nuzzle');
      void container.offsetWidth;
      container.classList.add('sleep-nuzzle');
      setTimeout(() => container.classList.remove('sleep-nuzzle'), 1600);
    }
    playSleepSound();
    const outcome: HeroPowerOutcome = { triggeredCombo: false, wasAsleep: true };
    onPower?.(outcome);
    return outcome;
  }

  const evoLevel = getCurrentEvolution(container ?? column);
  const powerClass = prefix === 'co' ? 'power-sonic-active' : 'power-tv-active';

  const prevTimer = powerTimers.get(prefix);
  if (prevTimer !== undefined) clearTimeout(prevTimer);

  if (container) {
    container.classList.remove('power-sonic-active', 'power-tv-active', 'avatar-bounce');
    void container.offsetWidth;
    container.classList.add(powerClass);
  }

  const center = getElementCenter(container ?? column);
  if (prefix === 'co') {
    playSonicBlastSound(evoLevel);
    spawnComicBurst(center.x, center.y, {
      emojis: ['🔊', '💥', '⚡'],
      colors: ['#ef4444', '#fbbf24', '#ffffff'],
      count: 14,
    });
    const text =
      evoLevel === 3
        ? '🔊 ¡CAÑÓN SÓNICO TITÁN AL MÁXIMO!'
        : evoLevel === 2
          ? '🔊 ¡Onda Dark Speakerman!'
          : '🔊 ¡BOOM! ¡Onda Sónica activada!';
    showAvatarBubble(clocks, 'co', text, 'speakerman');
  } else {
    playTvHypnoBeamSound(evoLevel);
    spawnComicBurst(center.x, center.y, {
      emojis: ['📺', '⚡', '💜'],
      colors: ['#a855f7', '#d8b4fe', '#fbbf24'],
      count: 14,
    });
    const text =
      evoLevel === 3
        ? '📺 ¡ESPADA Y PANTALLA TITÁN!'
        : evoLevel === 2
          ? '📺 ¡Proyectores Large TV Man!'
          : '📺 ¡Rayo Hipnótico TV activado!';
    showAvatarBubble(clocks, 'es', text, 'tvman');
  }

  const timer = setTimeout(() => {
    container?.classList.remove(powerClass);
    powerTimers.delete(prefix);
  }, 950);
  powerTimers.set(prefix, timer);

  const nowMs = Date.now();
  lastAwakePowerAt[prefix] = nowMs;
  const other: ClockPrefix = prefix === 'co' ? 'es' : 'co';
  const otherAwake = !(clocks[other].column?.classList.contains('asleep') ?? false);
  const triggeredCombo = otherAwake && nowMs - lastAwakePowerAt[other] <= 4500 && lastAwakePowerAt[other] > 0;

  if (triggeredCombo) {
    lastAwakePowerAt.co = 0;
    lastAwakePowerAt.es = 0;
    triggerAllianceComboVisual(clocks);
  }

  const outcome: HeroPowerOutcome = { triggeredCombo, wasAsleep: false };
  onPower?.(outcome);
  return outcome;
}

function triggerAllianceComboVisual(clocks: Record<ClockPrefix, ClockDOMElements>): void {
  playComboBeamSound();
  triggerBaseShake();

  showAvatarBubble(clocks, 'co', '⚡ ¡COMBO DE LA ALIANZA! +5 ⚡', 'combo');
  showAvatarBubble(clocks, 'es', '⚡ ¡ATAQUE COMBINADO! +5 ⚡', 'combo');

  if (typeof document !== 'undefined' && document.body) {
    let beam = document.getElementById('combo-beam-fx');
    if (!beam) {
      beam = document.createElement('div');
      beam.id = 'combo-beam-fx';
      beam.className = 'combo-beam-fx';
      beam.setAttribute('aria-hidden', 'true');
      beam.innerHTML = `<div class="combo-beam-label">⚡ ¡COMBO DE LA ALIANZA! ⚡</div>`;
      document.body.appendChild(beam);
    }

    if (comboFxTimer !== null) clearTimeout(comboFxTimer);
    beam.classList.remove('is-firing');
    void beam.offsetWidth;
    beam.classList.add('is-firing');

    comboFxTimer = setTimeout(() => {
      beam?.classList.remove('is-firing');
      comboFxTimer = null;
    }, 1500);
  }

  const coCenter = getElementCenter(clocks.co.container);
  const esCenter = getElementCenter(clocks.es.container);
  const midX = (coCenter.x + esCenter.x) / 2;
  const midY = (coCenter.y + esCenter.y) / 2;
  spawnComicBurst(midX, midY, {
    emojis: ['⚡', '🔊', '📺', '💥'],
    colors: ['#ef4444', '#a855f7', '#fde047'],
    count: 20,
    spread: 140,
  });
  spawnFloatingReward(midX, midY - 30, '¡COMBO! +5 ⚡');
}
