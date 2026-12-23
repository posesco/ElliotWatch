const PARTICLE_COLORS = ['#a855f7', '#ef4444', '#38bdf8', '#e2e8f0'] as const;

/**
 * Genera partículas de energía y chispas de teletransporte en la Base de La Alianza.
 */
export function createStars(container: HTMLElement | null, count: number): void {
  if (!container) return;

  const fragment = document.createDocumentFragment();
  for (let i = 0; i < count; i++) {
    const particle = document.createElement('div');
    particle.className = 'star alliance-spark';
    const size = Math.random() * 3.5 + 1.5;
    const color = PARTICLE_COLORS[i % PARTICLE_COLORS.length] ?? '#a855f7';
    particle.style.width = `${size}px`;
    particle.style.height = `${size}px`;
    particle.style.left = `${Math.random() * 100}%`;
    particle.style.top = `${Math.random() * 100}%`;
    particle.style.background = color;
    particle.style.setProperty('--duration', `${Math.random() * 3 + 2}s`);
    fragment.appendChild(particle);
  }
  container.appendChild(fragment);
}
