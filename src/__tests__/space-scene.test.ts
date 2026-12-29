import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as audio from '../audio';
import {
  formatHoursDifference,
  formatHoursDifferenceLabel,
  getHoursDifference,
  initRocketBridge,
  initSpaceParallax,
  updateRocketBridgeTimeDiff,
} from '../space-scene';
import type { ZonedTime } from '../types';

function makeZonedTime(hours24: number, minutes = 0, timezone = 'America/Bogota'): ZonedTime {
  return {
    hours24,
    minutes,
    seconds: 0,
    ms: 0,
    dayOfWeek: 3,
    date: new Date('2026-01-14T12:00:00Z'),
    timezone,
  };
}

describe('space-scene — time difference helpers', () => {
  it('calculates +6 h in winter daytime (Bogotá 07:00 vs Madrid 13:00)', () => {
    const co = makeZonedTime(7, 0, 'America/Bogota');
    const es = makeZonedTime(13, 0, 'Europe/Madrid');

    expect(getHoursDifference(co, es)).toBe(6);
    expect(formatHoursDifference(co, es)).toBe('+6 h');
    expect(formatHoursDifferenceLabel(co, es)).toBe('6 horas de diferencia');
  });

  it('calculates +7 h in European summer time (Bogotá 07:00 vs Madrid 14:00)', () => {
    const co = makeZonedTime(7, 0, 'America/Bogota');
    const es = makeZonedTime(14, 0, 'Europe/Madrid');

    expect(getHoursDifference(co, es)).toBe(7);
    expect(formatHoursDifference(co, es)).toBe('+7 h');
    expect(formatHoursDifferenceLabel(co, es)).toBe('7 horas de diferencia');
  });

  it('handles midnight wrap-around when Madrid is already on the next calendar day', () => {
    const coWinterNight = makeZonedTime(20, 30, 'America/Bogota');
    const esWinterNextDay = makeZonedTime(2, 30, 'Europe/Madrid');
    expect(formatHoursDifference(coWinterNight, esWinterNextDay)).toBe('+6 h');

    const coSummerNight = makeZonedTime(21, 15, 'America/Bogota');
    const esSummerNextDay = makeZonedTime(4, 15, 'Europe/Madrid');
    expect(formatHoursDifference(coSummerNight, esSummerNextDay)).toBe('+7 h');
  });
});

describe('space-scene — initSpaceParallax & initRocketBridge', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    document.body.innerHTML = '';
    document.documentElement.style.removeProperty('--parallax-x');
    document.documentElement.style.removeProperty('--parallax-y');
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('renders Alliance Base backdrop, speaker tower, and CRT monitor bank in sceneContainer and updates parallax CSS variables on pointermove', () => {
    const scene = document.createElement('div');
    scene.id = 'stars';
    document.body.appendChild(scene);

    Object.defineProperty(window, 'innerWidth', { value: 1000, configurable: true });
    Object.defineProperty(window, 'innerHeight', { value: 800, configurable: true });

    const cleanup = initSpaceParallax(scene);

    expect(scene.querySelector('.space-backdrop-layer')).not.toBeNull();
    expect(scene.querySelector('.alliance-hq-bg')).not.toBeNull();
    expect(scene.querySelectorAll('.nebula-orb').length).toBe(3);
    expect(scene.querySelectorAll('.city-searchlight').length).toBe(2);
    expect(scene.querySelector('.skibidi-helicopter svg')).not.toBeNull();
    expect(scene.querySelector('.alliance-cctv-cam svg')).not.toBeNull();
    expect(scene.querySelector('.rig-speaker-tower svg')).not.toBeNull();
    expect(scene.querySelector('.rig-crt-bank svg')).not.toBeNull();
    expect(scene.querySelector('.bg-cameo-cameraman svg')).not.toBeNull();
    expect(scene.querySelector('.bg-cameo-skibidi svg')).not.toBeNull();
    expect(scene.querySelector('.bg-cameo-camera-drone svg')).not.toBeNull();

    window.dispatchEvent(
      new MouseEvent('pointermove', {
        clientX: 750,
        clientY: 200,
      }),
    );

    expect(document.documentElement.style.getPropertyValue('--parallax-x')).toBe('0.500');
    expect(document.documentElement.style.getPropertyValue('--parallax-y')).toBe('-0.500');

    cleanup();
  });

  it('renders the Colombia-Spain TV Man teleport portal, updates time diff, and triggers portal surge on click', () => {
    const soundSpy = vi.spyOn(audio, 'playRocketBoostSound').mockImplementation(() => {});
    const bridge = document.createElement('div');
    bridge.id = 'space-bridge';
    document.body.appendChild(bridge);

    initRocketBridge(bridge);

    const portal = bridge.querySelector('.bridge-rocket');
    const boostBtn = bridge.querySelector<HTMLButtonElement>('#rocket-boost-btn');
    const badge = bridge.querySelector('#bridge-diff-badge');
    const label = bridge.querySelector('#bridge-diff-label');
    const toast = bridge.querySelector('#rocket-trail-toast');

    expect(portal).not.toBeNull();
    expect(boostBtn).not.toBeNull();
    expect(badge?.textContent).toBe('+6 h');
    expect(label?.textContent).toBe('6 horas de diferencia');

    // Update to summer time (+7 h)
    updateRocketBridgeTimeDiff(
      makeZonedTime(9, 0, 'America/Bogota'),
      makeZonedTime(16, 0, 'Europe/Madrid'),
    );
    expect(badge?.textContent).toBe('+7 h');
    expect(label?.textContent).toBe('7 horas de diferencia');

    // Trigger teleport portal wave
    boostBtn?.click();

    expect(bridge.classList.contains('is-boosting')).toBe(true);
    expect(portal?.classList.contains('rocket-boost')).toBe(true);
    expect(toast?.textContent).toContain('¡Teletransportando onda de cariño!');
    expect(soundSpy).toHaveBeenCalledTimes(1);

    vi.advanceTimersByTime(1500);
    expect(bridge.classList.contains('is-boosting')).toBe(false);
    expect(portal?.classList.contains('rocket-boost')).toBe(false);
  });

  it('supports portal payload selection, direction flip, and delivery callback', () => {
    vi.spyOn(audio, 'playRocketBoostSound').mockImplementation(() => {});
    const onPortalDelivered = vi.fn();
    const bridge = document.createElement('div');
    bridge.id = 'space-bridge';
    document.body.appendChild(bridge);

    initRocketBridge(bridge, { onPortalDelivered });

    bridge.querySelector<HTMLButtonElement>('#bridge-direction-btn')?.click();
    expect(bridge.classList.contains('direction-es-to-co')).toBe(true);

    bridge.querySelector<HTMLButtonElement>('.portal-payload-btn[data-payload="plunger"]')?.click();
    bridge.querySelector<HTMLButtonElement>('#rocket-boost-btn')?.click();

    vi.advanceTimersByTime(700);
    expect(onPortalDelivered).toHaveBeenCalledWith({
      kind: 'plunger',
      from: 'es',
      to: 'co',
    });
  });
});
