import {
  playAlertSirenSound,
  playAstroWarpSound,
  playBossDefeatSound,
  playBossHitSound,
  playBossSirenSound,
  playCameoSound,
  playSkibidiFlushSound,
  playSonicBlastSound,
  playTitanOrbitalSound,
  playTvHypnoBeamSound,
  playVictoryFanfare,
} from './audio';
import { vibrateBlast, vibrateBossHit, vibrateTap, vibrateVictory } from './haptics';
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
import { getUnlockedAllies, loadProgress } from './progression';

export type SkibidiKind = 'normal' | 'jet' | 'astro' | 'golden' | 'boss';
export type PowerupKind = 'overdrive' | 'time' | 'ally-storm';
export type TitanUltimateKind = 'sonic' | 'redscreen' | 'orbital';
export type CameoKind = 'plungerman' | 'gman' | 'drone' | 'heli';

export interface SkibidiFlushPayload {
  kind: SkibidiKind;
  energy: number;
  combo: number;
  inWave: boolean;
  waveScore: number;
}

export interface BossDefeatPayload {
  energy: number;
}

export interface CameoRewardPayload {
  kind: CameoKind;
  energy: number;
}

export interface WaveCompletePayload {
  score: number;
  bonusEnergy: number;
  bossesDefeated: number;
}

export interface SkibidiBattleOptions {
  onFlush?: (info: SkibidiFlushPayload) => void;
  onBossDefeat?: (info: BossDefeatPayload) => void;
  onWaveComplete?: (info: WaveCompletePayload) => void;
}

export type SkibidiBattleCallbacks = SkibidiBattleOptions;

export interface SkibidiBattleController {
  startWave: () => void;
  stopWave: () => void;
  isWaveActive: () => boolean;
  blastByHeroPower: (
    origin: { x: number; y: number },
    prefix: 'co' | 'es',
    evoLevel: 1 | 2 | 3,
    isCombo?: boolean,
  ) => number;
  spawnPowerupCrate: (forcedKind?: PowerupKind) => HTMLButtonElement | null;
  cleanup: () => void;
}

export interface SpawnSkibidiOptions {
  inWave?: boolean;
  onFlush?: (payload: { kind: SkibidiKind; energy: number }) => void;
  onBossHit?: (payload: { hp: number; maxHp: number; damage: number; fromUltimate: boolean }) => void;
  onBossDefeat?: (payload: { energy: number; fromUltimate: boolean }) => void;
}

interface ActiveTargetHandle {
  el: HTMLButtonElement;
  kind: SkibidiKind;
  inWave: boolean;
  flushByUltimate: () => void;
  damageBoss: (amount: number, fromUltimate?: boolean) => void;
  destroy: () => void;
}

interface SkibidiMeta {
  name: string;
  energy: number;
  hp: number;
  ttlMs: number;
  accent: string;
  emojis: string[];
  colors: string[];
}

const CAMEO_COOLDOWN_MS = 5000;
const AMBIENT_MIN_MS = 11000;
const AMBIENT_MAX_MS = 18000;
const WAVE_DURATION_SEC = 30;
const WAVE_SPAWN_MS = 1200;
const MAX_WAVE_ACTIVE = 4;
const COMBO_WINDOW_MS = 2600;
const MAX_COMBO = 5;
const OVERDRIVE_CHARGE_STEP = 34;
const BOSS_SPAWN_FLUSHES = 4;
const BOSS_SPAWN_REMAINING_SEC = 14;
const ORBITAL_BONUS_ENERGY = 3;
const ALLY_CALL_COOLDOWN_SEC = 7;
const FLUSH_COMIC_WORDS = ['¡FLUSH!', '¡BOOM!', '¡ZAP!', '¡POW!', '¡CRASH!'] as const;
let flushWordCursor = 0;

interface PowerupMeta {
  icon: string;
  label: string;
  popWord: string;
  accent: string;
  ariaLabel: string;
}

const POWERUP_META: Readonly<Record<PowerupKind, PowerupMeta>> = {
  overdrive: {
    icon: '⚡',
    label: '+50% OVERDRIVE',
    popWord: '¡TURBO +50%!',
    accent: '#fbbf24',
    ariaLabel: 'Recoger caja de Overdrive Titán (+50 por ciento)',
  },
  time: {
    icon: '⏱️',
    label: '+5s TIEMPO',
    popWord: '¡+5 SEGUNDOS!',
    accent: '#38bdf8',
    ariaLabel: 'Recoger caja de tiempo extra (+5 segundos)',
  },
  'ally-storm': {
    icon: '🪠',
    label: 'RAYO PLUNGER',
    popWord: '¡PLUNGER BOOM!',
    accent: '#a855f7',
    ariaLabel: 'Recoger refuerzo sorpresa de Plungerman',
  },
};

const SKIBIDI_META: Readonly<Record<SkibidiKind, SkibidiMeta>> = {
  normal: {
    name: 'Skibidi Toilet',
    energy: 2,
    hp: 1,
    ttlMs: 6400,
    accent: '#e2e8f0',
    emojis: ['💥', '🚽', '⚡'],
    colors: ['#e2e8f0', '#fbbf24', '#38bdf8'],
  },
  jet: {
    name: 'Jetpack Skibidi',
    energy: 3,
    hp: 1,
    ttlMs: 5500,
    accent: '#ef4444',
    emojis: ['🔥', '🚀', '⚡'],
    colors: ['#ef4444', '#fbbf24', '#f97316'],
  },
  astro: {
    name: 'Astro Interceptor',
    energy: 5,
    hp: 1,
    ttlMs: 5200,
    accent: '#f97316',
    emojis: ['🛸', '☄️', '⚡'],
    colors: ['#f97316', '#fbbf24', '#ef4444'],
  },
  golden: {
    name: 'Golden Skibidi',
    energy: 7,
    hp: 1,
    ttlMs: 5000,
    accent: '#fbbf24',
    emojis: ['✨', '🕶️', '⚡'],
    colors: ['#fde047', '#fbbf24', '#f8fafc'],
  },
  boss: {
    name: 'G-TOILET 4.0 JEFE FINAL',
    energy: 20,
    hp: 8,
    ttlMs: 29000,
    accent: '#fbbf24',
    emojis: ['👑', '💥', '🚽', '⚡'],
    colors: ['#fbbf24', '#ef4444', '#f97316', '#a855f7'],
  },
};

const CAMEO_CONFIG: ReadonlyArray<{
  kind: CameoKind;
  selector: string;
  ariaLabel: string;
  energy: number;
  quote: string;
  emojis: string[];
  color: string;
}> = [
  {
    kind: 'plungerman',
    selector: '.bg-cameo-cameraman',
    ariaLabel: 'Saludar a Plungerman de La Alianza',
    energy: 1,
    quote: '🪠 ¡Por La Alianza! +1 ⚡',
    emojis: ['🪠', '📹', '⚡'],
    color: '#38bdf8',
  },
  {
    kind: 'gman',
    selector: '.bg-cameo-skibidi',
    ariaLabel: 'Tocar a G-Man Skibidi para frenarlo',
    energy: 2,
    quote: '💥 ¡Skibidi bloqueado! +2 ⚡',
    emojis: ['💥', '🕶️', '⚡'],
    color: '#fbbf24',
  },
  {
    kind: 'drone',
    selector: '.bg-cameo-camera-drone',
    ariaLabel: 'Activar escaneo del Dron Cámara',
    energy: 1,
    quote: '📹 ¡Escáner listo! +1 ⚡',
    emojis: ['📹', '✨', '⚡'],
    color: '#0ea5e9',
  },
  {
    kind: 'heli',
    selector: '.skibidi-helicopter',
    ariaLabel: 'Activar patrulla del Helicóptero Speakerman',
    energy: 1,
    quote: '🚁 ¡Patrulla sónica! +1 ⚡',
    emojis: ['🚁', '🔊', '⚡'],
    color: '#ef4444',
  },
];

function isReducedMotionPreferred(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

function getViewportCenter(): { x: number; y: number } {
  const width = typeof window !== 'undefined' ? window.innerWidth || 800 : 800;
  const height = typeof window !== 'undefined' ? window.innerHeight || 600 : 600;
  return { x: width / 2, y: height / 2 };
}

function buildSkibidiSvg(kind: SkibidiKind): string {
  if (kind === 'astro') {
    return `
      <svg viewBox="0 0 88 78" class="skibidi-target-svg skibidi-astro-svg" aria-hidden="true">
        <!-- Anillo Warp Astro brillante -->
        <ellipse cx="44" cy="54" rx="38" ry="11" fill="none" stroke="#f97316" stroke-width="5.5" opacity="0.95" />
        <ellipse cx="44" cy="54" rx="32" ry="7.5" fill="none" stroke="#fde047" stroke-width="2" />
        <!-- Cañones laterales de plasma -->
        <rect x="6" y="34" width="12" height="10" rx="3" fill="#334155" stroke="#07080c" stroke-width="2.5" />
        <circle cx="8" cy="39" r="2.8" fill="#fb923c" />
        <rect x="70" y="34" width="12" height="10" rx="3" fill="#334155" stroke="#07080c" stroke-width="2.5" />
        <circle cx="80" cy="39" r="2.8" fill="#fb923c" />
        <!-- Casco blindado Astro -->
        <path d="M 24 28 Q 44 4 64 28 L 62 38 L 26 38 Z" fill="#1e293b" stroke="#07080c" stroke-width="3.2" />
        <ellipse cx="44" cy="27" rx="15" ry="13" fill="#cbd5e1" stroke="#07080c" stroke-width="3" />
        <!-- Visor naranja de alta tecnología -->
        <rect x="28" y="20" width="32" height="9" rx="4.5" fill="#f97316" stroke="#07080c" stroke-width="2.6" />
        <rect x="33" y="22.5" width="22" height="3.5" rx="1.8" fill="#fef08a" />
        <path d="M 35 33 Q 44 38 53 33" fill="none" stroke="#07080c" stroke-width="2.5" stroke-linecap="round" />
        <!-- Fuselaje metálico Astro -->
        <path d="M 22 40 L 66 40 L 58 63 Q 44 69 30 63 Z" fill="#334155" stroke="#07080c" stroke-width="3.2" stroke-linejoin="round" />
        <rect x="19" y="37" width="50" height="7" rx="3.5" fill="#475569" stroke="#07080c" stroke-width="2.8" />
        <circle cx="44" cy="52" r="5" fill="#f97316" stroke="#07080c" stroke-width="2" />
      </svg>
    `;
  }

  if (kind === 'boss') {
    return `
      <svg viewBox="0 0 120 96" class="skibidi-target-svg skibidi-boss-svg" aria-hidden="true">
        <!-- Cañones láser gemelos dorados -->
        <rect x="4" y="30" width="20" height="14" rx="4" fill="#fbbf24" stroke="#07080c" stroke-width="3.2" />
        <circle cx="8" cy="37" r="4" fill="#ef4444" />
        <rect x="96" y="30" width="20" height="14" rx="4" fill="#fbbf24" stroke="#07080c" stroke-width="3.2" />
        <circle cx="112" cy="37" r="4" fill="#ef4444" />
        <!-- Cañones inferiores blindados -->
        <rect x="10" y="50" width="18" height="12" rx="4" fill="#d97706" stroke="#07080c" stroke-width="3" />
        <circle cx="14" cy="56" r="3.2" fill="#fde047" />
        <rect x="92" y="50" width="18" height="12" rx="4" fill="#d97706" stroke="#07080c" stroke-width="3" />
        <circle cx="106" cy="56" r="3.2" fill="#fde047" />
        <!-- Cisterna blindada -->
        <rect x="26" y="28" width="20" height="28" rx="5" fill="#475569" stroke="#07080c" stroke-width="3.5" />
        <!-- Cabeza G-Toilet 4.0 con gafas láser -->
        <ellipse cx="60" cy="27" rx="22" ry="20" fill="#fed7aa" stroke="#07080c" stroke-width="3.6" />
        <path d="M 38 18 Q 60 6 82 18" fill="none" stroke="#334155" stroke-width="5" stroke-linecap="round" />
        <rect x="40" y="20" width="18" height="10" rx="3" fill="#07080c" />
        <rect x="62" y="20" width="18" height="10" rx="3" fill="#07080c" />
        <circle cx="49" cy="25" r="3.4" fill="#ef4444" />
        <circle cx="71" cy="25" r="3.4" fill="#ef4444" />
        <path d="M 46 35 Q 60 44 74 35 Z" fill="#ffffff" stroke="#07080c" stroke-width="2.8" />
        <!-- Taza blindada dorada y núcleo energético -->
        <path d="M 26 48 L 94 48 L 84 82 Q 60 92 36 82 Z" fill="#334155" stroke="#07080c" stroke-width="3.8" stroke-linejoin="round" />
        <rect x="22" y="43" width="76" height="9" rx="4.5" fill="#fbbf24" stroke="#07080c" stroke-width="3.2" />
        <circle cx="60" cy="67" r="10" fill="#f97316" stroke="#07080c" stroke-width="3" />
        <circle cx="60" cy="67" r="5" fill="#fef08a" />
      </svg>
    `;
  }

  const isGolden = kind === 'golden';
  const isJet = kind === 'jet';
  const bowlFill = isGolden ? '#fde047' : '#f1f5f9';
  const headFill = isGolden ? '#fed7aa' : '#fde68a';
  const glasses = isGolden
    ? `<rect x="26" y="18" width="13" height="8" rx="2" fill="#07080c" />
       <rect x="41" y="18" width="13" height="8" rx="2" fill="#07080c" />
       <circle cx="32" cy="22" r="2.2" fill="#fde047" />
       <circle cx="47" cy="22" r="2.2" fill="#fde047" />`
    : `<circle cx="33" cy="22" r="3" fill="#07080c" />
       <circle cx="47" cy="22" r="3" fill="#07080c" />
       <circle cx="34" cy="21" r="1" fill="#ffffff" />
       <circle cx="48" cy="21" r="1" fill="#ffffff" />`;
  const jetPack = isJet
    ? `<rect x="6" y="34" width="10" height="20" rx="4" fill="#ef4444" stroke="#07080c" stroke-width="3" />
       <rect x="64" y="34" width="10" height="20" rx="4" fill="#ef4444" stroke="#07080c" stroke-width="3" />
       <polygon points="8,54 14,54 11,66" fill="#fbbf24" />
       <polygon points="66,54 72,54 69,66" fill="#fbbf24" />`
    : '';
  const crownGlint = isGolden
    ? `<polygon points="32,8 37,3 40,9 43,3 48,8 46,13 34,13" fill="#fbbf24" stroke="#07080c" stroke-width="2" />`
    : '';

  return `
    <svg viewBox="0 0 80 76" class="skibidi-target-svg" aria-hidden="true">
      ${jetPack}
      ${crownGlint}
      <!-- Cisterna -->
      <rect x="16" y="28" width="16" height="26" rx="4" fill="${bowlFill}" stroke="#07080c" stroke-width="3.5" />
      <!-- Cabeza cómica -->
      <ellipse cx="40" cy="24" rx="16" ry="15" fill="${headFill}" stroke="#07080c" stroke-width="3.5" />
      ${glasses}
      <path d="M 31 30 Q 40 37 49 30 Z" fill="#ffffff" stroke="#07080c" stroke-width="2.5" />
      <!-- Taza -->
      <path d="M 18 42 L 62 42 L 56 66 Q 40 72 24 66 Z" fill="${bowlFill}" stroke="#07080c" stroke-width="3.5" stroke-linejoin="round" />
      <rect x="15" y="38" width="50" height="7" rx="3.5" fill="${isGolden ? '#fbbf24' : '#cbd5e1'}" stroke="#07080c" stroke-width="3" />
    </svg>
  `;
}

/**
 * Vuelve interactivos los cameos de La Alianza en el fondo (Plungerman, G-Man, Dron y Helicóptero).
 */
export function initInteractiveCameos(
  sceneContainer: HTMLElement | null,
  onCameo?: (payload: CameoRewardPayload) => void,
): () => void {
  if (!sceneContainer) return () => {};

  const lastRewardAt = new Map<CameoKind, number>();
  const activeTimers = new Map<CameoKind, ReturnType<typeof setTimeout>>();
  const cleanups: Array<() => void> = [];

  for (const cfg of CAMEO_CONFIG) {
    const el = sceneContainer.querySelector<HTMLElement>(cfg.selector);
    if (!el) continue;

    el.setAttribute('role', 'button');
    el.setAttribute('tabindex', '0');
    el.setAttribute('aria-label', cfg.ariaLabel);
    el.removeAttribute('aria-hidden');

    const activate = (): void => {
      const prevTimer = activeTimers.get(cfg.kind);
      if (prevTimer !== undefined) clearTimeout(prevTimer);

      el.classList.remove('cameo-active');
      void el.offsetWidth;
      el.classList.add('cameo-active');

      vibrateTap();
      playCameoSound(cfg.kind);
      const center = getElementCenter(el);
      spawnShockwave(center.x, center.y, cfg.color, 115, 5);
      spawnComicBurst(center.x, center.y, { emojis: cfg.emojis, count: 10, spread: 75 });

      const nowMs = Date.now();
      const prev = lastRewardAt.get(cfg.kind) ?? 0;
      if (nowMs - prev >= CAMEO_COOLDOWN_MS) {
        lastRewardAt.set(cfg.kind, nowMs);
        spawnFloatingReward(center.x, center.y - 26, cfg.quote);
        onCameo?.({ kind: cfg.kind, energy: cfg.energy });
      }

      const timer = setTimeout(() => {
        el.classList.remove('cameo-active');
        activeTimers.delete(cfg.kind);
      }, 900);
      activeTimers.set(cfg.kind, timer);
    };

    const onClick = (event: Event): void => {
      event.stopPropagation();
      activate();
    };

    const onKey = (event: KeyboardEvent): void => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        event.stopPropagation();
        activate();
      }
    };

    el.addEventListener('click', onClick);
    el.addEventListener('keydown', onKey);
    cleanups.push(() => {
      el.removeEventListener('click', onClick);
      el.removeEventListener('keydown', onKey);
      const timer = activeTimers.get(cfg.kind);
      if (timer !== undefined) clearTimeout(timer);
    });
  }

  return () => {
    for (const fn of cleanups) fn();
  };
}

function createTargetHandle(
  layer: HTMLElement,
  kind: SkibidiKind,
  opts: SpawnSkibidiOptions,
  onRemove?: () => void,
): ActiveTargetHandle {
  const meta = SKIBIDI_META[kind];
  const isBoss = kind === 'boss';
  const reduced = isReducedMotionPreferred();
  const fromRight = !isBoss && Math.random() < 0.5;

  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = `skibidi-target skibidi-${kind}${fromRight ? ' from-right' : ''}${reduced ? ' is-reduced-motion' : ''}${isBoss ? ' is-boss' : ''}`;
  btn.dataset.kind = kind;
  btn.dataset.skibidiKind = kind;
  btn.style.minWidth = isBoss ? '128px' : '76px';
  btn.style.minHeight = isBoss ? '120px' : '76px';
  btn.style.touchAction = 'manipulation';

  if (isBoss) {
    btn.setAttribute(
      'aria-label',
      `Atacar a ${meta.name}: ${meta.hp} puntos de vida, recompensa ${meta.energy} de energía`,
    );
    btn.innerHTML = `
      <span class="boss-title-badge" aria-hidden="true">👑 G-TOILET 4.0</span>
      ${buildSkibidiSvg('boss')}
      <div class="boss-hp-track" role="progressbar" aria-label="Vida de G-Toilet 4.0" aria-valuemin="0" aria-valuemax="${meta.hp}" aria-valuenow="${meta.hp}">
        <div class="boss-hp-fill" style="width: 100%"></div>
      </div>
      <span class="skibidi-target-tag boss-hp-text" aria-hidden="true">HP ${meta.hp}/${meta.hp} · +${meta.energy} ⚡</span>
    `;
    btn.style.top = '16%';
    btn.style.left = '50%';
    btn.style.transform = 'translateX(-50%)';
  } else {
    btn.setAttribute('aria-label', `Derrotar a ${meta.name} y ganar ${meta.energy} de energía`);
    btn.innerHTML = `
      ${buildSkibidiSvg(kind)}
      <span class="skibidi-target-tag" aria-hidden="true">+${meta.energy} ⚡</span>
    `;
    const topPercent = 14 + Math.random() * 54;
    btn.style.top = `${topPercent.toFixed(1)}%`;
    if (reduced) {
      btn.style.left = `${(12 + Math.random() * 72).toFixed(1)}%`;
    }
  }

  let finished = false;
  let bossHp = meta.hp;
  let hitFlashTimer: ReturnType<typeof setTimeout> | null = null;

  const cleanupSelf = (): void => {
    if (hitFlashTimer !== null) {
      clearTimeout(hitFlashTimer);
      hitFlashTimer = null;
    }
    clearTimeout(expiryTimer);
    btn.remove();
    onRemove?.();
  };

  const expiryTimer = setTimeout(() => {
    if (finished) return;
    finished = true;
    cleanupSelf();
  }, meta.ttlMs);

  const flushRegular = (silentSound: boolean): void => {
    if (finished || isBoss) return;
    finished = true;
    const center = getElementCenter(btn);
    cleanupSelf();

    if (!silentSound) {
      playSkibidiFlushSound();
      vibrateTap();
    }
    spawnShockwave(center.x, center.y, meta.accent, 110, 5);
    spawnComicBurst(center.x, center.y, {
      emojis: meta.emojis,
      colors: meta.colors,
      count: 14,
      spread: 95,
    });
    const word =
      kind === 'golden'
        ? '¡DORADO!'
        : kind === 'astro'
          ? '¡ASTRO KO!'
          : FLUSH_COMIC_WORDS[flushWordCursor++ % FLUSH_COMIC_WORDS.length]!;
    spawnComicPop(center.x, center.y - 8, word, meta.accent);
    spawnFloatingReward(center.x, center.y - 22, `¡FLUSH! +${meta.energy} ⚡`);
    opts.onFlush?.({ kind, energy: meta.energy });
  };

  const damageBoss = (amount: number, fromUltimate = false): void => {
    if (finished || !isBoss || amount <= 0) return;

    bossHp = Math.max(0, bossHp - amount);
    const center = getElementCenter(btn);

    const hpFill = btn.querySelector<HTMLElement>('.boss-hp-fill');
    const hpTrack = btn.querySelector<HTMLElement>('.boss-hp-track');
    const hpText = btn.querySelector<HTMLElement>('.boss-hp-text');
    const pct = Math.round((bossHp / meta.hp) * 100);
    if (hpFill) hpFill.style.width = `${pct}%`;
    if (hpTrack) hpTrack.setAttribute('aria-valuenow', String(bossHp));
    if (hpText) hpText.textContent = `HP ${bossHp}/${meta.hp} · +${meta.energy} ⚡`;

    if (bossHp > 0) {
      btn.classList.remove('is-boss-hit');
      void btn.offsetWidth;
      btn.classList.add('is-boss-hit');
      if (hitFlashTimer !== null) clearTimeout(hitFlashTimer);
      hitFlashTimer = setTimeout(() => {
        btn.classList.remove('is-boss-hit');
        hitFlashTimer = null;
      }, 180);

      playBossHitSound();
      vibrateBossHit();
      spawnComicBurst(center.x, center.y, {
        emojis: ['💥', '⚡', '🔥'],
        colors: ['#fbbf24', '#ef4444', '#f97316'],
        count: 10,
        spread: 85,
      });
      spawnComicPop(center.x, center.y - 10, amount >= 3 ? '¡SÚPER CRÍTICO!' : '¡BAM!', '#f97316');
      spawnFloatingReward(center.x, center.y - 26, `+${amount} 💥`);
      opts.onBossHit?.({ hp: bossHp, maxHp: meta.hp, damage: amount, fromUltimate });
      return;
    }

    // 0 HP: ¡MEGA FLUSH DE JEFE!
    finished = true;
    cleanupSelf();
    playBossDefeatSound();
    vibrateVictory();
    triggerBaseShake();
    spawnShockwave(center.x, center.y, '#fbbf24', 280, 10);
    spawnShockwave(center.x, center.y, '#ef4444', 210, 7);
    spawnComicBurst(center.x, center.y, {
      emojis: meta.emojis,
      colors: meta.colors,
      count: 18,
      spread: 140,
    });
    spawnComicPop(center.x, center.y - 12, '¡MEGA FLUSH!', '#fbbf24');
    spawnConfettiShower(38);
    spawnFloatingReward(center.x, center.y - 32, '+20 ⚡ ¡JEFE DERROTADO!');
    opts.onBossDefeat?.({ energy: meta.energy, fromUltimate });
  };

  btn.addEventListener('click', (event) => {
    event.stopPropagation();
    if (isBoss) {
      damageBoss(1);
    } else {
      flushRegular(false);
    }
  });

  layer.appendChild(btn);

  if (kind === 'astro' && opts.inWave) {
    playAstroWarpSound();
  }

  return {
    el: btn,
    kind,
    inWave: Boolean(opts.inWave),
    flushByUltimate: () => flushRegular(true),
    damageBoss,
    destroy: () => {
      if (finished) return;
      finished = true;
      cleanupSelf();
    },
  };
}

/**
 * Crea un invasor Skibidi / Astro / Jefe SVG atrapable dentro de `#battle-layer`.
 */
export function spawnSkibidiInvader(
  layer: HTMLElement,
  kind: SkibidiKind,
  onFlushOrOptions?:
    | ((payload: { kind: SkibidiKind; energy: number }) => void)
    | SpawnSkibidiOptions,
): HTMLButtonElement {
  const opts: SpawnSkibidiOptions =
    typeof onFlushOrOptions === 'function' ? { onFlush: onFlushOrOptions } : (onFlushOrOptions ?? {});
  return createTargetHandle(layer, kind, opts).el;
}

/**
 * Inicializa las apariciones ambientales y la Invasión Skibidi & Astro 2.0 (30 s, Jefe G-Toilet 4.0 y Overdrive Titán).
 */
export function initSkibidiBattle(
  battleLayer: HTMLElement | null,
  waveHudSlot: HTMLElement | null,
  triggerBtn: HTMLElement | null,
  options: SkibidiBattleOptions = {},
): SkibidiBattleController {
  if (!battleLayer) {
    return {
      startWave: () => {},
      stopWave: () => {},
      isWaveActive: () => false,
      blastByHeroPower: () => 0,
      spawnPowerupCrate: () => null,
      cleanup: () => {},
    };
  }

  const activeTargets = new Set<ActiveTargetHandle>();
  const activePowerupTimers = new Set<ReturnType<typeof setTimeout>>();

  let waveActive = false;
  let waveRemaining = WAVE_DURATION_SEC;
  let waveScore = 0;
  let comboCount = 0;
  let lastHitAtMs = 0;
  let overdriveCharge = 0;
  let bossSpawnedInWave = false;
  let bossesDefeatedInWave = 0;
  let orbitalBonusEnergy = 0;
  let allyCooldownSec = 0;
  let allyCursor = 0;
  let firstCrateSpawned = false;
  let secondCrateSpawned = false;
  let stopped = false;

  let ambientTimer: ReturnType<typeof setTimeout> | null = null;
  let waveCountdownTimer: ReturnType<typeof setInterval> | null = null;
  let waveSpawnTimer: ReturnType<typeof setInterval> | null = null;
  let bossToastTimer: ReturnType<typeof setTimeout> | null = null;

  const pickRandomKind = (inWave: boolean): SkibidiKind => {
    const roll = Math.random();
    if (inWave) {
      if (roll < 0.4) return 'normal';
      if (roll < 0.65) return 'jet';
      if (roll < 0.9) return 'astro';
      return 'golden';
    }
    if (roll < 0.5) return 'normal';
    if (roll < 0.75) return 'jet';
    if (roll < 0.9) return 'astro';
    return 'golden';
  };

  const clearBossWarningToast = (): void => {
    if (bossToastTimer !== null) {
      clearTimeout(bossToastTimer);
      bossToastTimer = null;
    }
    battleLayer.querySelector('.boss-warning-toast')?.remove();
  };

  const showBossWarningToast = (): void => {
    clearBossWarningToast();
    const toast = document.createElement('div');
    toast.className = 'boss-warning-toast';
    toast.setAttribute('role', 'alert');
    toast.textContent = '⚠️ ¡JEFE FINAL: G-TOILET 4.0 ENTRANTE!';
    battleLayer.appendChild(toast);
    bossToastTimer = setTimeout(() => {
      toast.remove();
      bossToastTimer = null;
    }, 2400);
  };

  const registerPlayerHit = (chargeOverdrive: boolean): number => {
    const now = Date.now();
    if (lastHitAtMs > 0 && now - lastHitAtMs <= COMBO_WINDOW_MS) {
      comboCount = Math.min(MAX_COMBO, comboCount + 1);
    } else {
      comboCount = 1;
    }
    lastHitAtMs = now;

    if (chargeOverdrive) {
      overdriveCharge = Math.min(100, overdriveCharge + OVERDRIVE_CHARGE_STEP);
    }
    return comboCount;
  };

  const updateLiveHudDom = (): void => {
    if (!waveHudSlot || !waveActive) return;

    const timerEl = waveHudSlot.querySelector<HTMLElement>('.wave-timer');
    const scoreEl = waveHudSlot.querySelector<HTMLElement>('.wave-score');
    const comboEl = waveHudSlot.querySelector<HTMLElement>('.wave-combo-badge');
    const odLabel = waveHudSlot.querySelector<HTMLElement>('.overdrive-label');
    const odFill = waveHudSlot.querySelector<HTMLElement>('.overdrive-bar-fill');
    const odTrack = waveHudSlot.querySelector<HTMLElement>('.overdrive-bar-track');

    if (timerEl) timerEl.textContent = `⏱ ${waveRemaining}s`;
    if (scoreEl) scoreEl.textContent = `🚽 ${waveScore}`;

    const hudBar = waveHudSlot.querySelector<HTMLElement>('.wave-hud-bar');
    const isFever = comboCount >= MAX_COMBO;
    hudBar?.classList.toggle('is-fever', isFever);

    if (comboEl) {
      const showCombo = comboCount >= 2;
      comboEl.hidden = !showCombo;
      comboEl.textContent = isFever ? `🔥 x${comboCount} ¡FIEBRE!` : `🔥 x${Math.max(2, comboCount)}`;
      comboEl.classList.toggle('is-hot', showCombo);
      comboEl.classList.toggle('is-fever', isFever);
    }

    const ready = overdriveCharge >= 100;
    if (odLabel) {
      odLabel.textContent = ready
        ? '⚡ OVERDRIVE 100% ¡LISTO!'
        : `⚡ OVERDRIVE ${overdriveCharge}%`;
    }
    if (odFill) odFill.style.width = `${overdriveCharge}%`;
    if (odTrack) {
      odTrack.setAttribute('aria-valuenow', String(overdriveCharge));
      odTrack.classList.toggle('is-ready', ready);
    }

    const ultButtons = waveHudSlot.querySelectorAll<HTMLButtonElement>('.ult-btn');
    for (const btn of ultButtons) {
      btn.disabled = !ready;
      btn.classList.toggle('is-ready', ready);
    }

    const allyBtn = waveHudSlot.querySelector<HTMLButtonElement>('#wave-ally-btn');
    if (allyBtn) {
      const unlocked = getUnlockedAllies(loadProgress().energy);
      const nextAlly = unlocked[allyCursor % Math.max(1, unlocked.length)];
      const canCall = allyCooldownSec <= 0;
      allyBtn.disabled = !canCall;
      allyBtn.classList.toggle('is-ready', canCall);
      allyBtn.textContent = canCall
        ? `${nextAlly?.icon ?? '🪠'} Llamar ${nextAlly?.name ?? 'Plungerman'}`
        : `🛡️ Refuerzo (${allyCooldownSec}s)`;
    }
  };

  const callAllyReinforcement = (): void => {
    if (!waveActive || allyCooldownSec > 0) return;

    const unlocked = getUnlockedAllies(loadProgress().energy);
    const ally = unlocked[allyCursor % Math.max(1, unlocked.length)];
    allyCursor += 1;
    allyCooldownSec = ALLY_CALL_COOLDOWN_SEC;

    const allyName = ally?.name ?? 'Plungerman';
    const allyIcon = ally?.icon ?? '🪠';
    const allyColor = ally?.color ?? '#38bdf8';
    const allyQuote = ally?.quote ?? '¡Por La Alianza!';

    vibrateBlast();
    playCameoSound('plungerman');
    triggerBaseShake();

    const center = getViewportCenter();
    spawnShockwave(center.x, center.y, allyColor, 220, 9);
    spawnComicPop(center.x, center.y - 34, `${allyIcon} ¡${allyName.toUpperCase()}!`, allyColor);
    spawnFloatingReward(center.x, center.y + 18, `${allyIcon} ${allyQuote}`);

    const snapshot = Array.from(activeTargets);
    const regulars = snapshot.filter((t) => t.kind !== 'boss').slice(0, 2);
    const boss = snapshot.find((t) => t.kind === 'boss') ?? null;

    for (const target of regulars) {
      const tc = getElementCenter(target.el);
      spawnLaserBeam(center.x, 24, tc.x, tc.y, allyColor, 11);
      target.flushByUltimate();
    }
    if (boss) {
      const bc = getElementCenter(boss.el);
      spawnLaserBeam(center.x, 24, bc.x, bc.y, allyColor, 13);
      boss.damageBoss(2, true);
    }

    maybeSpawnBoss();
    updateLiveHudDom();
  };

  const spawnPowerupCrate = (forcedKind?: PowerupKind): HTMLButtonElement | null => {
    if (!battleLayer) return null;
    const kinds: readonly PowerupKind[] = ['overdrive', 'time', 'ally-storm'];
    const kind = forcedKind ?? kinds[Math.floor(Math.random() * kinds.length)] ?? 'overdrive';
    const meta = POWERUP_META[kind];

    const crate = document.createElement('button');
    crate.type = 'button';
    crate.className = `skibidi-powerup powerup-${kind}`;
    crate.dataset.powerup = kind;
    crate.style.minWidth = '78px';
    crate.style.minHeight = '78px';
    crate.style.touchAction = 'manipulation';
    crate.style.top = `${(20 + Math.random() * 44).toFixed(1)}%`;
    crate.style.left = `${(16 + Math.random() * 68).toFixed(1)}%`;
    crate.setAttribute('aria-label', meta.ariaLabel);
    crate.innerHTML = `
      <span class="powerup-chute" aria-hidden="true">🪂</span>
      <span class="powerup-box" aria-hidden="true">${meta.icon}</span>
      <span class="powerup-tag" aria-hidden="true">${meta.label}</span>
    `;

    let collected = false;
    const ttlTimer = setTimeout(() => {
      activePowerupTimers.delete(ttlTimer);
      if (!collected) {
        collected = true;
        crate.remove();
      }
    }, 6200);
    activePowerupTimers.add(ttlTimer);

    crate.addEventListener('click', (event) => {
      event.stopPropagation();
      if (collected) return;
      collected = true;
      clearTimeout(ttlTimer);
      activePowerupTimers.delete(ttlTimer);

      const center = getElementCenter(crate);
      crate.remove();

      vibrateBlast();
      playVictoryFanfare();
      spawnShockwave(center.x, center.y, meta.accent, 175, 7);
      spawnComicBurst(center.x, center.y, {
        emojis: [meta.icon, '✨', '⚡'],
        colors: [meta.accent, '#ffffff', '#fde047'],
        count: 14,
        spread: 100,
      });
      spawnComicPop(center.x, center.y - 12, meta.popWord, meta.accent);

      if (kind === 'overdrive') {
        overdriveCharge = Math.min(100, overdriveCharge + 50);
      } else if (kind === 'time') {
        if (waveActive) {
          waveRemaining = Math.min(45, waveRemaining + 5);
        }
      } else {
        const snapshot = Array.from(activeTargets);
        const regulars = snapshot.filter((t) => t.kind !== 'boss').slice(0, 2);
        const boss = snapshot.find((t) => t.kind === 'boss') ?? null;
        for (const target of regulars) {
          const tc = getElementCenter(target.el);
          spawnLaserBeam(center.x, center.y, tc.x, tc.y, meta.accent, 10);
          target.flushByUltimate();
        }
        if (boss) {
          const bc = getElementCenter(boss.el);
          spawnLaserBeam(center.x, center.y, bc.x, bc.y, meta.accent, 12);
          boss.damageBoss(2, true);
        }
      }

      updateLiveHudDom();
    });

    battleLayer.appendChild(crate);
    return crate;
  };

  const mountLiveWaveHud = (): void => {
    if (!waveHudSlot) return;
    waveHudSlot.hidden = false;
    waveHudSlot.innerHTML = `
      <div class="wave-hud-bar is-live" role="status" aria-live="polite">
        <div class="wave-hud-top">
          <div class="wave-hud-summary">
            <span class="wave-alert-tag">🚨 INVASIÓN SKIBIDI &amp; ASTRO</span>
            <span class="wave-timer">⏱ ${waveRemaining}s</span>
            <span class="wave-score">🚽 ${waveScore}</span>
            <span class="wave-combo-badge" hidden>🔥 x2</span>
          </div>
          <div class="wave-top-controls">
            <button type="button" class="wave-hud-btn wave-ally-btn is-ready" id="wave-ally-btn" aria-label="Llamar refuerzo de aliado desbloqueado">🪠 Llamar Plungerman</button>
            <button type="button" class="wave-hud-btn wave-stop-btn" id="stop-wave-btn" aria-label="Detener oleada">Detener</button>
          </div>
        </div>
        <div class="wave-overdrive-row">
          <div class="overdrive-meter">
            <span class="overdrive-label">⚡ OVERDRIVE 0%</span>
            <div class="overdrive-bar-track" role="progressbar" aria-label="Carga Overdrive Titán" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0">
              <div class="overdrive-bar-fill" style="width: 0%"></div>
            </div>
          </div>
          <div class="wave-ult-actions" role="group" aria-label="Ataques definitivos Titán">
            <button type="button" class="ult-btn" data-ult="sonic" disabled>🔊 Cañón Titán</button>
            <button type="button" class="ult-btn" data-ult="redscreen" disabled>🔴 Pantalla Roja</button>
            <button type="button" class="ult-btn" data-ult="orbital" disabled>📷 Martillo Titán</button>
          </div>
        </div>
      </div>
    `;

    waveHudSlot.querySelector('#wave-ally-btn')?.addEventListener('click', callAllyReinforcement);
    waveHudSlot.querySelector('#stop-wave-btn')?.addEventListener('click', () => stopWave(false));
    const ultButtons = waveHudSlot.querySelectorAll<HTMLButtonElement>('.ult-btn');
    for (const btn of ultButtons) {
      btn.addEventListener('click', () => {
        const ult = btn.dataset.ult as TitanUltimateKind | undefined;
        if (ult) triggerTitanUltimate(ult);
      });
    }

    updateLiveHudDom();
  };

  const computeWaveRank = (): { grade: 'S' | 'A' | 'B'; label: string } => {
    if (waveScore >= 12 || (bossesDefeatedInWave > 0 && waveScore >= 7)) {
      return { grade: 'S', label: '🏆 RANGO S · ¡LEYENDA TITÁN!' };
    }
    if (waveScore >= 6 || bossesDefeatedInWave > 0) {
      return { grade: 'A', label: '⭐ RANGO A · ¡HÉROE ALIANZA!' };
    }
    return { grade: 'B', label: '🎖️ RANGO B · ¡BUEN COMBATE!' };
  };

  const renderFinishedHud = (bonusEnergy: number): void => {
    if (!waveHudSlot) return;
    const rank = computeWaveRank();
    waveHudSlot.hidden = false;
    waveHudSlot.innerHTML = `
      <div class="wave-hud-bar is-finished" role="status" aria-live="polite">
        <div class="wave-hud-summary">
          <span class="wave-rank-medal rank-${rank.grade.toLowerCase()}">${rank.label}</span>
          <span>🏆 ¡Oleada completada!</span>
          <strong>🚽 ${waveScore} derrotados</strong>
          ${bossesDefeatedInWave > 0 ? `<span class="wave-boss-pill">👑 Jefe derrotado</span>` : ''}
          ${bonusEnergy > 0 ? `<span class="wave-bonus-pill">+${bonusEnergy} ⚡ Bonus</span>` : ''}
        </div>
        <div class="wave-hud-actions">
          <button type="button" class="wave-hud-btn is-replay" id="wave-replay-btn">🔁 Otra oleada</button>
          <button type="button" class="wave-hud-btn" id="wave-close-btn">Cerrar</button>
        </div>
      </div>
    `;
    waveHudSlot.querySelector('#wave-replay-btn')?.addEventListener('click', startWave);
    waveHudSlot.querySelector('#wave-close-btn')?.addEventListener('click', () => {
      waveHudSlot.hidden = true;
    });
  };

  const clearAllTargets = (): void => {
    clearBossWarningToast();
    for (const timer of activePowerupTimers) {
      clearTimeout(timer);
    }
    activePowerupTimers.clear();
    for (const handle of Array.from(activeTargets)) {
      handle.destroy();
    }
    activeTargets.clear();
    battleLayer.innerHTML = '';
  };

  const spawnBoss = (): void => {
    if (!waveActive || bossSpawnedInWave) return;
    bossSpawnedInWave = true;

    playBossSirenSound();
    vibrateBlast();
    triggerBaseShake();
    showBossWarningToast();

    let handleRef: ActiveTargetHandle | null = null;
    handleRef = createTargetHandle(
      battleLayer,
      'boss',
      {
        inWave: true,
        onBossHit: ({ fromUltimate }) => {
          if (!waveActive) return;
          registerPlayerHit(!fromUltimate);
          updateLiveHudDom();
        },
        onBossDefeat: ({ energy, fromUltimate }) => {
          if (waveActive) {
            bossesDefeatedInWave += 1;
            waveScore += 1;
            registerPlayerHit(!fromUltimate);
            updateLiveHudDom();
          }
          options.onBossDefeat?.({ energy });
        },
      },
      () => {
        if (handleRef) activeTargets.delete(handleRef);
      },
    );
    activeTargets.add(handleRef);
  };

  const maybeSpawnBoss = (): void => {
    if (!waveActive || bossSpawnedInWave) return;
    if (waveScore >= BOSS_SPAWN_FLUSHES || waveRemaining <= BOSS_SPAWN_REMAINING_SEC) {
      spawnBoss();
    }
  };

  const spawnOne = (inWave: boolean, forcedKind?: SkibidiKind): void => {
    const kind = forcedKind ?? pickRandomKind(inWave);
    let triggeredByUltimate = false;
    let handleRef: ActiveTargetHandle | null = null;

    const rawHandle = createTargetHandle(
      battleLayer,
      kind,
      {
        inWave,
        onFlush: ({ energy }) => {
          let activeCombo = 1;
          if (inWave && waveActive) {
            waveScore += 1;
            activeCombo = registerPlayerHit(!triggeredByUltimate);
            updateLiveHudDom();
          }
          options.onFlush?.({
            kind,
            energy,
            combo: activeCombo,
            inWave: inWave && waveActive,
            waveScore,
          });
          if (inWave && waveActive) {
            maybeSpawnBoss();
          }
        },
      },
      () => {
        if (handleRef) activeTargets.delete(handleRef);
      },
    );

    handleRef = {
      ...rawHandle,
      flushByUltimate: () => {
        triggeredByUltimate = true;
        rawHandle.flushByUltimate();
      },
    };
    activeTargets.add(handleRef);
  };

  const triggerTitanUltimate = (ult: TitanUltimateKind): void => {
    if (!waveActive || overdriveCharge < 100) return;

    overdriveCharge = 0;
    updateLiveHudDom();
    vibrateBlast();
    triggerBaseShake();

    const center = getViewportCenter();
    const snapshot = Array.from(activeTargets);
    const regulars = snapshot.filter((t) => t.kind !== 'boss');
    const boss = snapshot.find((t) => t.kind === 'boss') ?? null;

    if (ult === 'sonic') {
      playSonicBlastSound(3);
      spawnShockwave(center.x, center.y, '#ef4444', 320, 12);
      spawnShockwave(center.x, center.y, '#f97316', 220, 8);
      spawnFloatingReward(center.x, center.y - 40, '🔊 ¡CAÑÓN TITÁN!');
      for (const target of regulars) {
        target.flushByUltimate();
      }
      boss?.damageBoss(3, true);
    } else if (ult === 'redscreen') {
      playTvHypnoBeamSound(3);
      spawnShockwave(center.x, center.y, '#dc2626', 260, 10);
      spawnFloatingReward(center.x, center.y - 40, '🔴 ¡PANTALLA ROJA!');
      if (snapshot.length > 0) {
        for (const target of snapshot) {
          const targetCenter = getElementCenter(target.el);
          spawnLaserBeam(center.x, center.y, targetCenter.x, targetCenter.y, '#dc2626', 12);
        }
      } else {
        spawnLaserBeam(center.x, center.y, center.x - 240, center.y - 120, '#dc2626', 12);
        spawnLaserBeam(center.x, center.y, center.x + 240, center.y - 120, '#dc2626', 12);
      }
      for (const target of regulars) {
        target.flushByUltimate();
      }
      boss?.damageBoss(4, true);
    } else {
      playTitanOrbitalSound();
      orbitalBonusEnergy += ORBITAL_BONUS_ENERGY;
      spawnShockwave(center.x, center.y, '#38bdf8', 300, 12);
      spawnFloatingReward(center.x, center.y - 40, `📷 ¡MARTILLO TITÁN! +${ORBITAL_BONUS_ENERGY} ⚡`);
      if (snapshot.length > 0) {
        for (const target of snapshot) {
          const targetCenter = getElementCenter(target.el);
          spawnLaserBeam(targetCenter.x, 0, targetCenter.x, targetCenter.y, '#38bdf8', 14);
        }
      } else {
        spawnLaserBeam(center.x, 0, center.x, center.y, '#38bdf8', 14);
      }
      for (const target of regulars) {
        target.flushByUltimate();
      }
      boss?.damageBoss(4, true);
    }

    maybeSpawnBoss();
    updateLiveHudDom();
  };

  const clearWaveTimers = (): void => {
    if (waveCountdownTimer !== null) {
      clearInterval(waveCountdownTimer);
      waveCountdownTimer = null;
    }
    if (waveSpawnTimer !== null) {
      clearInterval(waveSpawnTimer);
      waveSpawnTimer = null;
    }
  };

  const blastByHeroPower = (
    origin: { x: number; y: number },
    prefix: 'co' | 'es',
    evoLevel: 1 | 2 | 3,
    isCombo = false,
  ): number => {
    const snapshot = Array.from(activeTargets);
    if (snapshot.length === 0) return 0;

    const beamColor = isCombo ? '#fbbf24' : prefix === 'co' ? '#ef4444' : '#a855f7';
    const regulars = snapshot.filter((t) => t.kind !== 'boss');
    const boss = snapshot.find((t) => t.kind === 'boss') ?? null;
    const maxRegularHits = isCombo ? regulars.length : evoLevel;
    const hitRegulars = regulars.slice(0, maxRegularHits);

    let hits = 0;
    for (const target of hitRegulars) {
      const tc = getElementCenter(target.el);
      spawnLaserBeam(origin.x, origin.y, tc.x, tc.y, beamColor, isCombo ? 14 : 10);
      target.flushByUltimate();
      hits += 1;
    }

    if (boss) {
      const bc = getElementCenter(boss.el);
      const dmg = isCombo ? 3 : evoLevel === 3 ? 2 : 1;
      spawnLaserBeam(origin.x, origin.y, bc.x, bc.y, beamColor, isCombo ? 16 : 12);
      boss.damageBoss(dmg, true);
      hits += 1;
    }

    if (waveActive) {
      maybeSpawnBoss();
      updateLiveHudDom();
    }
    return hits;
  };

  const stopWave = (completed = false): void => {
    if (!waveActive) return;
    waveActive = false;
    clearWaveTimers();
    clearAllTargets();
    triggerBtn?.classList.remove('is-active');

    if (completed) {
      const bonusEnergy = (waveScore >= 5 ? 5 : 0) + orbitalBonusEnergy;
      playVictoryFanfare();
      vibrateVictory();
      spawnConfettiShower(36);
      options.onWaveComplete?.({
        score: waveScore,
        bonusEnergy,
        bossesDefeated: bossesDefeatedInWave,
      });
      renderFinishedHud(bonusEnergy);
    } else if (waveHudSlot) {
      waveHudSlot.hidden = true;
      waveHudSlot.innerHTML = '';
    }
  };

  const startWave = (): void => {
    if (waveActive) return;
    waveActive = true;
    waveRemaining = WAVE_DURATION_SEC;
    waveScore = 0;
    comboCount = 0;
    lastHitAtMs = 0;
    overdriveCharge = 0;
    bossSpawnedInWave = false;
    bossesDefeatedInWave = 0;
    orbitalBonusEnergy = 0;
    allyCooldownSec = 0;
    firstCrateSpawned = false;
    secondCrateSpawned = false;

    clearAllTargets();
    triggerBtn?.classList.add('is-active');
    playAlertSirenSound();
    vibrateBlast();
    mountLiveWaveHud();

    // Primer invasor inmediato para acción instantánea
    spawnOne(true);

    waveSpawnTimer = setInterval(() => {
      if (!waveActive) return;
      const regularCount = Array.from(activeTargets).filter((t) => t.kind !== 'boss').length;
      if (regularCount < MAX_WAVE_ACTIVE) {
        spawnOne(true);
      }
    }, WAVE_SPAWN_MS);

    waveCountdownTimer = setInterval(() => {
      if (!waveActive) return;
      waveRemaining -= 1;

      if (allyCooldownSec > 0) {
        allyCooldownSec -= 1;
      }

      if (comboCount > 1 && Date.now() - lastHitAtMs > COMBO_WINDOW_MS) {
        comboCount = 0;
      }

      if (!firstCrateSpawned && waveRemaining === 21) {
        firstCrateSpawned = true;
        spawnPowerupCrate();
      } else if (!secondCrateSpawned && waveRemaining === 10) {
        secondCrateSpawned = true;
        spawnPowerupCrate();
      }

      if (waveRemaining <= 0) {
        stopWave(true);
      } else {
        maybeSpawnBoss();
        updateLiveHudDom();
      }
    }, 1000);
  };

  const scheduleAmbient = (): void => {
    if (stopped) return;
    const delay = AMBIENT_MIN_MS + Math.random() * (AMBIENT_MAX_MS - AMBIENT_MIN_MS);
    ambientTimer = setTimeout(() => {
      ambientTimer = null;
      if (stopped) return;
      const isHidden = typeof document !== 'undefined' && document.hidden;
      if (!waveActive && !isHidden && activeTargets.size === 0) {
        spawnOne(false);
      }
      scheduleAmbient();
    }, delay);
  };

  const onTriggerClick = (): void => {
    if (waveActive) {
      stopWave(false);
    } else {
      startWave();
    }
  };

  triggerBtn?.addEventListener('click', onTriggerClick);

  ambientTimer = setTimeout(() => {
    ambientTimer = null;
    if (!stopped && !waveActive && !(typeof document !== 'undefined' && document.hidden)) {
      if (activeTargets.size === 0) {
        spawnOne(false);
      }
    }
    scheduleAmbient();
  }, 7500);

  return {
    startWave,
    stopWave: () => stopWave(false),
    isWaveActive: () => waveActive,
    blastByHeroPower,
    spawnPowerupCrate,
    cleanup: () => {
      stopped = true;
      waveActive = false;
      clearWaveTimers();
      if (ambientTimer !== null) {
        clearTimeout(ambientTimer);
        ambientTimer = null;
      }
      triggerBtn?.removeEventListener('click', onTriggerClick);
      triggerBtn?.classList.remove('is-active');
      clearAllTargets();
      if (waveHudSlot) {
        waveHudSlot.hidden = true;
        waveHudSlot.innerHTML = '';
      }
    },
  };
}
