/**
 * Utilidad ligera de vibración háptica para tablets Android (y no-op seguro en iPadOS/desktop).
 */

function canVibrate(): boolean {
  if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') {
    return false;
  }
  if (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  ) {
    return false;
  }
  return true;
}

export function vibratePattern(pattern: number | number[]): void {
  if (!canVibrate()) return;
  try {
    navigator.vibrate(pattern);
  } catch {
    // Ignorar navegadores que bloquean vibrate sin gesto de usuario
  }
}

export function vibrateTap(): void {
  vibratePattern(14);
}

export function vibrateBlast(): void {
  vibratePattern([22, 18, 38]);
}

export function vibrateBossHit(): void {
  vibratePattern([18, 12, 26]);
}

export function vibrateVictory(): void {
  vibratePattern([30, 35, 30, 35, 70]);
}
