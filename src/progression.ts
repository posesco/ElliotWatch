import type {
  AchievementId,
  AchievementMeta,
  AllianceAllyId,
  AllianceAllyMeta,
  AllianceProgress,
  AllianceRank,
  AllianceStatKey,
  BackdropId,
} from './types';

export const ALLIANCE_PROGRESS_KEY = 'elliot-alliance-progress-v1';

const VALID_BACKDROPS: ReadonlySet<BackdropId> = new Set(['battleground', 'hq', 'outpost']);

const DEFAULT_RANK: AllianceRank = {
  id: 'rookie',
  icon: '🎧',
  title: 'Agente Novato',
  minEnergy: 0,
  nextThreshold: 15,
};

const ALLIANCE_RANKS: ReadonlyArray<AllianceRank> = [
  DEFAULT_RANK,
  { id: 'speakerman-elite', icon: '🔊', title: 'Speakerman Élite', minEnergy: 15, nextThreshold: 40 },
  { id: 'tvman-master', icon: '📺', title: 'Maestro TV Man', minEnergy: 40, nextThreshold: 80 },
  { id: 'titan-commander', icon: '👑', title: 'Comandante Titán', minEnergy: 80, nextThreshold: null },
];

export const ACHIEVEMENTS: ReadonlyArray<AchievementMeta> = [
  {
    id: 'first-portal',
    icon: '📡',
    title: 'Primer Portal',
    description: 'Envía una transmisión por el portal entre Colombia y España.',
  },
  {
    id: 'skibidi-hunter',
    icon: '🚽',
    title: 'Cazador Skibidi',
    description: 'Derrota 5 invasores Skibidi o Astro en la Base de La Alianza.',
  },
  {
    id: 'boss-buster',
    icon: '👑',
    title: 'Destructor de Jefes',
    description: 'Derrota al jefe G-Toilet 4.0 en una Invasión Skibidi.',
  },
  {
    id: 'titan-combo',
    icon: '⚡',
    title: 'Combo Titán',
    description: 'Activa Onda Sónica y Rayo TV seguidos para lanzar el ataque combinado.',
  },
  {
    id: 'clock-master',
    icon: '🎯',
    title: 'Maestro del Tiempo',
    description: 'Resuelve 3 retos en Misión Reloj de La Alianza.',
  },
  {
    id: 'dj-speakerman',
    icon: '🎧',
    title: 'DJ Speakerman',
    description: 'Toca 5 pads en el Estudio DJ de Speakerman.',
  },
  {
    id: 'base-explorer',
    icon: '🏙️',
    title: 'Explorador de Bases',
    description: 'Visita los 3 escenarios de La Alianza (Ciudad, Cuartel y Avanzada).',
  },
];

export const ACHIEVEMENT_BY_ID: Readonly<Record<AchievementId, AchievementMeta>> = {
  'first-portal': ACHIEVEMENTS[0]!,
  'skibidi-hunter': ACHIEVEMENTS[1]!,
  'boss-buster': ACHIEVEMENTS[2]!,
  'titan-combo': ACHIEVEMENTS[3]!,
  'clock-master': ACHIEVEMENTS[4]!,
  'dj-speakerman': ACHIEVEMENTS[5]!,
  'base-explorer': ACHIEVEMENTS[6]!,
};

export const ALLIANCE_ALLIES: ReadonlyArray<AllianceAllyMeta> = [
  {
    id: 'plungerman',
    icon: '🪠',
    name: 'Plungerman',
    faction: 'Cameramen',
    quote: '¡Nunca retrocedas! ¡Por La Alianza!',
    minEnergy: 0,
    color: '#38bdf8',
  },
  {
    id: 'dj-speakerman',
    icon: '🎧',
    name: 'DJ Speakerman',
    faction: 'Speakermen',
    quote: '¡Sube el bajo que llegan los refuerzos!',
    minEnergy: 10,
    color: '#ef4444',
  },
  {
    id: 'speakerwoman',
    icon: '🔊',
    name: 'Speakerwoman',
    faction: 'Speakermen',
    quote: '¡Cuchillas sónicas listas para el salto!',
    minEnergy: 20,
    color: '#f97316',
  },
  {
    id: 'tv-woman',
    icon: '📺',
    name: 'TV Woman',
    faction: 'TV Men',
    quote: '¡Teletransporte activado! :)',
    minEnergy: 35,
    color: '#a855f7',
  },
  {
    id: 'titan-cameraman',
    icon: '📷',
    name: 'Titan Cameraman',
    faction: 'Titán',
    quote: '¡Núcleo azul cargado! ¡Martillo orbital listo!',
    minEnergy: 55,
    color: '#0ea5e9',
  },
  {
    id: 'astro-trophy',
    icon: '🛸',
    name: 'Garra Astro Detainer',
    faction: 'Trofeo Épico',
    quote: '¡Tecnología Astro capturada para Elliot!',
    minEnergy: 80,
    color: '#fbbf24',
  },
];

export const ALLIANCE_ALLY_BY_ID: Readonly<Record<AllianceAllyId, AllianceAllyMeta>> = {
  plungerman: ALLIANCE_ALLIES[0]!,
  'dj-speakerman': ALLIANCE_ALLIES[1]!,
  speakerwoman: ALLIANCE_ALLIES[2]!,
  'tv-woman': ALLIANCE_ALLIES[3]!,
  'titan-cameraman': ALLIANCE_ALLIES[4]!,
  'astro-trophy': ALLIANCE_ALLIES[5]!,
};

type ProgressListener = (progress: AllianceProgress) => void;
type AchievementListener = (achievement: AchievementMeta) => void;

const progressListeners = new Set<ProgressListener>();
const achievementListeners = new Set<AchievementListener>();
let memoryFallback: AllianceProgress | null = null;

function createDefaultProgress(): AllianceProgress {
  return {
    energy: 0,
    selectedBackdrop: 'battleground',
    achievements: [],
    stats: {
      portalsSent: 0,
      skibidisFlushed: 0,
      bossesDefeated: 0,
      bestWaveScore: 0,
      clockSolved: 0,
      clockStreak: 0,
      bestStreak: 0,
      combosTriggered: 0,
      powersUsed: 0,
      beatsPlayed: 0,
      basesVisited: ['battleground'],
    },
  };
}

function cloneProgress(progress: AllianceProgress): AllianceProgress {
  return {
    energy: progress.energy,
    selectedBackdrop: progress.selectedBackdrop,
    achievements: [...progress.achievements],
    stats: {
      ...progress.stats,
      basesVisited: [...progress.stats.basesVisited],
    },
  };
}

function toNonNegativeInt(value: unknown, fallback = 0): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.max(0, Math.floor(value));
}

function sanitizeBackdrops(value: unknown, active: BackdropId): BackdropId[] {
  const set = new Set<BackdropId>([active]);
  if (Array.isArray(value)) {
    for (const item of value) {
      if (typeof item === 'string' && VALID_BACKDROPS.has(item as BackdropId)) {
        set.add(item as BackdropId);
      }
    }
  }
  return Array.from(set);
}

function sanitizeAchievements(value: unknown): AchievementId[] {
  if (!Array.isArray(value)) return [];
  const valid = new Set<AchievementId>();
  for (const item of value) {
    if (typeof item === 'string' && item in ACHIEVEMENT_BY_ID) {
      valid.add(item as AchievementId);
    }
  }
  return Array.from(valid);
}

function normalizeProgress(raw: unknown): AllianceProgress {
  const defaults = createDefaultProgress();
  if (!raw || typeof raw !== 'object') return defaults;

  const data = raw as Partial<AllianceProgress> & {
    stats?: Partial<AllianceProgress['stats']>;
  };

  const selectedBackdrop: BackdropId =
    typeof data.selectedBackdrop === 'string' && VALID_BACKDROPS.has(data.selectedBackdrop as BackdropId)
      ? (data.selectedBackdrop as BackdropId)
      : 'battleground';

  const clockStreak = toNonNegativeInt(data.stats?.clockStreak, 0);
  const bestStreak = Math.max(clockStreak, toNonNegativeInt(data.stats?.bestStreak, clockStreak));

  return {
    energy: toNonNegativeInt(data.energy, 0),
    selectedBackdrop,
    achievements: sanitizeAchievements(data.achievements),
    stats: {
      portalsSent: toNonNegativeInt(data.stats?.portalsSent, 0),
      skibidisFlushed: toNonNegativeInt(data.stats?.skibidisFlushed, 0),
      bossesDefeated: toNonNegativeInt(data.stats?.bossesDefeated, 0),
      bestWaveScore: toNonNegativeInt(data.stats?.bestWaveScore, 0),
      clockSolved: toNonNegativeInt(data.stats?.clockSolved, 0),
      clockStreak,
      bestStreak,
      combosTriggered: toNonNegativeInt(data.stats?.combosTriggered, 0),
      powersUsed: toNonNegativeInt(data.stats?.powersUsed, 0),
      beatsPlayed: toNonNegativeInt(data.stats?.beatsPlayed, 0),
      basesVisited: sanitizeBackdrops(data.stats?.basesVisited, selectedBackdrop),
    },
  };
}

function evaluateAchievements(progress: AllianceProgress): AchievementMeta[] {
  const newlyUnlocked: AchievementMeta[] = [];
  const has = (id: AchievementId): boolean => progress.achievements.includes(id);

  const check = (id: AchievementId, condition: boolean): void => {
    if (condition && !has(id)) {
      progress.achievements.push(id);
      newlyUnlocked.push(ACHIEVEMENT_BY_ID[id]);
    }
  };

  check('first-portal', progress.stats.portalsSent >= 1);
  check('skibidi-hunter', progress.stats.skibidisFlushed >= 5);
  check('boss-buster', progress.stats.bossesDefeated >= 1);
  check('titan-combo', progress.stats.combosTriggered >= 1);
  check('clock-master', progress.stats.clockSolved >= 3);
  check('dj-speakerman', progress.stats.beatsPlayed >= 5);
  check('base-explorer', progress.stats.basesVisited.length >= 3);

  return newlyUnlocked;
}

function notifyProgress(progress: AllianceProgress, newlyUnlocked: AchievementMeta[]): void {
  const snapshot = cloneProgress(progress);
  for (const listener of progressListeners) {
    listener(snapshot);
  }
  for (const badge of newlyUnlocked) {
    for (const listener of achievementListeners) {
      listener(badge);
    }
  }
}

/**
 * Calcula el rango actual de La Alianza según la Energía ⚡ acumulada.
 */
export function getAllianceRank(energy: number): AllianceRank {
  const safe = Math.max(0, Math.floor(energy));
  let current: AllianceRank = DEFAULT_RANK;
  for (const rank of ALLIANCE_RANKS) {
    if (safe >= rank.minEnergy) {
      current = rank;
    }
  }
  return current;
}

/**
 * Devuelve los aliados del escuadrón desbloqueados con la energía actual.
 */
export function getUnlockedAllies(energy: number): AllianceAllyMeta[] {
  const safe = Math.max(0, Math.floor(energy));
  return ALLIANCE_ALLIES.filter((ally) => safe >= ally.minEnergy);
}

/**
 * Carga el progreso de La Alianza desde `localStorage` con respaldo en memoria.
 */
export function loadProgress(): AllianceProgress {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const raw = window.localStorage.getItem(ALLIANCE_PROGRESS_KEY);
      if (raw) {
        const parsed = normalizeProgress(JSON.parse(raw));
        memoryFallback = parsed;
        return cloneProgress(parsed);
      }
    }
  } catch {
    // Entorno restringido o JSON corrupto
  }

  if (!memoryFallback) {
    memoryFallback = createDefaultProgress();
  }
  return cloneProgress(memoryFallback);
}

/**
 * Persiste el progreso, evalúa nuevas medallas y notifica a los suscriptores.
 */
export function saveProgress(progress: AllianceProgress): {
  progress: AllianceProgress;
  newlyUnlocked: AchievementMeta[];
} {
  const normalized = normalizeProgress(progress);
  const newlyUnlocked = evaluateAchievements(normalized);
  memoryFallback = normalized;

  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(ALLIANCE_PROGRESS_KEY, JSON.stringify(normalized));
    }
  } catch {
    // Ignorar errores de cuota o modo privado
  }

  notifyProgress(normalized, newlyUnlocked);
  return { progress: cloneProgress(normalized), newlyUnlocked };
}

/**
 * Reinicia el progreso al estado inicial (útil en tests).
 */
export function resetProgress(): AllianceProgress {
  const fresh = createDefaultProgress();
  memoryFallback = fresh;
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.removeItem(ALLIANCE_PROGRESS_KEY);
    }
  } catch {
    // Ignorar
  }
  notifyProgress(fresh, []);
  return cloneProgress(fresh);
}

/**
 * Suma Energía de La Alianza ⚡ e incrementa opcionalmente una estadística.
 */
export function addEnergy(
  amount: number,
  statKey?: AllianceStatKey,
): { progress: AllianceProgress; newlyUnlocked: AchievementMeta[] } {
  const delta = Math.max(0, Math.floor(amount));
  const current = loadProgress();
  current.energy += delta;
  if (statKey) {
    current.stats[statKey] += 1;
  }
  return saveProgress(current);
}

/**
 * Guarda el récord de invasores derrotados en una oleada.
 */
export function recordBestWaveScore(score: number): AllianceProgress {
  const safe = Math.max(0, Math.floor(score));
  const current = loadProgress();
  if (safe > current.stats.bestWaveScore) {
    current.stats.bestWaveScore = safe;
  }
  return saveProgress(current).progress;
}

/**
 * Cambia el escenario activo de la Base de La Alianza y registra la visita para la medalla.
 */
export function setSelectedBackdrop(backdrop: BackdropId): {
  progress: AllianceProgress;
  newlyUnlocked: AchievementMeta[];
} {
  const current = loadProgress();
  current.selectedBackdrop = backdrop;
  if (!current.stats.basesVisited.includes(backdrop)) {
    current.stats.basesVisited.push(backdrop);
  }
  return saveProgress(current);
}

/**
 * Actualiza la racha del mini-juego del reloj.
 */
export function updateClockStreak(correct: boolean): AllianceProgress {
  const current = loadProgress();
  if (correct) {
    current.stats.clockStreak += 1;
    if (current.stats.clockStreak > current.stats.bestStreak) {
      current.stats.bestStreak = current.stats.clockStreak;
    }
  } else {
    current.stats.clockStreak = 0;
  }
  return saveProgress(current).progress;
}

export function subscribeProgress(listener: ProgressListener): () => void {
  progressListeners.add(listener);
  return () => {
    progressListeners.delete(listener);
  };
}

export function subscribeAchievements(listener: AchievementListener): () => void {
  achievementListeners.add(listener);
  return () => {
    achievementListeners.delete(listener);
  };
}
