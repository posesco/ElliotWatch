import type { FormattedClockDisplay, ZonedTime } from './types';

/**
 * Obtiene el tiempo detallado por zona horaria para un instante dado.
 */
export function getTimeByZone(timezone: string, now: Date = new Date()): ZonedTime {
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone: timezone,
    hour: 'numeric',
    hourCycle: 'h23',
    minute: '2-digit',
    second: '2-digit',
    fractionalSecondDigits: 3,
  });

  const parts = formatter.formatToParts(now);
  let h = 0;
  let m = 0;
  let s = 0;
  let ms = 0;

  for (const part of parts) {
    if (part.type === 'hour') h = parseInt(part.value, 10) % 24;
    if (part.type === 'minute') m = parseInt(part.value, 10);
    if (part.type === 'second') s = parseInt(part.value, 10);
    if (part.type === 'fractionalSecond') ms = parseInt(part.value, 10);
  }

  return {
    hours24: h,
    minutes: m,
    seconds: s,
    ms,
    date: now,
    timezone,
  };
}

/**
 * Formatea los datos de un reloj (12h, AM/PM, estado despierto/dormido, icono solar/lunar y fecha en español).
 */
export function formatClockDisplay(zoned: ZonedTime): FormattedClockDisplay {
  const { hours24, minutes, seconds, date, timezone } = zoned;

  const ampm: 'AM' | 'PM' = hours24 >= 12 ? 'PM' : 'AM';
  const hours12 = hours24 % 12 || 12;
  const isAwake = hours24 >= 6 && hours24 < 21;
  const isSolar = hours24 >= 6 && hours24 < 18;
  const icon: '☀️' | '🌙' = isSolar ? '☀️' : '🌙';

  const dateStr = date.toLocaleDateString('es-ES', {
    timeZone: timezone,
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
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
