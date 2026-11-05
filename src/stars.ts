/**
 * Genera el fondo de estrellas animadas dentro del contenedor especificado.
 */
export function createStars(container: HTMLElement | null, count: number): void {
  if (!container) return;

  const fragment = document.createDocumentFragment();
  for (let i = 0; i < count; i++) {
    const star = document.createElement('div');
    star.className = 'star';
    const size = Math.random() * 3 + 1;
    star.style.width = `${size}px`;
    star.style.height = `${size}px`;
    star.style.left = `${Math.random() * 100}%`;
    star.style.top = `${Math.random() * 100}%`;
    star.style.setProperty('--duration', `${Math.random() * 3 + 2}s`);
    fragment.appendChild(star);
  }
  container.appendChild(fragment);
}
