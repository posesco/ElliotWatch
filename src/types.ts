export type ClockPrefix = 'co' | 'es';

export type EvolutionLevel = 1 | 2 | 3;

export type TvScreenMode = 'normal' | 'red' | 'purple' | 'orange' | 'happy';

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

export type BackdropId = 'battleground' | 'hq' | 'outpost';

export type PortalPayloadKind = 'hug' | 'sonic-beat' | 'tv-signal' | 'plunger' | 'titan-charge';

export type PortalDirection = 'co-to-es' | 'es-to-co';

export type ClockDifficulty = 'easy' | 'medium' | 'hard';

export type AchievementId =
  | 'first-portal'
  | 'skibidi-hunter'
  | 'titan-combo'
  | 'clock-master'
  | 'dj-speakerman'
  | 'base-explorer'
  | 'boss-buster';

export type AllianceStatKey =
  | 'portalsSent'
  | 'skibidisFlushed'
  | 'bossesDefeated'
  | 'clockSolved'
  | 'combosTriggered'
  | 'powersUsed'
  | 'beatsPlayed';

export interface AllianceStats {
  portalsSent: number;
  skibidisFlushed: number;
  bossesDefeated: number;
  bestWaveScore: number;
  clockSolved: number;
  clockStreak: number;
  bestStreak: number;
  combosTriggered: number;
  powersUsed: number;
  beatsPlayed: number;
  basesVisited: BackdropId[];
}

export interface AllianceProgress {
  energy: number;
  selectedBackdrop: BackdropId;
  achievements: AchievementId[];
  stats: AllianceStats;
}

export interface AllianceRank {
  id: 'rookie' | 'speakerman-elite' | 'tvman-master' | 'titan-commander';
  icon: string;
  title: string;
  minEnergy: number;
  nextThreshold: number | null;
}

export interface AchievementMeta {
  id: AchievementId;
  icon: string;
  title: string;
  description: string;
}

export type AllianceAllyId =
  | 'titan-cameraman'
  | 'plungerman'
  | 'tv-woman'
  | 'speakerwoman'
  | 'dj-speakerman'
  | 'astro-trophy';

export interface AllianceAllyMeta {
  id: AllianceAllyId;
  icon: string;
  name: string;
  faction: string;
  quote: string;
  minEnergy: number;
  color: string;
}

export interface TogetherStatus {
  bothAwake: boolean;
  minutesUntilChange: number;
  badgeText: string;
  detailText: string;
}

export interface ClockTarget {
  hours12: number;
  minutes: number;
}
