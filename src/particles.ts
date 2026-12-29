export interface ComicBurstOptions {
  emojis?: string[];
  colors?: string[];
  count?: number;
  spread?: number;
}

const DEFAULT_COLORS = ['#ef4444', '#a855f7', '#fbbf24', '#38bdf8', '#f8fafc'];
const DEFAULT_EMOJIS = ['⚡', '💥', '✨'];
const MAX_LIVE_PARTICLES = 48;
const PARTICLE_TTL_MS = 900;
const REWARD_TTL_MS = 1150;
const ACHIEVEMENT_TTL_MS = 3200;

let shakeTimer: ReturnType<typeof setTimeout> | null = null;

function isReducedMotionPreferred(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

/**
 * Obtiene o crea la capa global de efectos visuales `#effects-layer`.
 */
export function getEffectsLayer(): HTMLElement | null {
  if (typeof document === 'undefined' || !document.body) {
    return null;
  }

  let layer = document.getElementById('effects-layer');
  if (!layer) {
    layer = document.createElement('div');
    layer.id = 'effects-layer';
    layer.className = 'effects-layer';
    layer.setAttribute('aria-hidden', 'true');
    document.body.appendChild(layer);
  }
  return layer;
}

function trimParticles(layer: HTMLElement, incomingCount: number): void {
  const existing = layer.querySelectorAll('.fx-particle');
  const overflow = existing.length + incomingCount - MAX_LIVE_PARTICLES;
  if (overflow <= 0) return;

  for (let i = 0; i < overflow; i++) {
    existing[i]?.remove();
  }
}

/**
 * Lanza un estallido de partículas estilo cómic en coordenadas de viewport `(x, y)`.
 */
export function spawnComicBurst(x: number, y: number, options: ComicBurstOptions = {}): void {
  const layer = getEffectsLayer();
  if (!layer) return;

  if (isReducedMotionPreferred()) {
    const pulse = document.createElement('span');
    pulse.className = 'fx-particle fx-particle-reduced';
    pulse.textContent = options.emojis?.[0] ?? '⚡';
    pulse.style.left = `${Math.round(x)}px`;
    pulse.style.top = `${Math.round(y)}px`;
    layer.appendChild(pulse);
    setTimeout(() => {
      pulse.remove();
    }, 500);
    return;
  }

  const emojis = options.emojis ?? DEFAULT_EMOJIS;
  const colors = options.colors ?? DEFAULT_COLORS;
  const count = Math.min(20, Math.max(4, options.count ?? 14));
  const spread = options.spread ?? 96;

  trimParticles(layer, count);

  const fragment = document.createDocumentFragment();
  const created: HTMLElement[] = [];

  for (let i = 0; i < count; i++) {
    const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
    const distance = spread * (0.45 + Math.random() * 0.65);
    const dx = Math.cos(angle) * distance;
    const dy = Math.sin(angle) * distance - 16;
    const rot = Math.round((Math.random() - 0.5) * 320);

    const particle = document.createElement('span');
    const useEmoji = emojis.length > 0 && i % 2 === 0;
    particle.className = useEmoji ? 'fx-particle fx-particle-emoji' : 'fx-particle fx-particle-dot';
    if (useEmoji) {
      particle.textContent = emojis[i % emojis.length] ?? '⚡';
    } else {
      particle.style.setProperty('--color', colors[i % colors.length] ?? '#fbbf24');
    }

    particle.style.left = `${Math.round(x)}px`;
    particle.style.top = `${Math.round(y)}px`;
    particle.style.setProperty('--dx', `${dx.toFixed(1)}px`);
    particle.style.setProperty('--dy', `${dy.toFixed(1)}px`);
    particle.style.setProperty('--rot', `${rot}deg`);

    fragment.appendChild(particle);
    created.push(particle);
  }

  layer.appendChild(fragment);
  setTimeout(() => {
    for (const el of created) {
      el.remove();
    }
  }, PARTICLE_TTL_MS);
}

/**
 * Muestra una insignia flotante efímera (ej. `+2 ⚡`) sobre `(x, y)`.
 */
export function spawnFloatingReward(x: number, y: number, text: string): void {
  const layer = getEffectsLayer();
  if (!layer) return;

  const badge = document.createElement('div');
  badge.className = 'fx-floating-reward';
  badge.textContent = text;
  badge.style.left = `${Math.round(x)}px`;
  badge.style.top = `${Math.round(y)}px`;
  layer.appendChild(badge);

  setTimeout(() => {
    badge.remove();
  }, REWARD_TTL_MS);
}

/**
 * Muestra una notificación cómic temporal al desbloquear una medalla de La Alianza.
 */
export function spawnAchievementBanner(icon: string, title: string): void {
  const layer = getEffectsLayer();
  if (!layer) return;

  const toast = document.createElement('div');
  toast.className = 'fx-achievement-toast';
  toast.setAttribute('role', 'status');
  toast.setAttribute('aria-live', 'polite');
  toast.innerHTML = `
    <span class="fx-achievement-icon" aria-hidden="true">${icon}</span>
    <div class="fx-achievement-body">
      <span class="fx-achievement-kicker">¡Medalla desbloqueada!</span>
      <strong class="fx-achievement-title">${title}</strong>
    </div>
  `;

  layer.appendChild(toast);
  setTimeout(() => {
    toast.remove();
  }, ACHIEVEMENT_TTL_MS);
}

/**
 * Aplica una breve sacudida cómic a la base durante ataques combinados (desactivada con movimiento reducido).
 */
export function triggerBaseShake(): void {
  if (isReducedMotionPreferred() || typeof document === 'undefined') return;
  const main = document.querySelector<HTMLElement>('.clocks-container');
  if (!main) return;

  if (shakeTimer !== null) {
    clearTimeout(shakeTimer);
  }
  main.classList.remove('alliance-screen-shake');
  void main.offsetWidth;
  main.classList.add('alliance-screen-shake');

  shakeTimer = setTimeout(() => {
    main.classList.remove('alliance-screen-shake');
    shakeTimer = null;
  }, 400);
}

/**
 * Devuelve el centro `(x, y)` de un elemento en coordenadas de viewport.
 */
export function getElementCenter(element: Element | null): { x: number; y: number } {
  if (!element || typeof element.getBoundingClientRect !== 'function') {
    const width = typeof window !== 'undefined' ? window.innerWidth : 800;
    const height = typeof window !== 'undefined' ? window.innerHeight : 600;
    return { x: width / 2, y: height / 2 };
  }

  const rect = element.getBoundingClientRect();
  return {
    x: rect.left + rect.width / 2,
    y: rect.top + rect.height / 2,
  };
}
