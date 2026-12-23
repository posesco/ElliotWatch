export type ClockPrefix = 'co' | 'es';

export type Emotion = 'feliz' | 'triste' | 'ira' | 'miedo' | 'asco' | 'sorpresa';

export type EvolutionLevel = 1 | 2 | 3;

export type DayFilter = 'all' | 'weekdays' | 'weekend';

export interface ActivitySlot {
  start: string;
  end: string;
  days: DayFilter;
  icon: string;
  label: string;
  speechText: string;
  isAsleep: boolean;
}

export type ScheduleConfig = Record<ClockPrefix, ActivitySlot[]>;

export interface ResolvedActivity {
  icon: string;
  label: string;
  speechText: string;
  isAsleep: boolean;
}

export interface ZonedTime {
  hours24: number;
  minutes: number;
  seconds: number;
  ms: number;
  dayOfWeek: number;
  date: Date;
  timezone: string;
}

export interface FormattedClockDisplay {
  hours12: number;
  hours: string;
  minutes: string;
  seconds: string;
  ampm: 'AM' | 'PM';
  isAwake: boolean;
  isSolar: boolean;
  icon: '☀️' | '🌙';
  formattedDate: string;
}

export interface ClockConfig {
  starsCount: number;
  emocionesCiclo: readonly Emotion[];
  timezones: Record<ClockPrefix, string>;
}

export interface AnalogHandAngles {
  hourAngle: number;
  minuteAngle: number;
  secondAngle: number;
}

export interface AnalogClockElements {
  svg: SVGSVGElement;
  hourHand: SVGLineElement;
  minuteHand: SVGLineElement;
  secondHand: SVGLineElement;
}

export interface ClockDOMElements {
  column: HTMLElement | null;
  container: HTMLElement | null;
  emotionPickerSlot?: HTMLElement | null;
  evolutionSlot?: HTMLElement | null;
  personLabel?: HTMLElement | null;
  card: HTMLElement | null;
  analogContainer: HTMLElement | null;
  analogClock: AnalogClockElements | null;
  time: HTMLElement | null;
  secondsText: HTMLElement | null;
  ampm: HTMLElement | null;
  icon: HTMLElement | null;
  date: HTMLElement | null;
  activityBadge: HTMLElement | null;
  activityIcon: HTMLElement | null;
  activityText: HTMLElement | null;
}
