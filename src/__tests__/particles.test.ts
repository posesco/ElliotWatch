import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  getElementCenter,
  spawnAchievementBanner,
  spawnComicBurst,
  spawnFloatingReward,
  triggerBaseShake,
} from '../particles';

describe('Alliance comic FX engine', () => {
  beforeEach(() => {
    document.body.innerHTML = '<main class="clocks-container"></main>';
    vi.useFakeTimers();
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      configurable: true,
      value: vi.fn().mockReturnValue({ matches: false }),
    });
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('spawns capped comic particles and cleans them up', () => {
    spawnComicBurst(100, 150, { count: 14 });
    const layer = document.getElementById('effects-layer');
    expect(layer?.querySelectorAll('.fx-particle').length).toBe(14);

    for (let i = 0; i < 5; i++) {
      spawnComicBurst(120, 120, { count: 14 });
    }
    expect(layer?.querySelectorAll('.fx-particle').length).toBeLessThanOrEqual(48);

    vi.advanceTimersByTime(1000);
    expect(layer?.querySelectorAll('.fx-particle').length).toBe(0);
  });

  it('renders achievement banner, floating reward, and base shake', () => {
    spawnFloatingReward(50, 60, '+5 ⚡');
    spawnAchievementBanner('⚡', 'Combo de La Alianza');
    triggerBaseShake();

    expect(document.querySelector('.fx-floating-reward')?.textContent).toBe('+5 ⚡');
    expect(document.querySelector('.fx-achievement-toast')?.textContent).toContain(
      'Combo de La Alianza',
    );
    expect(document.querySelector('.clocks-container')?.classList.contains('alliance-screen-shake')).toBe(
      true,
    );

    vi.advanceTimersByTime(3300);
    expect(document.querySelector('.fx-achievement-toast')).toBeNull();
    expect(document.querySelector('.clocks-container')?.classList.contains('alliance-screen-shake')).toBe(
      false,
    );
  });

  it('respects prefers-reduced-motion and computes element center', () => {
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      configurable: true,
      value: vi.fn().mockReturnValue({ matches: true }),
    });

    spawnComicBurst(40, 80, { emojis: ['🔊'], count: 12 });
    expect(document.querySelectorAll('.fx-particle').length).toBe(1);
    triggerBaseShake();
    expect(document.querySelector('.clocks-container')?.classList.contains('alliance-screen-shake')).toBe(
      false,
    );

    const box = document.createElement('div');
    vi.spyOn(box, 'getBoundingClientRect').mockReturnValue({
      left: 10,
      top: 20,
      width: 40,
      height: 60,
      right: 50,
      bottom: 80,
      x: 10,
      y: 20,
      toJSON: () => ({}),
    });
    expect(getElementCenter(box)).toEqual({ x: 30, y: 50 });
  });
});
