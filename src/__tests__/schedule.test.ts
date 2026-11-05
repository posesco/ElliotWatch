import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  DEFAULT_SCHEDULE,
  getCurrentActivity,
  isMinuteInRange,
  loadSchedule,
  matchesDayFilter,
  parseTimeToMinutes,
} from '../schedule';
import { formatClockDisplay, getTimeByZone } from '../time';

describe('schedule helpers', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('converts HH:MM strings to minutes since midnight', () => {
    expect(parseTimeToMinutes('00:00')).toBe(0);
    expect(parseTimeToMinutes('07:30')).toBe(450);
    expect(parseTimeToMinutes('21:00')).toBe(1260);
  });

  it('handles normal and overnight minute ranges', () => {
    // Normal range 08:00 (480) to 13:00 (780)
    expect(isMinuteInRange(600, 480, 780)).toBe(true);
    expect(isMinuteInRange(780, 480, 780)).toBe(false);

    // Overnight range 21:00 (1260) to 07:00 (420)
    expect(isMinuteInRange(1350, 1260, 420)).toBe(true); // 22:30
    expect(isMinuteInRange(390, 1260, 420)).toBe(true); // 06:30
    expect(isMinuteInRange(420, 1260, 420)).toBe(false); // 07:00
  });

  it('matches day filters accurately (0=Sun, 6=Sat)', () => {
    expect(matchesDayFilter('all', 0)).toBe(true);
    expect(matchesDayFilter('all', 3)).toBe(true);
    expect(matchesDayFilter('weekdays', 1)).toBe(true);
    expect(matchesDayFilter('weekdays', 5)).toBe(true);
    expect(matchesDayFilter('weekdays', 6)).toBe(false);
    expect(matchesDayFilter('weekend', 0)).toBe(true);
    expect(matchesDayFilter('weekend', 6)).toBe(true);
    expect(matchesDayFilter('weekend', 2)).toBe(false);
  });

  it('loads schedule via fetch and falls back to DEFAULT_SCHEDULE on error', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce({
      ok: true,
      json: async () => DEFAULT_SCHEDULE,
    } as Response);

    const loaded = await loadSchedule();
    expect(loaded).toEqual(DEFAULT_SCHEDULE);

    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    vi.spyOn(globalThis, 'fetch').mockRejectedValueOnce(new Error('Network offline'));
    const fallback = await loadSchedule();
    expect(fallback).toEqual(DEFAULT_SCHEDULE);
  });
});

describe('getCurrentActivity — Papá (es)', () => {
  it('returns Durmiendo (isAsleep: true) at 22:30 and at 06:30 AM', () => {
    const night = getCurrentActivity(DEFAULT_SCHEDULE, 'es', {
      hours24: 22,
      minutes: 30,
      dayOfWeek: 2,
    });
    expect(night.label).toBe('Durmiendo');
    expect(night.icon).toBe('😴');
    expect(night.isAsleep).toBe(true);

    const earlyMorning = getCurrentActivity(DEFAULT_SCHEDULE, 'es', {
      hours24: 6,
      minutes: 30,
      dayOfWeek: 3,
    });
    expect(earlyMorning.label).toBe('Durmiendo');
    expect(earlyMorning.icon).toBe('😴');
    expect(earlyMorning.isAsleep).toBe(true);
  });

  it('returns Desayunando (isAsleep: false) at 07:30', () => {
    const act = getCurrentActivity(DEFAULT_SCHEDULE, 'es', {
      hours24: 7,
      minutes: 30,
      dayOfWeek: 3,
    });
    expect(act.label).toBe('Desayunando');
    expect(act.icon).toBe('☕');
    expect(act.isAsleep).toBe(false);
  });

  it('distinguishes Wednesday 10:00 (Trabajando 💻) vs Saturday 10:00 (De paseo y jugando 🚀)', () => {
    const wed = getCurrentActivity(DEFAULT_SCHEDULE, 'es', {
      hours24: 10,
      minutes: 0,
      dayOfWeek: 3, // Wednesday
    });
    expect(wed.label).toBe('Trabajando');
    expect(wed.icon).toBe('💻');
    expect(wed.isAsleep).toBe(false);

    const sat = getCurrentActivity(DEFAULT_SCHEDULE, 'es', {
      hours24: 10,
      minutes: 0,
      dayOfWeek: 6, // Saturday
    });
    expect(sat.label).toBe('De paseo y jugando');
    expect(sat.icon).toBe('🚀');
    expect(sat.isAsleep).toBe(false);
  });

  it('returns Comiendo 🍽️ at 13:30', () => {
    const act = getCurrentActivity(DEFAULT_SCHEDULE, 'es', {
      hours24: 13,
      minutes: 30,
      dayOfWeek: 4,
    });
    expect(act.label).toBe('Comiendo');
    expect(act.icon).toBe('🍽️');
    expect(act.isAsleep).toBe(false);
  });

  it('distinguishes Thursday 15:30 (Trabajando 💻) vs Sunday 15:30 (Tiempo libre 🎮)', () => {
    const thu = getCurrentActivity(DEFAULT_SCHEDULE, 'es', {
      hours24: 15,
      minutes: 30,
      dayOfWeek: 4, // Thursday
    });
    expect(thu.label).toBe('Trabajando');
    expect(thu.icon).toBe('💻');

    const sun = getCurrentActivity(DEFAULT_SCHEDULE, 'es', {
      hours24: 15,
      minutes: 30,
      dayOfWeek: 0, // Sunday
    });
    expect(sun.label).toBe('Tiempo libre');
    expect(sun.icon).toBe('🎮');
  });

  it('returns Tiempo libre 🌟 at 18:30', () => {
    const act = getCurrentActivity(DEFAULT_SCHEDULE, 'es', {
      hours24: 18,
      minutes: 30,
      dayOfWeek: 5,
    });
    expect(act.label).toBe('Tiempo libre');
    expect(act.icon).toBe('🌟');
    expect(act.isAsleep).toBe(false);
  });
});

describe('getCurrentActivity — Elliot (co)', () => {
  it('returns Durmiendo (isAsleep: true) at 21:15 and at 05:45', () => {
    const night = getCurrentActivity(DEFAULT_SCHEDULE, 'co', {
      hours24: 21,
      minutes: 15,
      dayOfWeek: 1,
    });
    expect(night.label).toBe('Durmiendo');
    expect(night.icon).toBe('😴');
    expect(night.isAsleep).toBe(true);

    const dawn = getCurrentActivity(DEFAULT_SCHEDULE, 'co', {
      hours24: 5,
      minutes: 45,
      dayOfWeek: 2,
    });
    expect(dawn.label).toBe('Durmiendo');
    expect(dawn.icon).toBe('😴');
    expect(dawn.isAsleep).toBe(true);
  });

  it('returns Desayunando (isAsleep: false) at 06:30 when Elliot is already awake', () => {
    const act = getCurrentActivity(DEFAULT_SCHEDULE, 'co', {
      hours24: 6,
      minutes: 30,
      dayOfWeek: 2,
    });
    expect(act.label).toBe('Desayunando');
    expect(act.icon).toBe('🥣');
    expect(act.isAsleep).toBe(false);
  });

  it('distinguishes Tuesday 09:00 (En el cole estudiando 📚) vs Saturday 09:00 (Jugando 🚀)', () => {
    const tue = getCurrentActivity(DEFAULT_SCHEDULE, 'co', {
      hours24: 9,
      minutes: 0,
      dayOfWeek: 2, // Tuesday
    });
    expect(tue.label).toBe('En el cole estudiando');
    expect(tue.icon).toBe('📚');

    const sat = getCurrentActivity(DEFAULT_SCHEDULE, 'co', {
      hours24: 9,
      minutes: 0,
      dayOfWeek: 6, // Saturday
    });
    expect(sat.label).toBe('Jugando');
    expect(sat.icon).toBe('🚀');
  });

  it('returns Almorzando 🍽️ at 13:15', () => {
    const act = getCurrentActivity(DEFAULT_SCHEDULE, 'co', {
      hours24: 13,
      minutes: 15,
      dayOfWeek: 3,
    });
    expect(act.label).toBe('Almorzando');
    expect(act.icon).toBe('🍽️');
  });

  it('distinguishes Wednesday 16:00 (Jugando y haciendo tareas 🎨) vs Sunday 16:00 (Jugando y explorando 🎮)', () => {
    const wed = getCurrentActivity(DEFAULT_SCHEDULE, 'co', {
      hours24: 16,
      minutes: 0,
      dayOfWeek: 3, // Wednesday
    });
    expect(wed.label).toBe('Jugando y haciendo tareas');
    expect(wed.icon).toBe('🎨');

    const sun = getCurrentActivity(DEFAULT_SCHEDULE, 'co', {
      hours24: 16,
      minutes: 0,
      dayOfWeek: 0, // Sunday
    });
    expect(sun.label).toBe('Jugando y explorando');
    expect(sun.icon).toBe('🎮');
  });
});

describe('formatClockDisplay with schedule isAsleepOverride', () => {
  it('keeps Papá asleep at 06:30 in Madrid while Elliot is awake at 06:30 in Bogotá', () => {
    // 2026-01-15 (Thursday) 05:30 UTC -> 06:30 in Madrid (UTC+1)
    const madridZoned = getTimeByZone('Europe/Madrid', new Date('2026-01-15T05:30:00.000Z'));
    expect(madridZoned.dayOfWeek).toBe(4);
    const papaActivity = getCurrentActivity(DEFAULT_SCHEDULE, 'es', madridZoned);
    const papaDisplay = formatClockDisplay(madridZoned, papaActivity.isAsleep);
    expect(papaDisplay.isAwake).toBe(false);

    // 2026-01-15 (Thursday) 11:30 UTC -> 06:30 in Bogotá (UTC-5)
    const bogotaZoned = getTimeByZone('America/Bogota', new Date('2026-01-15T11:30:00.000Z'));
    expect(bogotaZoned.dayOfWeek).toBe(4);
    const elliotActivity = getCurrentActivity(DEFAULT_SCHEDULE, 'co', bogotaZoned);
    const elliotDisplay = formatClockDisplay(bogotaZoned, elliotActivity.isAsleep);
    expect(elliotDisplay.isAwake).toBe(true);
  });
});
