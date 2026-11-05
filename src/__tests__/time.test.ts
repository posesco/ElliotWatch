import { describe, expect, it } from 'vitest';
import { formatClockDisplay, getTimeByZone } from '../time';

describe('getTimeByZone', () => {
  it('calculates America/Bogota time (UTC-5 year-round)', () => {
    // 2026-01-15T15:30:45.123Z -> 10:30:45.123 in Bogotá (UTC-5)
    const instant = new Date('2026-01-15T15:30:45.123Z');
    const zoned = getTimeByZone('America/Bogota', instant);

    expect(zoned.hours24).toBe(10);
    expect(zoned.minutes).toBe(30);
    expect(zoned.seconds).toBe(45);
    expect(zoned.ms).toBe(123);
    expect(zoned.timezone).toBe('America/Bogota');
  });

  it('calculates Europe/Madrid winter time (CET, UTC+1)', () => {
    // 2026-01-15T15:30:45.000Z -> 16:30:45 in Madrid (UTC+1)
    const instant = new Date('2026-01-15T15:30:45.000Z');
    const zoned = getTimeByZone('Europe/Madrid', instant);

    expect(zoned.hours24).toBe(16);
    expect(zoned.minutes).toBe(30);
    expect(zoned.seconds).toBe(45);
  });

  it('calculates Europe/Madrid summer time (CEST, UTC+2)', () => {
    // 2026-07-15T15:30:45.000Z -> 17:30:45 in Madrid (UTC+2)
    const instant = new Date('2026-07-15T15:30:45.000Z');
    const zoned = getTimeByZone('Europe/Madrid', instant);

    expect(zoned.hours24).toBe(17);
    expect(zoned.minutes).toBe(30);
    expect(zoned.seconds).toBe(45);
  });

  it('normalizes midnight to hours24 = 0 (never 24)', () => {
    // 2026-01-15T05:00:00.000Z -> 00:00:00 in Bogotá (UTC-5)
    const instant = new Date('2026-01-15T05:00:00.000Z');
    const zoned = getTimeByZone('America/Bogota', instant);

    expect(zoned.hours24).toBe(0);
    expect(zoned.minutes).toBe(0);
    expect(zoned.seconds).toBe(0);
  });
});

describe('formatClockDisplay', () => {
  it('formats midnight (00:05:09) as 12:05 AM, asleep, and lunar icon', () => {
    const instant = new Date('2026-01-15T05:05:09.000Z'); // 00:05:09 in Bogotá
    const zoned = getTimeByZone('America/Bogota', instant);
    const display = formatClockDisplay(zoned);

    expect(display.hours12).toBe(12);
    expect(display.hours).toBe('12');
    expect(display.minutes).toBe('05');
    expect(display.seconds).toBe('09');
    expect(display.ampm).toBe('AM');
    expect(display.isAwake).toBe(false);
    expect(display.isSolar).toBe(false);
    expect(display.icon).toBe('🌙');
  });

  it('marks 06:00 as awake and solar', () => {
    const instant = new Date('2026-01-15T11:00:00.000Z'); // 06:00 in Bogotá
    const display = formatClockDisplay(getTimeByZone('America/Bogota', instant));

    expect(display.hours).toBe('06');
    expect(display.ampm).toBe('AM');
    expect(display.isAwake).toBe(true);
    expect(display.isSolar).toBe(true);
    expect(display.icon).toBe('☀️');
  });

  it('formats noon (12:00) as 12:00 PM, awake, and solar', () => {
    const instant = new Date('2026-01-15T17:00:00.000Z'); // 12:00 in Bogotá
    const display = formatClockDisplay(getTimeByZone('America/Bogota', instant));

    expect(display.hours12).toBe(12);
    expect(display.hours).toBe('12');
    expect(display.ampm).toBe('PM');
    expect(display.isAwake).toBe(true);
    expect(display.isSolar).toBe(true);
    expect(display.icon).toBe('☀️');
  });

  it('marks evening (19:30) as awake but lunar icon (18:00-20:59)', () => {
    const instant = new Date('2026-01-16T00:30:00.000Z'); // 19:30 in Bogotá
    const display = formatClockDisplay(getTimeByZone('America/Bogota', instant));

    expect(display.hours).toBe('07');
    expect(display.minutes).toBe('30');
    expect(display.ampm).toBe('PM');
    expect(display.isAwake).toBe(true);
    expect(display.isSolar).toBe(false);
    expect(display.icon).toBe('🌙');
  });

  it('marks 21:00 onwards as asleep and lunar icon', () => {
    const instant = new Date('2026-01-16T02:00:00.000Z'); // 21:00 in Bogotá
    const display = formatClockDisplay(getTimeByZone('America/Bogota', instant));

    expect(display.hours).toBe('09');
    expect(display.ampm).toBe('PM');
    expect(display.isAwake).toBe(false);
    expect(display.isSolar).toBe(false);
    expect(display.icon).toBe('🌙');
    expect(display.formattedDate.length).toBeGreaterThan(5);
    expect(display.formattedDate[0]).toBe(display.formattedDate[0]?.toUpperCase());
  });
});
