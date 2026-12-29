import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_SCHEDULE } from '../schedule';
import {
  compute24hOverlapMap,
  computeTogetherStatus,
  formatDurationMinutesEs,
  formatOffsetLabel,
  getEffectiveDate,
  getTimeOffsetMinutes,
  initTimeMachineBar,
  isTimeTraveling,
  resetTimeOffset,
  setTimeOffsetMinutes,
} from '../time-machine';

describe('Alliance time machine & together scanner', () => {
  beforeEach(() => {
    document.body.innerHTML = `
      <button type="button" id="toggle-time-machine-btn" aria-expanded="false"></button>
      <section id="time-machine-dock"></section>
    `;
    resetTimeOffset();
  });

  afterEach(() => {
    resetTimeOffset();
    vi.restoreAllMocks();
  });

  it('snaps offsets to 15-minute steps up to 24h and formats labels', () => {
    expect(setTimeOffsetMinutes(-15)).toBe(0);
    expect(isTimeTraveling()).toBe(false);
    expect(setTimeOffsetMinutes(20)).toBe(15);
    expect(getTimeOffsetMinutes()).toBe(15);
    expect(isTimeTraveling()).toBe(true);
    expect(setTimeOffsetMinutes(2000)).toBe(1440);
    expect(formatOffsetLabel(0)).toBe('En vivo ahora');
    expect(formatOffsetLabel(135)).toBe('⏳ Simulando +2 h 15 min');
    expect(formatDurationMinutesEs(45)).toBe('45 min');
  });

  it('computes effective date from current offset', () => {
    const base = new Date('2026-12-29T12:00:00.000Z');
    setTimeOffsetMinutes(180);
    expect(getEffectiveDate(base).toISOString()).toBe('2026-12-29T15:00:00.000Z');
  });

  it('calculates Alianza Activa remaining time and next meetup across midnight', () => {
    const both = computeTogetherStatus(
      DEFAULT_SCHEDULE,
      { hours24: 10, minutes: 0, dayOfWeek: 2 },
      { hours24: 16, minutes: 0, dayOfWeek: 2 },
    );
    expect(both.bothAwake).toBe(true);
    expect(both.minutesUntilChange).toBe(300);
    expect(both.badgeText).toBe('⚡ ¡Alianza Activa!');
    expect(both.detailText).toBe('Despiertos juntos · 5 h');

    const apart = computeTogetherStatus(
      DEFAULT_SCHEDULE,
      { hours24: 20, minutes: 0, dayOfWeek: 2 },
      { hours24: 2, minutes: 0, dayOfWeek: 3 },
    );
    expect(apart.bothAwake).toBe(false);
    expect(apart.minutesUntilChange).toBe(600);
    expect(apart.badgeText).toBe('🔋 Base en Recarga');
    expect(apart.detailText).toBe('Coinciden en 10 h');
  });

  it('wires toggle, presets, reset, and 3-base switcher controls', () => {
    const dock = document.getElementById('time-machine-dock');
    const toggleBtn = document.getElementById('toggle-time-machine-btn');
    const onTimeChange = vi.fn();
    const onBackdropChange = vi.fn();

    initTimeMachineBar(dock, {
      initialBackdrop: 'battleground',
      onTimeChange,
      onBackdropChange,
    });

    toggleBtn?.click();
    expect(dock?.hidden).toBe(false);

    dock?.querySelector<HTMLButtonElement>('.time-preset-btn[data-offset="360"]')?.click();
    expect(getTimeOffsetMinutes()).toBe(360);
    expect(onTimeChange).toHaveBeenCalledTimes(1);

    dock?.querySelector<HTMLButtonElement>('.base-switch-btn[data-backdrop="hq"]')?.click();
    expect(onBackdropChange).toHaveBeenCalledWith('hq');

    dock?.querySelector<HTMLButtonElement>('#time-machine-reset-btn')?.click();
    expect(getTimeOffsetMinutes()).toBe(0);
    expect(onTimeChange).toHaveBeenCalledTimes(2);
  });

  it('computes 24h Alliance overlap radar and jumps to next mutual awake hour', () => {
    const slots = compute24hOverlapMap(
      DEFAULT_SCHEDULE,
      { hours24: 20, minutes: 0, dayOfWeek: 2 },
      { hours24: 2, minutes: 0, dayOfWeek: 3 },
    );
    expect(slots).toHaveLength(24);
    expect(slots[0]?.bothAwake).toBe(false);
    expect(slots.some((s) => s.bothAwake)).toBe(true);

    const dock = document.getElementById('time-machine-dock');
    const toggleBtn = document.getElementById('toggle-time-machine-btn');
    const onTimeChange = vi.fn();

    initTimeMachineBar(dock, {
      initialBackdrop: 'battleground',
      onTimeChange,
      onBackdropChange: vi.fn(),
      getOverlapSlots: () => slots,
    });

    toggleBtn?.click();
    expect(dock?.querySelectorAll('.radar-hour-cell')).toHaveLength(24);

    dock?.querySelector<HTMLButtonElement>('#time-jump-together-btn')?.click();
    expect(getTimeOffsetMinutes()).toBeGreaterThan(0);
    expect(onTimeChange).toHaveBeenCalledTimes(1);
  });
});
