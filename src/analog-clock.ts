import type {
  AnalogClockElements,
  AnalogHandAngles,
  ClockPrefix,
  ZonedTime,
} from './types';

export type { AnalogClockElements, AnalogHandAngles };

const SVG_NS = 'http://www.w3.org/2000/svg';
const CENTER = 100;

/**
 * Calculates exact rotation angles (0..360 degrees) for the hour, minute,
 * and second hands of an analog clock from a zoned time snapshot.
 */
export function calculateHandAngles(
  zoned: Pick<ZonedTime, 'hours24' | 'minutes' | 'seconds' | 'ms'>,
  smoothSeconds = true,
): AnalogHandAngles {
  const hours12 = zoned.hours24 % 12;
  const hourAngle = (hours12 + zoned.minutes / 60 + zoned.seconds / 3600) * 30;
  const minuteAngle = (zoned.minutes + zoned.seconds / 60) * 6;
  const secondsWithFraction = smoothSeconds
    ? zoned.seconds + zoned.ms / 1000
    : zoned.seconds;
  const secondAngle = secondsWithFraction * 6;

  return {
    hourAngle,
    minuteAngle,
    secondAngle,
  };
}

function createSvgElement<K extends keyof SVGElementTagNameMap>(
  tag: K,
  attrs: Record<string, string>,
): SVGElementTagNameMap[K] {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [key, value] of Object.entries(attrs)) {
    el.setAttribute(key, value);
  }
  return el;
}

/**
 * Renders an educational analog clock SVG inside `container` with:
 * - Outer bezel and face (cx=100, cy=100, r=92)
 * - 60 perimeter minute ticks (major every 5 minutes, minor in between)
 * - All 12 hour numerals (1..12) in warm gold to match the short hour hand
 * - Quarter minute hints (00, 15, 30, 45) in bright cyan to match the long minute hand
 * - Color-coded hour, minute, and second hands rotated around (100, 100)
 * - Compact visual legend linking hand colors to Hora and Minuto
 */
export function renderAnalogClockFace(
  container: HTMLElement,
  prefix: ClockPrefix,
): AnalogClockElements {
  container.innerHTML = '';

  const svg = createSvgElement('svg', {
    viewBox: '0 0 200 200',
    class: 'analog-clock-svg',
    'aria-hidden': 'true',
  });

  // Outer bezel & clock face
  const bezel = createSvgElement('circle', {
    class: 'analog-clock-bezel',
    cx: String(CENTER),
    cy: String(CENTER),
    r: '95',
  });
  const face = createSvgElement('circle', {
    class: 'analog-clock-face',
    cx: String(CENTER),
    cy: String(CENTER),
    r: '92',
  });
  const innerRing = createSvgElement('circle', {
    class: 'analog-clock-inner-ring',
    cx: String(CENTER),
    cy: String(CENTER),
    r: '54',
  });
  svg.append(bezel, face, innerRing);

  // 60 minute ticks around the perimeter
  const ticksGroup = createSvgElement('g', {
    class: 'analog-ticks-group',
  });

  for (let i = 0; i < 60; i++) {
    const isMajor = i % 5 === 0;
    const angleRad = ((i * 6 - 90) * Math.PI) / 180;
    const rOuter = 88;
    const rInner = isMajor ? 80 : 84;

    const x1 = CENTER + rInner * Math.cos(angleRad);
    const y1 = CENTER + rInner * Math.sin(angleRad);
    const x2 = CENTER + rOuter * Math.cos(angleRad);
    const y2 = CENTER + rOuter * Math.sin(angleRad);

    const tick = createSvgElement('line', {
      class: isMajor ? 'analog-tick analog-tick-major' : 'analog-tick analog-tick-minor',
      'data-minute': String(i),
      x1: x1.toFixed(2),
      y1: y1.toFixed(2),
      x2: x2.toFixed(2),
      y2: y2.toFixed(2),
    });
    ticksGroup.appendChild(tick);
  }
  svg.appendChild(ticksGroup);

  // Subtle quarter-minute hints (00, 15, 30, 45) in cyan so Elliot connects minute hand to minutes
  const minuteHintsGroup = createSvgElement('g', {
    class: 'analog-minute-hints-group',
  });
  const quarterMinutes = [0, 15, 30, 45];
  const hintRadius = 46;

  for (const minute of quarterMinutes) {
    const angleRad = ((minute * 6 - 90) * Math.PI) / 180;
    const x = CENTER + hintRadius * Math.cos(angleRad);
    const y = CENTER + hintRadius * Math.sin(angleRad);
    const hint = createSvgElement('text', {
      class: 'analog-minute-hint',
      'data-minute-hint': String(minute),
      x: x.toFixed(2),
      y: y.toFixed(2),
      'text-anchor': 'middle',
      'dominant-baseline': 'central',
    });
    hint.textContent = String(minute).padStart(2, '0');
    minuteHintsGroup.appendChild(hint);
  }
  svg.appendChild(minuteHintsGroup);

  // 12 hour numerals (1..12) positioned around the dial at radius ~68
  const hoursGroup = createSvgElement('g', {
    class: 'analog-hours-group',
  });
  const hourRadius = 68;

  for (let hour = 1; hour <= 12; hour++) {
    const angleRad = ((hour * 30 - 90) * Math.PI) / 180;
    const x = CENTER + hourRadius * Math.cos(angleRad);
    const y = CENTER + hourRadius * Math.sin(angleRad);

    const numberEl = createSvgElement('text', {
      class: 'analog-hour-number',
      'data-hour': String(hour),
      x: x.toFixed(2),
      y: y.toFixed(2),
      'text-anchor': 'middle',
      'dominant-baseline': 'central',
    });
    numberEl.textContent = String(hour);
    hoursGroup.appendChild(numberEl);
  }
  svg.appendChild(hoursGroup);

  // Hands group (hour, minute, second) + center cap
  const handsGroup = createSvgElement('g', {
    class: 'analog-hands-group',
  });

  const hourHand = createSvgElement('line', {
    id: `hour-hand-${prefix}`,
    class: 'analog-hand analog-hand-hour',
    x1: String(CENTER),
    y1: '108',
    x2: String(CENTER),
    y2: '54',
    'stroke-linecap': 'round',
    transform: 'rotate(0 100 100)',
  });

  const minuteHand = createSvgElement('line', {
    id: `minute-hand-${prefix}`,
    class: 'analog-hand analog-hand-minute',
    x1: String(CENTER),
    y1: '112',
    x2: String(CENTER),
    y2: '28',
    'stroke-linecap': 'round',
    transform: 'rotate(0 100 100)',
  });

  const secondHand = createSvgElement('line', {
    id: `second-hand-${prefix}`,
    class: 'analog-hand analog-hand-second',
    x1: String(CENTER),
    y1: '116',
    x2: String(CENTER),
    y2: '22',
    'stroke-linecap': 'round',
    transform: 'rotate(0 100 100)',
  });

  const centerCap = createSvgElement('circle', {
    class: 'analog-center-cap',
    cx: String(CENTER),
    cy: String(CENTER),
    r: '6.5',
  });

  const centerDot = createSvgElement('circle', {
    class: 'analog-center-dot',
    cx: String(CENTER),
    cy: String(CENTER),
    r: '2.8',
  });

  handsGroup.append(hourHand, minuteHand, secondHand, centerCap, centerDot);
  svg.appendChild(handsGroup);

  container.appendChild(svg);

  // Educational color-coded legend linking short hand = Hora and long hand = Minuto
  const legend = document.createElement('div');
  legend.className = 'analog-legend';
  legend.setAttribute('aria-hidden', 'true');
  legend.innerHTML = `
    <span class="analog-legend-item analog-legend-hour">
      <span class="analog-legend-dot"></span>Hora
    </span>
    <span class="analog-legend-item analog-legend-minute">
      <span class="analog-legend-dot"></span>Minuto
    </span>
  `;
  container.appendChild(legend);

  return {
    svg,
    hourHand,
    minuteHand,
    secondHand,
  };
}

/**
 * Updates the SVG rotation transforms for the hour, minute, and second hands.
 */
export function updateAnalogClock(
  elements: AnalogClockElements,
  angles: AnalogHandAngles,
): void {
  elements.hourHand.setAttribute('transform', `rotate(${angles.hourAngle} 100 100)`);
  elements.minuteHand.setAttribute('transform', `rotate(${angles.minuteAngle} 100 100)`);
  elements.secondHand.setAttribute('transform', `rotate(${angles.secondAngle} 100 100)`);
}
