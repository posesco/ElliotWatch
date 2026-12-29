const PARTICLE_COLORS = ['#a855f7', '#ef4444', '#38bdf8', '#fbbf24'] as const;
const MAX_TABLET_SPARKS = 32;

/**
 * Genera una capa ligera de chispas energéticas optimizada para tablets (máximo 32 nodos GPU-friendly).
 */
export function createStars(container: HTMLElement | null, count: number): void {
  if (!container) return;

  const safeCount = Math.min(MAX_TABLET_SPARKS, Math.max(0, Math.floor(count)));
  const fragment = document.createDocumentFragment();
  for (let i = 0; i < safeCount; i++) {
    const particle = document.createElement('div');
    particle.className = 'star alliance-spark';
    const size = (i % 3) + 2;
    const color = PARTICLE_COLORS[i % PARTICLE_COLORS.length] ?? '#a855f7';
    particle.style.width = `${size}px`;
    particle.style.height = `${size}px`;
    particle.style.left = `${((i * 37 + 11) % 96) + 2}%`;
    particle.style.top = `${((i * 53 + 7) % 90) + 4}%`;
    particle.style.background = color;
    particle.style.setProperty('--duration', `${3.2 + (i % 4) * 0.9}s`);
    particle.style.animationDelay = `${(i % 5) * -0.7}s`;
    fragment.appendChild(particle);
  }
  container.appendChild(fragment);
}
