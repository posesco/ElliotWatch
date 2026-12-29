import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as audio from '../audio';
import {
  initInteractiveCameos,
  initSkibidiBattle,
  spawnSkibidiInvader,
} from '../skibidi-battle';
import { initSpaceParallax } from '../space-scene';

describe('Skibidi defense battle & interactive Alliance cameos', () => {
  beforeEach(() => {
    document.body.innerHTML = `
      <div id="stars"></div>
      <div id="battle-layer"></div>
      <div id="wave-hud-slot" hidden></div>
      <button type="button" id="start-wave-btn"></button>
    `;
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

  it('turns Plungerman and G-Man cameos into clickable buttons with 5s reward cooldown', () => {
    const cameoSound = vi.spyOn(audio, 'playCameoSound').mockImplementation(() => {});
    const onReward = vi.fn();
    const stars = document.getElementById('stars');

    initSpaceParallax(stars);
    const cleanup = initInteractiveCameos(stars, onReward);

    const plungerman = stars?.querySelector<HTMLElement>('.bg-cameo-cameraman');
    const gman = stars?.querySelector<HTMLElement>('.bg-cameo-skibidi');

    expect(plungerman?.getAttribute('role')).toBe('button');
    expect(gman?.getAttribute('tabindex')).toBe('0');

    plungerman?.click();
    expect(plungerman?.classList.contains('cameo-active')).toBe(true);
    expect(cameoSound).toHaveBeenCalledWith('plungerman');
    expect(onReward).toHaveBeenCalledWith({ kind: 'plungerman', energy: 1 });

    // Cooldown prevents duplicate immediate reward
    plungerman?.click();
    expect(onReward).toHaveBeenCalledTimes(1);

    // G-Man keyboard activation rewards 2 energy independently
    gman?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    expect(cameoSound).toHaveBeenCalledWith('gman');
    expect(onReward).toHaveBeenCalledWith({ kind: 'gman', energy: 2 });

    vi.advanceTimersByTime(5200);
    plungerman?.click();
    expect(onReward).toHaveBeenCalledTimes(3);
    cleanup();
  });

  it('spawns catchable Skibidi invaders, flushes on click, and removes missed invaders', () => {
    const flushSpy = vi.spyOn(audio, 'playSkibidiFlushSound').mockImplementation(() => {});
    const onFlush = vi.fn();
    const layer = document.getElementById('battle-layer')!;

    const golden = spawnSkibidiInvader(layer, 'golden', onFlush);
    expect(golden.dataset.skibidiKind).toBe('golden');
    golden.click();

    expect(layer.querySelector('.skibidi-target')).toBeNull();
    expect(flushSpy).toHaveBeenCalledTimes(1);
    expect(onFlush).toHaveBeenCalledWith({ kind: 'golden', energy: 5 });

    spawnSkibidiInvader(layer, 'normal', onFlush);
    vi.advanceTimersByTime(6500);
    expect(layer.querySelector('.skibidi-target')).toBeNull();
  });

  it('runs a 25-second defense wave, tracks flushes, and fires completion callback', () => {
    vi.spyOn(audio, 'playAlertSirenSound').mockImplementation(() => {});
    vi.spyOn(audio, 'playSkibidiFlushSound').mockImplementation(() => {});
    vi.spyOn(audio, 'playVictoryFanfare').mockImplementation(() => {});

    const layer = document.getElementById('battle-layer')!;
    const hud = document.getElementById('wave-hud-slot')!;
    const startBtn = document.getElementById('start-wave-btn')!;
    const onFlush = vi.fn();
    const onWaveComplete = vi.fn();

    const battle = initSkibidiBattle(layer, hud, startBtn, { onFlush, onWaveComplete });
    startBtn.click();

    expect(hud.hidden).toBe(false);
    expect(layer.querySelectorAll('.skibidi-target').length).toBe(1);

    // Flush the first spawned invader
    layer.querySelector<HTMLButtonElement>('.skibidi-target')?.click();
    expect(onFlush).toHaveBeenCalledTimes(1);
    expect(hud.textContent).toContain('1 derrotados');

    // Finish the 25-second wave
    vi.advanceTimersByTime(25500);
    expect(onWaveComplete).toHaveBeenCalledWith({ score: 1, bonusEnergy: 0 });
    expect(hud.textContent).toContain('¡Oleada completada!');

    battle.cleanup();
  });
});
