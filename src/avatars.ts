import {
  playComboBeamSound,
  playEvolutionSound,
  playSleepSound,
  playSonicBlastSound,
  playTvHypnoBeamSound,
  playVictoryFanfare,
} from './audio';
import { vibrateBlast, vibrateTap, vibrateVictory } from './haptics';
import {
  getElementCenter,
  spawnComicBurst,
  spawnComicPop,
  spawnConfettiShower,
  spawnFloatingReward,
  spawnLaserBeam,
  spawnShockwave,
  triggerBaseShake,
} from './particles';
import { PORTAL_PAYLOAD_BY_ID } from './space-scene';
import type {
  ClockDOMElements,
  ClockPrefix,
  EvolutionLevel,
  PortalPayloadKind,
  TvScreenMode,
} from './types';

export interface EvolutionMeta {
  name: string;
  shortLabel: string;
}

export interface TvScreenMeta {
  kaomoji: string;
  label: string;
  bubble: string;
  color: string;
}

export const EVOLUTION_STORAGE_KEY = 'elliot-watch-evolutions';

export const EVOLUTION_LEVELS: readonly EvolutionLevel[] = [1, 2, 3];

export const EVOLUTION_META: Record<ClockPrefix, Record<EvolutionLevel, EvolutionMeta>> = {
  co: {
    1: { name: 'Speakerman', shortLabel: 'Base' },
    2: { name: 'Dark Speakerman', shortLabel: 'Dark' },
    3: { name: 'Titan Speakerman', shortLabel: 'Titán' },
  },
  es: {
    1: { name: 'TV Man', shortLabel: 'Base' },
    2: { name: 'Large TV Man', shortLabel: 'Large' },
    3: { name: 'Titan TV Man', shortLabel: 'Titán' },
  },
};

export const TV_SCREEN_CYCLE: readonly TvScreenMode[] = ['normal', 'red', 'purple', 'orange'];

export const TV_SCREEN_META: Record<TvScreenMode, TvScreenMeta> = {
  normal: {
    kaomoji: ':3',
    label: 'Modo Alianza',
    bubble: '📺 :3 ¡Señal TV lista!',
    color: '#c084fc',
  },
  red: {
    kaomoji: '>:)',
    label: 'Pantalla Roja',
    bubble: '🔴 >:) ¡PANTALLA ROJA TITÁN!',
    color: '#ef4444',
  },
  purple: {
    kaomoji: 'O_O',
    label: 'Pantalla Púrpura',
    bubble: '💜 O_O ¡HIPNOSIS PÚRPURA!',
    color: '#a855f7',
  },
  orange: {
    kaomoji: '>▽<',
    label: 'Rayo Naranja',
    bubble: '🔥 >▽< ¡NÚCLEO NARANJA!',
    color: '#f97316',
  },
  happy: {
    kaomoji: '^ω^',
    label: 'Modo Feliz',
    bubble: '📺 ^ω^ ¡Señal recibida!',
    color: '#4ade80',
  },
};

const SPEAKERMAN_TAP_LINES: readonly string[] = [
  '🔊 ¡BOOM! ¡Bajo Speakerman al máximo!',
  '🔊 ¡Nadie para el ritmo de La Alianza!',
  '🔊 ¡Onda sónica lista contra los Skibidi!',
  '🔊 ¡Sube el volumen, campeón!',
];

const AVATAR_SOURCES: ReadonlyArray<{ prefix: ClockPrefix; path: string }> = [
  { prefix: 'co', path: 'assets/elliot.svg' },
  { prefix: 'es', path: 'assets/papa.svg' },
];

const reactionTimers = new Map<ClockPrefix, ReturnType<typeof setTimeout>>();
const evolutionTimers = new Map<ClockPrefix, ReturnType<typeof setTimeout>>();
const bubbleTimers = new Map<ClockPrefix, ReturnType<typeof setTimeout>>();
const powerTimers = new Map<ClockPrefix, ReturnType<typeof setTimeout>>();
const lastAwakePowerAt: Record<ClockPrefix, number> = { co: 0, es: 0 };
const rapidTapTimestamps: Record<ClockPrefix, number[]> = { co: [], es: [] };
let comboFxTimer: ReturnType<typeof setTimeout> | null = null;
let partyDanceTimer: ReturnType<typeof setTimeout> | null = null;
let speakermanLineIndex = 0;
const PARTY_TAP_THRESHOLD = 5;
const PARTY_TAP_WINDOW_MS = 2600;
const PARTY_DANCE_DURATION_MS = 4200;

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
 * Obtiene el modo CRT actual de Papá TV Man.
 */
export function getTvScreenMode(element: HTMLElement | null): TvScreenMode {
  if (!element) return 'normal';
  for (const mode of ['red', 'purple', 'orange', 'happy', 'normal'] as const) {
    if (element.classList.contains(`crt-${mode}`)) {
      return mode;
    }
  }
  return 'normal';
}

/**
 * Aplica un modo CRT auténtico de TV Man (normal `:3`, red `>:)`, purple `O_O`, orange `>▽<`, happy `^ω^`).
 */
export function setTvScreenMode(
  clocks: Record<ClockPrefix, ClockDOMElements>,
  mode: TvScreenMode,
): void {
  const { container, column } = clocks.es;
  if (!container && !column) return;

  for (const m of ['normal', 'red', 'purple', 'orange', 'happy'] as const) {
    container?.classList.remove(`crt-${m}`);
    column?.classList.remove(`crt-${m}`);
  }
  container?.classList.add(`crt-${mode}`);
  column?.classList.add(`crt-${mode}`);
}

/**
 * Cicla entre los modos de pantalla CRT de TV Man (`normal` -> `red` -> `purple` -> `orange` -> `normal`).
 */
export function cycleTvScreenMode(
  clocks: Record<ClockPrefix, ClockDOMElements>,
): TvScreenMode {
  const current = getTvScreenMode(clocks.es.container ?? clocks.es.column);
  const idx = TV_SCREEN_CYCLE.indexOf(current);
  const next = TV_SCREEN_CYCLE[(idx + 1) % TV_SCREEN_CYCLE.length] ?? 'normal';
  setTvScreenMode(clocks, next);
  return next;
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
    cycleBtn.textContent = level === 3 ? '↺ Base' : '⚡ Subir';
    cycleBtn.setAttribute(
      'aria-label',
      level === 3 ? `Volver a ${nextName}` : `Evolucionar a ${nextName}`,
    );
    cycleBtn.classList.toggle('is-titan', level === 3);
  }
}

/**
 * Renderiza el control táctil de evolución (botón subir + 3 etapas).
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
  cycleBtn.textContent = currentLevel === 3 ? '↺ Base' : '⚡ Subir';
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
 * Gestiona la transformación de evolución con sonido, vibración y onda expansiva.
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
  vibrateBlast();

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

  const center = getElementCenter(container ?? column);
  spawnShockwave(center.x, center.y, prefix === 'co' ? '#ef4444' : '#a855f7', 165, 7);
  spawnComicPop(
    center.x,
    center.y - 26,
    nextLevel === 3 ? '¡MODO TITÁN!' : nextLevel === 2 ? '¡EVOLUCIÓN!' : '¡MODO BASE!',
    nextLevel === 3 ? '#fbbf24' : prefix === 'co' ? '#ef4444' : '#a855f7',
  );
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

export function triggerPartyDanceMode(
  clocks: Record<ClockPrefix, ClockDOMElements>,
  onPartyMode?: () => void,
): void {
  if (typeof document === 'undefined' || !document.body) return;

  if (partyDanceTimer !== null) {
    clearTimeout(partyDanceTimer);
    partyDanceTimer = null;
  }

  document.body.classList.add('party-dance-active');
  playVictoryFanfare();
  vibrateVictory();
  spawnConfettiShower(42);

  const coAwake = !(clocks.co.column?.classList.contains('asleep') ?? false);
  const esAwake = !(clocks.es.column?.classList.contains('asleep') ?? false);

  if (coAwake) {
    clocks.co.container?.classList.add('avatar-party-dance');
    showAvatarBubble(clocks, 'co', '🎉 ¡MODO FIESTA SPEAKERMAN! +3 ⚡', 'combo');
  }
  if (esAwake) {
    setTvScreenMode(clocks, 'happy');
    clocks.es.container?.classList.add('avatar-party-dance');
    showAvatarBubble(clocks, 'es', '🕺 ¡DISCO TV MAN ACTIVADO! ^ω^', 'combo');
  }

  const coCenter = getElementCenter(clocks.co.container ?? clocks.co.column);
  const esCenter = getElementCenter(clocks.es.container ?? clocks.es.column);
  const midX = (coCenter.x + esCenter.x) / 2;
  const midY = Math.min(coCenter.y, esCenter.y);
  spawnComicPop(midX, midY - 12, '🎉 ¡FIESTA TITÁN!', '#fbbf24');
  spawnComicBurst(midX, midY, {
    emojis: ['🎵', '🎶', '🪩', '🔊', '✨'],
    colors: ['#ef4444', '#a855f7', '#fbbf24', '#38bdf8', '#4ade80'],
    count: 18,
    spread: 150,
  });

  onPartyMode?.();

  partyDanceTimer = setTimeout(() => {
    document.body.classList.remove('party-dance-active');
    clocks.co.container?.classList.remove('avatar-party-dance');
    clocks.es.container?.classList.remove('avatar-party-dance');
    partyDanceTimer = null;
  }, PARTY_DANCE_DURATION_MS);
}

function trackRapidPartyTap(
  clocks: Record<ClockPrefix, ClockDOMElements>,
  prefix: ClockPrefix,
  onPartyMode?: () => void,
): boolean {
  const now = Date.now();
  const recent = rapidTapTimestamps[prefix].filter((ts) => now - ts <= PARTY_TAP_WINDOW_MS);
  recent.push(now);
  rapidTapTimestamps[prefix] = recent;

  if (recent.length >= PARTY_TAP_THRESHOLD) {
    rapidTapTimestamps[prefix] = [];
    triggerPartyDanceMode(clocks, onPartyMode);
    return true;
  }
  return false;
}

/**
 * Interacción directa al tocar un avatar (SIN selector de estados de ánimo):
 * - Si está `.asleep`: respeta el sueño (`.sleep-nuzzle`, burbuja silenciosa y sonido suave).
 * - Si es Elliot Speakerman despierto: dispara un Pulso Sónico táctil con onda expansiva y frase épica.
 * - Si es Papá TV Man despierto: cicla su pantalla CRT auténtica (`:3`, Pantalla Roja, Púrpura, Naranja).
 * - Secreto: 5 toques rápidos activan el ¡Modo Fiesta Titán!
 */
export function handleAvatarInteraction(
  clocks: Record<ClockPrefix, ClockDOMElements>,
  prefix: ClockPrefix,
  onPartyMode?: () => void,
): TvScreenMode | 'sonic-pulse' | 'asleep' {
  const { column, container } = clocks[prefix];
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
    showAvatarBubble(clocks, prefix, '💤 Shhh... recargando energía', 'dream');
    playSleepSound();

    const timer = setTimeout(() => {
      container?.classList.remove('sleep-nuzzle');
      reactionTimers.delete(prefix);
    }, 1800);
    reactionTimers.set(prefix, timer);
    return 'asleep';
  }

  vibrateTap();

  if (container) {
    container.classList.remove('sleep-nuzzle', 'avatar-bounce');
    void container.offsetWidth;
    container.classList.add('avatar-bounce');
  }

  const center = getElementCenter(container ?? column);
  const evoLevel = getCurrentEvolution(container ?? column);

  if (prefix === 'co') {
    const line = SPEAKERMAN_TAP_LINES[speakermanLineIndex % SPEAKERMAN_TAP_LINES.length]!;
    speakermanLineIndex += 1;
    playSonicBlastSound(evoLevel);
    spawnShockwave(center.x, center.y, '#ef4444', 135, 6);
    spawnComicBurst(center.x, center.y, {
      emojis: ['🔊', '💥', '⚡'],
      colors: ['#ef4444', '#fbbf24', '#f8fafc'],
      count: 10,
    });
    showAvatarBubble(clocks, 'co', line, 'speakerman');
    trackRapidPartyTap(clocks, 'co', onPartyMode);

    const timer = setTimeout(() => {
      container?.classList.remove('avatar-bounce');
      reactionTimers.delete(prefix);
    }, 620);
    reactionTimers.set(prefix, timer);
    return 'sonic-pulse';
  }

  const nextMode = cycleTvScreenMode(clocks);
  const meta = TV_SCREEN_META[nextMode];
  playTvHypnoBeamSound(evoLevel);
  spawnShockwave(center.x, center.y, meta.color, 135, 6);
  spawnComicBurst(center.x, center.y, {
    emojis: ['📺', '⚡', '✨'],
    colors: [meta.color, '#f8fafc', '#fbbf24'],
    count: 10,
  });
  showAvatarBubble(clocks, 'es', meta.bubble, 'tvman');
  trackRapidPartyTap(clocks, 'es', onPartyMode);

  const timer = setTimeout(() => {
    container?.classList.remove('avatar-bounce');
    reactionTimers.delete(prefix);
  }, 620);
  reactionTimers.set(prefix, timer);
  return nextMode;
}

export function resetPowerComboState(): void {
  lastAwakePowerAt.co = 0;
  lastAwakePowerAt.es = 0;
  rapidTapTimestamps.co = [];
  rapidTapTimestamps.es = [];
}

/**
 * Muestra una burbuja de diálogo cómic encima del avatar indicado durante 3 s.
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
  }, 3000);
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

  vibrateTap();

  if (recipient === 'es') {
    setTvScreenMode(clocks, 'happy');
    playTvHypnoBeamSound(1);
  } else {
    playSonicBlastSound(1);
  }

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
}

/**
 * Renderiza el botón de poder especial de cada héroe (Onda Sónica / Pantalla Roja TV) dentro de `.evolution-bar`.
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
        : 'Activar Pantalla Roja y Rayo de Papá TV Man',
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
 * Si ambos poderes despiertos se disparan en menos de 5 s, activa el ¡COMBO TITÁN DE LA ALIANZA!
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

  vibrateBlast();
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
    spawnShockwave(center.x, center.y, '#ef4444', 200, 8);
    spawnComicPop(center.x, center.y - 24, evoLevel === 3 ? '¡CAÑÓN TITÁN!' : '¡ONDA SÓNICA!', '#ef4444');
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
    setTvScreenMode(clocks, evoLevel === 3 ? 'red' : evoLevel === 2 ? 'orange' : 'purple');
    playTvHypnoBeamSound(evoLevel);
    const beamColor = evoLevel === 3 ? '#ef4444' : evoLevel === 2 ? '#f97316' : '#a855f7';
    spawnShockwave(center.x, center.y, beamColor, 200, 8);
    spawnComicPop(center.x, center.y - 24, evoLevel === 3 ? '¡PANTALLA ROJA!' : '¡RAYO TV!', beamColor);
    spawnComicBurst(center.x, center.y, {
      emojis: ['📺', '⚡', '💜'],
      colors: [beamColor, '#d8b4fe', '#fbbf24'],
      count: 14,
    });
    const text =
      evoLevel === 3
        ? '🔴 ¡PANTALLA ROJA + ESPADA TITÁN!'
        : evoLevel === 2
          ? '🔥 ¡PROYECTOR LARGE TV MAN!'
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
  const triggeredCombo =
    otherAwake && nowMs - lastAwakePowerAt[other] <= 5000 && lastAwakePowerAt[other] > 0;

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
  vibrateVictory();

  const coCenter = getElementCenter(clocks.co.container ?? clocks.co.column);
  const esCenter = getElementCenter(clocks.es.container ?? clocks.es.column);
  const midX = (coCenter.x + esCenter.x) / 2;
  const midY = (coCenter.y + esCenter.y) / 2;

  spawnLaserBeam(coCenter.x, coCenter.y, midX, midY, '#ef4444', 14);
  spawnLaserBeam(esCenter.x, esCenter.y, midX, midY, '#a855f7', 14);
  spawnShockwave(midX, midY, '#fbbf24', 280, 10);
  spawnComicPop(midX, midY - 30, '⚡ ¡COMBO TITÁN!', '#fbbf24');
  spawnConfettiShower(26);

  showAvatarBubble(clocks, 'co', '⚡ ¡COMBO TITÁN DE LA ALIANZA! +5 ⚡', 'combo');
  showAvatarBubble(clocks, 'es', '⚡ ¡NÚCLEO COMBINADO! +5 ⚡', 'combo');

  if (typeof document !== 'undefined' && document.body) {
    let beam = document.getElementById('combo-beam-fx');
    if (!beam) {
      beam = document.createElement('div');
      beam.id = 'combo-beam-fx';
      beam.className = 'combo-beam-fx';
      beam.setAttribute('aria-hidden', 'true');
      beam.innerHTML = `<div class="combo-beam-label">⚡ ¡COMBO TITÁN DE LA ALIANZA! ⚡</div>`;
      document.body.appendChild(beam);
    }

    beam.classList.remove('active');
    void beam.offsetWidth;
    beam.classList.add('active');

    if (comboFxTimer !== null) clearTimeout(comboFxTimer);
    comboFxTimer = setTimeout(() => {
      beam?.classList.remove('active');
      comboFxTimer = null;
    }, 1500);
  }

  spawnComicBurst(midX, midY, {
    emojis: ['⚡', '🔊', '📺', '💥'],
    colors: ['#ef4444', '#a855f7', '#fbbf24', '#38bdf8'],
    count: 18,
    spread: 155,
  });
  spawnFloatingReward(midX, midY - 36, '+5 ⚡ COMBO TITÁN!');
}
