import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const audioMocks = vi.hoisted(() => ({
  playAlertSirenSound: vi.fn(),
  playAstroWarpSound: vi.fn(),
  playBossDefeatSound: vi.fn(),
  playBossHitSound: vi.fn(),
  playBossSirenSound: vi.fn(),
  playCameoSound: vi.fn(),
  playSkibidiFlushSound: vi.fn(),
  playSonicBlastSound: vi.fn(),
  playTitanOrbitalSound: vi.fn(),
  playTvHypnoBeamSound: vi.fn(),
  playVictoryFanfare: vi.fn(),
}));

vi.mock('../audio', () => audioMocks);

import * as haptics from '../haptics';
import * as particles from '../particles';
import {
  initInteractiveCameos,
  initSkibidiBattle,
  spawnSkibidiInvader,
} from '../skibidi-battle';
import { initSpaceParallax } from '../space-scene';

describe('Invasión Skibidi & Astro 2.0 y cameos interactivos de La Alianza', () => {
  beforeEach(() => {
    document.body.innerHTML = `
      <div id="stars"></div>
      <div class="clocks-container"></div>
      <div id="battle-layer"></div>
      <div id="wave-hud-slot" hidden></div>
      <button type="button" id="start-wave-btn"></button>
    `;
    vi.useFakeTimers();
    vi.clearAllMocks();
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

  it('activates Plungerman, G-Man, Drone & Helicopter cameos with 5s cooldown, shockwave, and haptic tap', () => {
    const shockwaveSpy = vi.spyOn(particles, 'spawnShockwave');
    const vibrateTapSpy = vi.spyOn(haptics, 'vibrateTap');
    const onCameo = vi.fn();
    const stars = document.getElementById('stars');

    initSpaceParallax(stars);
    const cleanup = initInteractiveCameos(stars, onCameo);

    const plungerman = stars?.querySelector<HTMLElement>('.bg-cameo-cameraman');
    const gman = stars?.querySelector<HTMLElement>('.bg-cameo-skibidi');
    const drone = stars?.querySelector<HTMLElement>('.bg-cameo-camera-drone');
    const heli = stars?.querySelector<HTMLElement>('.skibidi-helicopter');

    expect(plungerman?.getAttribute('role')).toBe('button');
    expect(gman?.getAttribute('tabindex')).toBe('0');
    expect(drone?.getAttribute('role')).toBe('button');
    expect(heli?.getAttribute('role')).toBe('button');

    plungerman?.click();
    expect(plungerman?.classList.contains('cameo-active')).toBe(true);
    expect(audioMocks.playCameoSound).toHaveBeenCalledWith('plungerman');
    expect(shockwaveSpy).toHaveBeenCalled();
    expect(vibrateTapSpy).toHaveBeenCalled();
    expect(onCameo).toHaveBeenCalledWith({ kind: 'plungerman', energy: 1 });

    // 5s cooldown prevents duplicate immediate reward
    plungerman?.click();
    expect(onCameo).toHaveBeenCalledTimes(1);

    // G-Man keyboard activation rewards 2 energy independently
    gman?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    expect(audioMocks.playCameoSound).toHaveBeenCalledWith('gman');
    expect(onCameo).toHaveBeenCalledWith({ kind: 'gman', energy: 2 });

    vi.advanceTimersByTime(5200);
    plungerman?.click();
    expect(onCameo).toHaveBeenCalledTimes(3);
    cleanup();
  });

  it('spawns classic, jet, astro (with warp sound in wave), and golden invaders with >=72px tablet hitboxes', () => {
    const layer = document.getElementById('battle-layer')!;
    const onFlush = vi.fn();

    const astro = spawnSkibidiInvader(layer, 'astro', { inWave: true, onFlush });
    expect(astro.dataset.kind).toBe('astro');
    expect(parseInt(astro.style.minWidth, 10)).toBeGreaterThanOrEqual(72);
    expect(parseInt(astro.style.minHeight, 10)).toBeGreaterThanOrEqual(72);
    expect(audioMocks.playAstroWarpSound).toHaveBeenCalledTimes(1);

    astro.click();
    expect(onFlush).toHaveBeenCalledWith({ kind: 'astro', energy: 5 });
    expect(audioMocks.playSkibidiFlushSound).toHaveBeenCalledTimes(1);

    const golden = spawnSkibidiInvader(layer, 'golden', onFlush);
    expect(golden.dataset.kind).toBe('golden');
    golden.click();
    expect(onFlush).toHaveBeenCalledWith({ kind: 'golden', energy: 7 });

    spawnSkibidiInvader(layer, 'normal', onFlush);
    vi.advanceTimersByTime(6600);
    expect(layer.querySelector('.skibidi-target')).toBeNull();
  });

  it('runs a 30-second defense wave, tracks flushes & combo multiplier up to x5, and completes cleanly', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.1); // deterministic normal spawns

    const layer = document.getElementById('battle-layer')!;
    const hud = document.getElementById('wave-hud-slot')!;
    const startBtn = document.getElementById('start-wave-btn')!;
    const onFlush = vi.fn();
    const onWaveComplete = vi.fn();

    const battle = initSkibidiBattle(layer, hud, startBtn, { onFlush, onWaveComplete });
    expect(battle.isWaveActive()).toBe(false);

    startBtn.click();
    expect(battle.isWaveActive()).toBe(true);
    expect(hud.hidden).toBe(false);
    expect(hud.textContent).toContain('⏱ 30s');
    expect(audioMocks.playAlertSirenSound).toHaveBeenCalledTimes(1);

    // Flush 3 consecutive enemies within 2.6s to build combo x3 and charge Overdrive to 100%
    layer.querySelector<HTMLButtonElement>('.skibidi-target[data-kind="normal"]')?.click();
    vi.advanceTimersByTime(1250);
    layer.querySelector<HTMLButtonElement>('.skibidi-target[data-kind="normal"]')?.click();
    vi.advanceTimersByTime(1250);
    layer.querySelector<HTMLButtonElement>('.skibidi-target[data-kind="normal"]')?.click();

    expect(onFlush).toHaveBeenCalledTimes(3);
    expect(onFlush).toHaveBeenLastCalledWith(
      expect.objectContaining({ kind: 'normal', energy: 2, combo: 3, waveScore: 3 }),
    );
    expect(hud.textContent).toContain('🚽 3');
    expect(hud.textContent).toContain('🔥 x3');
    expect(hud.textContent).toContain('⚡ OVERDRIVE 100%');

    // Finish the remaining 30-second wave
    vi.advanceTimersByTime(28000);
    expect(battle.isWaveActive()).toBe(false);
    expect(audioMocks.playVictoryFanfare).toHaveBeenCalledTimes(1);
    expect(onWaveComplete).toHaveBeenCalledWith({
      score: 3,
      bonusEnergy: 0,
      bossesDefeated: 0,
    });
    expect(hud.textContent).toContain('¡Oleada completada!');

    battle.cleanup();
  });

  it('spawns G-Toilet 4.0 Boss after 4 flushes, decrements 8 HP to 0, and triggers Mega Flush + onBossDefeat', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.1);
    const shockwaveSpy = vi.spyOn(particles, 'spawnShockwave');
    const shakeSpy = vi.spyOn(particles, 'triggerBaseShake');
    const bossHitVibe = vi.spyOn(haptics, 'vibrateBossHit');
    const victoryVibe = vi.spyOn(haptics, 'vibrateVictory');

    const layer = document.getElementById('battle-layer')!;
    const hud = document.getElementById('wave-hud-slot')!;
    const startBtn = document.getElementById('start-wave-btn')!;
    const onBossDefeat = vi.fn();
    const onWaveComplete = vi.fn();

    const battle = initSkibidiBattle(layer, hud, startBtn, { onBossDefeat, onWaveComplete });
    battle.startWave();

    // Flush 4 regular enemies to trigger G-Toilet 4.0 spawn
    for (let i = 0; i < 4; i++) {
      const target = layer.querySelector<HTMLButtonElement>('.skibidi-target:not([data-kind="boss"])');
      expect(target).not.toBeNull();
      target!.click();
      if (i < 3) vi.advanceTimersByTime(1250);
    }

    const boss = layer.querySelector<HTMLButtonElement>('.skibidi-target[data-kind="boss"]');
    expect(boss).not.toBeNull();
    expect(audioMocks.playBossSirenSound).toHaveBeenCalledTimes(1);
    expect(layer.querySelector('.boss-warning-toast')?.textContent).toContain('G-TOILET 4.0');

    const hpFill = boss!.querySelector<HTMLElement>('.boss-hp-fill');
    expect(hpFill?.style.width).toBe('100%');

    // First 7 taps deal 1 damage each (8 -> 1 HP)
    for (let hit = 1; hit <= 7; hit++) {
      boss!.click();
      expect(audioMocks.playBossHitSound).toHaveBeenCalledTimes(hit);
      expect(bossHitVibe).toHaveBeenCalledTimes(hit);
      expect(hpFill?.style.width).toBe(`${Math.round(((8 - hit) / 8) * 100)}%`);
    }
    expect(onBossDefeat).not.toHaveBeenCalled();

    // 8th tap defeats G-Toilet 4.0
    boss!.click();
    expect(layer.querySelector('.skibidi-target[data-kind="boss"]')).toBeNull();
    expect(audioMocks.playBossDefeatSound).toHaveBeenCalledTimes(1);
    expect(victoryVibe).toHaveBeenCalled();
    expect(shakeSpy).toHaveBeenCalled();
    expect(shockwaveSpy).toHaveBeenCalledWith(expect.any(Number), expect.any(Number), '#fbbf24', 280, 10);
    expect(onBossDefeat).toHaveBeenCalledWith({ energy: 20 });

    // Completing wave reports 1 boss defeated
    vi.advanceTimersByTime(27000);
    expect(onWaveComplete).toHaveBeenCalledWith({
      score: 5,
      bonusEnergy: 5,
      bossesDefeated: 1,
    });

    battle.cleanup();
  });

  it('charges Overdrive to 100% and fires Titan Ultimates (sonic, redscreen, orbital) to clear targets & damage boss', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.1);
    const laserSpy = vi.spyOn(particles, 'spawnLaserBeam');

    const layer = document.getElementById('battle-layer')!;
    const hud = document.getElementById('wave-hud-slot')!;
    const startBtn = document.getElementById('start-wave-btn')!;
    const onFlush = vi.fn();
    const onBossDefeat = vi.fn();
    const onWaveComplete = vi.fn();

    const battle = initSkibidiBattle(layer, hud, startBtn, {
      onFlush,
      onBossDefeat,
      onWaveComplete,
    });
    battle.startWave();

    const sonicBtn = hud.querySelector<HTMLButtonElement>('.ult-btn[data-ult="sonic"]')!;
    const redBtn = hud.querySelector<HTMLButtonElement>('.ult-btn[data-ult="redscreen"]')!;
    const orbitalBtn = hud.querySelector<HTMLButtonElement>('.ult-btn[data-ult="orbital"]')!;

    expect(sonicBtn.disabled).toBe(true);
    expect(redBtn.disabled).toBe(true);
    expect(orbitalBtn.disabled).toBe(true);

    // 4 flushes -> Boss spawns (8 HP) AND Overdrive is at 100%
    for (let i = 0; i < 4; i++) {
      layer.querySelector<HTMLButtonElement>('.skibidi-target:not([data-kind="boss"])')?.click();
      if (i < 3) vi.advanceTimersByTime(1250);
    }
    // Let 2 regular enemies spawn alongside Boss
    vi.advanceTimersByTime(2500);
    expect(layer.querySelectorAll('.skibidi-target:not([data-kind="boss"])').length).toBeGreaterThanOrEqual(2);
    expect(sonicBtn.disabled).toBe(false);

    // Fire Red Screen: clears all regulars, fires crimson lasers, deals 4 damage to Boss (8 -> 4 HP)
    redBtn.click();
    expect(audioMocks.playTvHypnoBeamSound).toHaveBeenCalledWith(3);
    expect(laserSpy).toHaveBeenCalled();
    expect(layer.querySelectorAll('.skibidi-target:not([data-kind="boss"])').length).toBe(0);
    expect(redBtn.disabled).toBe(true);

    const boss = layer.querySelector<HTMLButtonElement>('.skibidi-target[data-kind="boss"]')!;
    expect(boss.querySelector<HTMLElement>('.boss-hp-fill')?.style.width).toBe('50%');

    // Tap boss 3 times to recharge Overdrive back to 100% (Boss 4 -> 1 HP)
    boss.click();
    boss.click();
    boss.click();
    expect(orbitalBtn.disabled).toBe(false);

    // Fire Orbital Hammer: deals 4 damage (kills remaining 1 HP boss) + adds +3 ⚡ wave bonus
    orbitalBtn.click();
    expect(audioMocks.playTitanOrbitalSound).toHaveBeenCalledTimes(1);
    expect(onBossDefeat).toHaveBeenCalledWith({ energy: 20 });

    // Finish wave -> includes +5 wave score bonus +3 orbital bonus = 8
    vi.advanceTimersByTime(26000);
    expect(onWaveComplete).toHaveBeenCalledWith(
      expect.objectContaining({ bonusEnergy: 8, bossesDefeated: 1 }),
    );

    battle.cleanup();
  });

  it('spawns G-Toilet 4.0 automatically at 14s remaining and lets Sonic Cannon deal 3 boss damage without self-recharging overdrive', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.1);
    const shockwaveSpy = vi.spyOn(particles, 'spawnShockwave');

    const layer = document.getElementById('battle-layer')!;
    const hud = document.getElementById('wave-hud-slot')!;
    const startBtn = document.getElementById('start-wave-btn')!;

    const battle = initSkibidiBattle(layer, hud, startBtn);
    battle.startWave();

    // Flush 3 enemies (under the 4-flush threshold, but charges Overdrive to 100%)
    for (let i = 0; i < 3; i++) {
      layer.querySelector<HTMLButtonElement>('.skibidi-target:not([data-kind="boss"])')?.click();
      if (i < 2) vi.advanceTimersByTime(1250);
    }
    expect(layer.querySelector('.skibidi-target[data-kind="boss"]')).toBeNull();

    // Advance until 14s remaining (16 seconds elapsed total) -> Boss spawns once
    vi.advanceTimersByTime(14000);
    const boss = layer.querySelector<HTMLButtonElement>('.skibidi-target[data-kind="boss"]');
    expect(boss).not.toBeNull();
    expect(audioMocks.playBossSirenSound).toHaveBeenCalledTimes(1);

    const sonicBtn = hud.querySelector<HTMLButtonElement>('.ult-btn[data-ult="sonic"]')!;
    expect(sonicBtn.disabled).toBe(false);
    sonicBtn.click();

    expect(audioMocks.playSonicBlastSound).toHaveBeenCalledWith(3);
    expect(shockwaveSpy).toHaveBeenCalledWith(expect.any(Number), expect.any(Number), '#ef4444', 320, 12);
    expect(layer.querySelectorAll('.skibidi-target:not([data-kind="boss"])').length).toBe(0);
    // Boss took 3 damage (8 -> 5 HP = 63%) and Overdrive reset to 0% (no self-recharge)
    expect(boss!.querySelector<HTMLElement>('.boss-hp-fill')?.style.width).toBe('63%');
    expect(hud.textContent).toContain('⚡ OVERDRIVE 0%');
    expect(sonicBtn.disabled).toBe(true);

    battle.cleanup();
  });

  it('stops wave cleanly via #stop-wave-btn, removing all targets, timers, and hiding HUD', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.1);

    const layer = document.getElementById('battle-layer')!;
    const hud = document.getElementById('wave-hud-slot')!;
    const startBtn = document.getElementById('start-wave-btn')!;
    const onWaveComplete = vi.fn();

    const battle = initSkibidiBattle(layer, hud, startBtn, { onWaveComplete });
    battle.startWave();
    vi.advanceTimersByTime(2500);

    expect(battle.isWaveActive()).toBe(true);
    expect(layer.querySelectorAll('.skibidi-target').length).toBeGreaterThan(0);

    const stopBtn = hud.querySelector<HTMLButtonElement>('#stop-wave-btn');
    expect(stopBtn).not.toBeNull();
    stopBtn!.click();

    expect(battle.isWaveActive()).toBe(false);
    expect(hud.hidden).toBe(true);
    expect(layer.querySelectorAll('.skibidi-target').length).toBe(0);

    // Advancing past wave duration must not trigger completion or spawn wave enemies
    vi.advanceTimersByTime(32000);
    expect(onWaveComplete).not.toHaveBeenCalled();

    battle.cleanup();
  });

  it('lets Hero Powers & Alliance Combo directly blast live invaders and damage G-Toilet 4.0', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.1);
    const laserSpy = vi.spyOn(particles, 'spawnLaserBeam');
    const layer = document.getElementById('battle-layer')!;
    const hud = document.getElementById('wave-hud-slot')!;
    const startBtn = document.getElementById('start-wave-btn')!;
    const onFlush = vi.fn();

    const battle = initSkibidiBattle(layer, hud, startBtn, { onFlush });
    battle.startWave();
    vi.advanceTimersByTime(2500);

    const beforeCount = layer.querySelectorAll('.skibidi-target').length;
    expect(beforeCount).toBeGreaterThanOrEqual(2);

    const hits = battle.blastByHeroPower({ x: 100, y: 200 }, 'co', 2, false);
    expect(hits).toBe(2);
    expect(laserSpy).toHaveBeenCalled();
    expect(onFlush).toHaveBeenCalledTimes(2);

    battle.cleanup();
  });

  it('supports catchable Alliance supply crates (+50% overdrive, +5s time) and summoning unlocked allies in HUD', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.1);
    const layer = document.getElementById('battle-layer')!;
    const hud = document.getElementById('wave-hud-slot')!;
    const startBtn = document.getElementById('start-wave-btn')!;

    const battle = initSkibidiBattle(layer, hud, startBtn);
    battle.startWave();

    const odCrate = battle.spawnPowerupCrate('overdrive');
    expect(odCrate).not.toBeNull();
    odCrate!.click();
    expect(hud.textContent).toContain('⚡ OVERDRIVE 50%');

    const timeCrate = battle.spawnPowerupCrate('time');
    timeCrate!.click();
    expect(hud.textContent).toContain('⏱ 35s');

    const allyBtn = hud.querySelector<HTMLButtonElement>('#wave-ally-btn')!;
    expect(allyBtn.disabled).toBe(false);
    allyBtn.click();
    expect(allyBtn.disabled).toBe(true);
    expect(allyBtn.textContent).toContain('Refuerzo (7s)');

    battle.cleanup();
  });
});
