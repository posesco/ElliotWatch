import { describe, expect, it } from 'vitest';
import {
  calculateHandAngles,
  renderAnalogClockFace,
  updateAnalogClock,
} from '../analog-clock';

describe('calculateHandAngles', () => {
  it('calculates 0 degrees for all hands at 12:00:00.000', () => {
    const angles = calculateHandAngles({
      hours24: 12,
      minutes: 0,
      seconds: 0,
      ms: 0,
    });

    expect(angles).toEqual({
      hourAngle: 0,
      minuteAngle: 0,
      secondAngle: 0,
    });
  });

  it('calculates 90 degrees for the hour hand at 03:00:00.000', () => {
    const angles = calculateHandAngles({
      hours24: 3,
      minutes: 0,
      seconds: 0,
      ms: 0,
    });

    expect(angles).toEqual({
      hourAngle: 90,
      minuteAngle: 0,
      secondAngle: 0,
    });
  });

  it('calculates 195 degrees for hour hand (halfway between 6 and 7) and 180 for minute hand at 06:30:00.000', () => {
    const angles = calculateHandAngles({
      hours24: 6,
      minutes: 30,
      seconds: 0,
      ms: 0,
    });

    expect(angles).toEqual({
      hourAngle: 195,
      minuteAngle: 180,
      secondAngle: 0,
    });
  });

  it('calculates exact fractional angles at 15:15:30.000', () => {
    const angles = calculateHandAngles({
      hours24: 15,
      minutes: 15,
      seconds: 30,
      ms: 0,
    });

    expect(angles.hourAngle).toBeCloseTo(97.75, 5);
    expect(angles.minuteAngle).toBeCloseTo(93, 5);
    expect(angles.secondAngle).toBeCloseTo(180, 5);
  });

  it('supports smooth vs stepped second hand angles when ms is non-zero', () => {
    const snapshot = {
      hours24: 10,
      minutes: 20,
      seconds: 15,
      ms: 500,
    };

    const smooth = calculateHandAngles(snapshot, true);
    const stepped = calculateHandAngles(snapshot, false);

    // (15 + 0.5) * 6 = 93 deg vs 15 * 6 = 90 deg
    expect(smooth.secondAngle).toBeCloseTo(93, 5);
    expect(stepped.secondAngle).toBe(90);
    expect(smooth.hourAngle).toBeCloseTo(stepped.hourAngle, 5);
    expect(smooth.minuteAngle).toBeCloseTo(stepped.minuteAngle, 5);
  });
});

describe('renderAnalogClockFace & updateAnalogClock', () => {
  it('renders an SVG dial with 60 ticks, 12 hour numerals (1..12), quarter hints, 3 hands, and legend', () => {
    const container = document.createElement('div');
    const elements = renderAnalogClockFace(container, 'co');

    expect(elements.svg.tagName.toLowerCase()).toBe('svg');
    expect(elements.svg.getAttribute('viewBox')).toBe('0 0 200 200');
    expect(elements.svg.getAttribute('aria-hidden')).toBe('true');

    // 60 ticks (12 major, 48 minor)
    const ticks = container.querySelectorAll('.analog-tick');
    const majorTicks = container.querySelectorAll('.analog-tick-major');
    const minorTicks = container.querySelectorAll('.analog-tick-minor');
    expect(ticks).toHaveLength(60);
    expect(majorTicks).toHaveLength(12);
    expect(minorTicks).toHaveLength(48);

    // 12 hour numerals 1..12
    const hourNumbers = Array.from(
      container.querySelectorAll('.analog-hour-number'),
    ).map((el) => el.textContent);
    expect(hourNumbers).toEqual([
      '1',
      '2',
      '3',
      '4',
      '5',
      '6',
      '7',
      '8',
      '9',
      '10',
      '11',
      '12',
    ]);

    // 4 quarter minute hints (00, 15, 30, 45)
    const minuteHints = Array.from(
      container.querySelectorAll('.analog-minute-hint'),
    ).map((el) => el.textContent);
    expect(minuteHints).toEqual(['00', '15', '30', '45']);

    // 3 hands with initial rotation
    const hands = container.querySelectorAll('.analog-hand');
    expect(hands).toHaveLength(3);
    expect(elements.hourHand.getAttribute('id')).toBe('hour-hand-co');
    expect(elements.minuteHand.getAttribute('id')).toBe('minute-hand-co');
    expect(elements.secondHand.getAttribute('id')).toBe('second-hand-co');

    // Educational legend
    const legend = container.querySelector('.analog-legend');
    expect(legend).not.toBeNull();
    expect(legend?.textContent).toContain('Hora');
    expect(legend?.textContent).toContain('Minuto');
  });

  it('updates transform rotate(deg 100 100) on all 3 hands', () => {
    const container = document.createElement('div');
    const elements = renderAnalogClockFace(container, 'es');

    updateAnalogClock(elements, {
      hourAngle: 195,
      minuteAngle: 180,
      secondAngle: 45,
    });

    expect(elements.hourHand.getAttribute('transform')).toBe('rotate(195 100 100)');
    expect(elements.minuteHand.getAttribute('transform')).toBe('rotate(180 100 100)');
    expect(elements.secondHand.getAttribute('transform')).toBe('rotate(45 100 100)');
  });
});
