import type { FormattedClockDisplay, ZonedTime } from './types';

const WEEKDAY_MAP: Readonly<Record<string, number>> = {
  Sun: 0,
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
};

const zonedTimeFormatters = new Map<string, Intl.DateTimeFormat>();
const spanishDateFormatters = new Map<string, Intl.DateTimeFormat>();

function getZonedTimeFormatter(timezone: string): Intl.DateTimeFormat {
  let formatter = zonedTimeFormatters.get(timezone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat('en-US', {
      timeZone: timezone,
      weekday: 'short',
      hour: 'numeric',
      hourCycle: 'h23',
      minute: '2-digit',
      second: '2-digit',
      fractionalSecondDigits: 3,
    });
    zonedTimeFormatters.set(timezone, formatter);
  }
  return formatter;
}

function getSpanishDateFormatter(timezone: string): Intl.DateTimeFormat {
  let formatter = spanishDateFormatters.get(timezone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat('es-ES', {
      timeZone: timezone,
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
    spanishDateFormatters.set(timezone, formatter);
  }
  return formatter;
}

/**
 * Obtiene el tiempo detallado por zona horaria usando formateadores cacheados (cero asignaciones por frame).
 */
export function getTimeByZone(timezone: string, now: Date = new Date()): ZonedTime {
  const formatter = getZonedTimeFormatter(timezone);
  const parts = formatter.formatToParts(now);

  let h = 0;
  let m = 0;
  let s = 0;
  let ms = 0;
  let dayOfWeek = 0;

  for (const part of parts) {
    if (part.type === 'weekday') dayOfWeek = WEEKDAY_MAP[part.value] ?? 0;
    else if (part.type === 'hour') h = parseInt(part.value, 10) % 24;
    else if (part.type === 'minute') m = parseInt(part.value, 10);
    else if (part.type === 'second') s = parseInt(part.value, 10);
    else if (part.type === 'fractionalSecond') ms = parseInt(part.value, 10);
  }

  return {
    hours24: h,
    minutes: m,
    seconds: s,
    ms,
    dayOfWeek,
    date: now,
    timezone,
  };
}

/**
 * Formatea los datos de un reloj (12h, AM/PM, estado despierto/dormido, icono solar/lunar y fecha en español).
 */
export function formatClockDisplay(
  zoned: ZonedTime,
  isAsleepOverride?: boolean,
): FormattedClockDisplay {
  const { hours24, minutes, seconds, date, timezone } = zoned;

  const ampm: 'AM' | 'PM' = hours24 >= 12 ? 'PM' : 'AM';
  const hours12 = hours24 % 12 || 12;
  const isAwake =
    isAsleepOverride !== undefined ? !isAsleepOverride : hours24 >= 6 && hours24 < 21;
  const isSolar = hours24 >= 6 && hours24 < 18;
  const icon: '☀️' | '🌙' = isSolar ? '☀️' : '🌙';

  const dateStr = getSpanishDateFormatter(timezone).format(date);
  const formattedDate = dateStr.charAt(0).toUpperCase() + dateStr.slice(1);

  return {
    hours12,
    hours: String(hours12).padStart(2, '0'),
    minutes: String(minutes).padStart(2, '0'),
    seconds: String(seconds).padStart(2, '0'),
    ampm,
    isAwake,
    isSolar,
    icon,
    formattedDate,
  };
}
