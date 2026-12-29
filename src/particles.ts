export interface ComicBurstOptions {
  emojis?: string[];
  colors?: string[];
  count?: number;
  spread?: number;
}

interface CanvasSpark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
}

interface CanvasRing {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  color: string;
  lineWidth: number;
  life: number;
  maxLife: number;
}

interface CanvasBeam {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color: string;
  width: number;
  life: number;
  maxLife: number;
}

const DEFAULT_COLORS = ['#ef4444', '#a855f7', '#fbbf24', '#38bdf8', '#f8fafc'];
const DEFAULT_EMOJIS = ['⚡', '💥', '✨'];
const MAX_LIVE_PARTICLES = 40;
const PARTICLE_TTL_MS = 820;
const REWARD_TTL_MS = 1100;
const ACHIEVEMENT_TTL_MS = 3200;

let shakeTimer: ReturnType<typeof setTimeout> | null = null;
let fxCanvas: HTMLCanvasElement | null = null;
let fxCtx: CanvasRenderingContext2D | null = null;
let canvasRafId: number | null = null;
let lastFrameMs = 0;

const sparks: CanvasSpark[] = [];
const rings: CanvasRing[] = [];
const beams: CanvasBeam[] = [];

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

function getFxCanvasContext(): CanvasRenderingContext2D | null {
  if (typeof document === 'undefined' || !document.body || typeof window === 'undefined') {
    return null;
  }
  if (typeof navigator !== 'undefined' && /jsdom/i.test(navigator.userAgent)) {
    return null;
  }
  if (fxCanvas && !document.body.contains(fxCanvas)) {
    fxCanvas = null;
    fxCtx = null;
  }
  if (!fxCanvas) {
    fxCanvas = document.createElement('canvas');
    fxCanvas.id = 'fx-canvas';
    fxCanvas.className = 'fx-canvas';
    fxCanvas.setAttribute('aria-hidden', 'true');
    document.body.appendChild(fxCanvas);
    try {
      fxCtx = fxCanvas.getContext('2d');
    } catch {
      fxCtx = null;
    }
  }
  if (!fxCtx || !fxCanvas) return null;

  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = window.innerWidth || 800;
  const h = window.innerHeight || 600;
  const targetW = Math.round(w * dpr);
  const targetH = Math.round(h * dpr);
  if (fxCanvas.width !== targetW || fxCanvas.height !== targetH) {
    fxCanvas.width = targetW;
    fxCanvas.height = targetH;
  }
  fxCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return fxCtx;
}

function stepFxCanvas(nowMs: number): void {
  const ctx = getFxCanvasContext();
  if (!ctx || !fxCanvas) {
    canvasRafId = null;
    return;
  }

  const dt = Math.min(0.05, Math.max(0.008, (nowMs - (lastFrameMs || nowMs)) / 1000));
  lastFrameMs = nowMs;

  const w = window.innerWidth || 800;
  const h = window.innerHeight || 600;
  ctx.clearRect(0, 0, w, h);

  // Ondas expansivas (Sonic Wave / TV Pulse / Boss Blast)
  for (let i = rings.length - 1; i >= 0; i--) {
    const r = rings[i]!;
    r.life += dt;
    if (r.life >= r.maxLife) {
      rings.splice(i, 1);
      continue;
    }
    const t = r.life / r.maxLife;
    const easeOut = 1 - (1 - t) * (1 - t);
    const currentR = r.radius + (r.maxRadius - r.radius) * easeOut;
    ctx.save();
    ctx.globalAlpha = (1 - t) * 0.85;
    ctx.strokeStyle = r.color;
    ctx.lineWidth = Math.max(1.5, r.lineWidth * (1 - t * 0.65));
    ctx.beginPath();
    ctx.arc(r.x, r.y, currentR, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Rayos láser (Alliance Combo / Titan TV Red Screen / Orbital Strike)
  for (let i = beams.length - 1; i >= 0; i--) {
    const b = beams[i]!;
    b.life += dt;
    if (b.life >= b.maxLife) {
      beams.splice(i, 1);
      continue;
    }
    const alpha = 1 - b.life / b.maxLife;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.globalAlpha = alpha * 0.55;
    ctx.strokeStyle = b.color;
    ctx.lineWidth = b.width * 2.2;
    ctx.beginPath();
    ctx.moveTo(b.x1, b.y1);
    ctx.lineTo(b.x2, b.y2);
    ctx.stroke();

    ctx.globalAlpha = alpha;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = Math.max(2, b.width * 0.55);
    ctx.beginPath();
    ctx.moveTo(b.x1, b.y1);
    ctx.lineTo(b.x2, b.y2);
    ctx.stroke();
    ctx.restore();
  }

  // Chispas físicas de alta velocidad
  for (let i = sparks.length - 1; i >= 0; i--) {
    const s = sparks[i]!;
    s.life += dt;
    if (s.life >= s.maxLife) {
      sparks.splice(i, 1);
      continue;
    }
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.vy += 320 * dt;
    const alpha = 1 - s.life / s.maxLife;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = s.color;
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.size * (0.4 + alpha * 0.6), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Se duerme automáticamente cuando no hay efectos activos (0% CPU en reposo)
  if (sparks.length > 0 || rings.length > 0 || beams.length > 0) {
    canvasRafId = requestAnimationFrame(stepFxCanvas);
  } else {
    canvasRafId = null;
    lastFrameMs = 0;
  }
}

function ensureFxCanvasRunning(): void {
  if (canvasRafId !== null || typeof requestAnimationFrame !== 'function') return;
  if (!getFxCanvasContext()) return;
  lastFrameMs = performance.now();
  canvasRafId = requestAnimationFrame(stepFxCanvas);
}

/**
 * Emite una onda expansiva de energía en canvas (60fps GPU-acelerada, sin nodos DOM).
 */
export function spawnShockwave(
  x: number,
  y: number,
  color = '#ef4444',
  maxRadius = 150,
  lineWidth = 6,
): void {
  if (isReducedMotionPreferred()) return;
  if (rings.length > 16) rings.shift();
  rings.push({
    x,
    y,
    radius: 14,
    maxRadius,
    color,
    lineWidth,
    life: 0,
    maxLife: 0.52,
  });
  ensureFxCanvasRunning();
}

/**
 * Dibuja un rayo láser de energía entre dos puntos en canvas (Combo Titán, Rayo TV, Cañón Orbital).
 */
export function spawnLaserBeam(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  color = '#a855f7',
  width = 10,
): void {
  if (isReducedMotionPreferred()) return;
  if (beams.length > 10) beams.shift();
  beams.push({
    x1,
    y1,
    x2,
    y2,
    color,
    width,
    life: 0,
    maxLife: 0.48,
  });
  ensureFxCanvasRunning();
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
 * Lanza un estallido de partículas cómic + chispas en canvas en coordenadas de viewport `(x, y)`.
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
  const count = Math.min(18, Math.max(4, options.count ?? 12));
  const spread = options.spread ?? 96;

  // Chispas en canvas de alto rendimiento (cero costo DOM)
  const canvasCount = Math.min(18, count + 4);
  for (let i = 0; i < canvasCount; i++) {
    const angle = (Math.PI * 2 * i) / canvasCount + (Math.random() - 0.5) * 0.45;
    const speed = 120 + Math.random() * 240;
    if (sparks.length < 140) {
      sparks.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 60,
        size: 3 + Math.random() * 3.5,
        color: colors[i % colors.length] ?? '#fbbf24',
        life: 0,
        maxLife: 0.45 + Math.random() * 0.35,
      });
    }
  }
  ensureFxCanvasRunning();

  // Partículas emoji/cómic acotadas en DOM (para nitidez tipográfica y tests)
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
 * Muestra una insignia flotante efímera (ej. `+2 ⚡` o `¡FLUSH!`) sobre `(x, y)`.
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
  }, 380);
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
