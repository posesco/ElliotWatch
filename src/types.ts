export type ClockPrefix = 'co' | 'es';

export type Emotion = 'feliz' | 'triste' | 'ira' | 'miedo' | 'asco' | 'sorpresa';

export interface ZonedTime {
  hours24: number;
  minutes: number;
  seconds: number;
  ms: number;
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

export interface ClockDOMElements {
  column: HTMLElement | null;
  container: HTMLElement | null;
  card: HTMLElement | null;
  time: HTMLElement | null;
  secondsText: HTMLElement | null;
  ampm: HTMLElement | null;
  icon: HTMLElement | null;
  date: HTMLElement | null;
}
