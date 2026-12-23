import type {
  ActivitySlot,
  ClockPrefix,
  DayFilter,
  ResolvedActivity,
  ScheduleConfig,
  ZonedTime,
} from './types';

export const DEFAULT_SCHEDULE: ScheduleConfig = {
  es: [
    {
      start: '21:00',
      end: '07:00',
      days: 'all',
      icon: '😴',
      label: 'Durmiendo',
      speechText: 'Papá TV Man está recargando energía y durmiendo',
      isAsleep: true,
    },
    {
      start: '07:00',
      end: '08:00',
      days: 'all',
      icon: '☕',
      label: 'Desayunando',
      speechText: 'Papá TV Man se está despertando y desayunando',
      isAsleep: false,
    },
    {
      start: '08:00',
      end: '13:00',
      days: 'weekdays',
      icon: '💻',
      label: 'Trabajando',
      speechText: 'Papá TV Man está trabajando en la base',
      isAsleep: false,
    },
    {
      start: '08:00',
      end: '13:00',
      days: 'weekend',
      icon: '📺',
      label: 'De paseo y jugando',
      speechText: 'Papá TV Man está en su tiempo libre',
      isAsleep: false,
    },
    {
      start: '13:00',
      end: '14:00',
      days: 'all',
      icon: '🍽️',
      label: 'Comiendo',
      speechText: 'Papá TV Man está comiendo',
      isAsleep: false,
    },
    {
      start: '14:00',
      end: '17:00',
      days: 'weekdays',
      icon: '💻',
      label: 'Trabajando',
      speechText: 'Papá TV Man está trabajando en la base',
      isAsleep: false,
    },
    {
      start: '14:00',
      end: '17:00',
      days: 'weekend',
      icon: '🎮',
      label: 'Tiempo libre',
      speechText: 'Papá TV Man está descansando y jugando',
      isAsleep: false,
    },
    {
      start: '17:00',
      end: '21:00',
      days: 'all',
      icon: '🌟',
      label: 'Tiempo libre',
      speechText: 'Papá TV Man está descansando y libre',
      isAsleep: false,
    },
  ],
  co: [
    {
      start: '21:00',
      end: '06:00',
      days: 'all',
      icon: '😴',
      label: 'Durmiendo',
      speechText: 'Elliot Speakerman está recargando energía y durmiendo',
      isAsleep: true,
    },
    {
      start: '06:00',
      end: '07:00',
      days: 'all',
      icon: '🥣',
      label: 'Desayunando',
      speechText: 'Elliot Speakerman se está despertando y desayunando',
      isAsleep: false,
    },
    {
      start: '07:00',
      end: '13:00',
      days: 'weekdays',
      icon: '📚',
      label: 'En el cole estudiando',
      speechText: 'Elliot Speakerman está estudiando en el colegio',
      isAsleep: false,
    },
    {
      start: '07:00',
      end: '13:00',
      days: 'weekend',
      icon: '🔊',
      label: 'Jugando',
      speechText: 'Elliot Speakerman está jugando con música y energía',
      isAsleep: false,
    },
    {
      start: '13:00',
      end: '14:00',
      days: 'all',
      icon: '🍽️',
      label: 'Almorzando',
      speechText: 'Elliot Speakerman está almorzando',
      isAsleep: false,
    },
    {
      start: '14:00',
      end: '21:00',
      days: 'weekdays',
      icon: '🎨',
      label: 'Jugando y haciendo tareas',
      speechText: 'Elliot Speakerman está jugando y haciendo sus tareas del cole',
      isAsleep: false,
    },
    {
      start: '14:00',
      end: '21:00',
      days: 'weekend',
      icon: '🎮',
      label: 'Jugando y explorando',
      speechText: 'Elliot Speakerman está jugando en la base de La Alianza',
      isAsleep: false,
    },
  ],
};

/**
 * Convierte una cadena "HH:MM" en minutos desde la medianoche (0..1439).
 */
export function parseTimeToMinutes(timeStr: string): number {
  const [hPart = '0', mPart = '0'] = timeStr.split(':');
  const hours = parseInt(hPart, 10);
  const minutes = parseInt(mPart, 10);
  if (Number.isNaN(hours) || Number.isNaN(minutes)) {
    return 0;
  }
  return hours * 60 + minutes;
}

/**
 * Evalúa si un minuto del día pertenece a un rango [start, end), incluyendo rangos que cruzan medianoche.
 */
export function isMinuteInRange(
  currentMinutes: number,
  startMinutes: number,
  endMinutes: number,
): boolean {
  if (startMinutes <= endMinutes) {
    return currentMinutes >= startMinutes && currentMinutes < endMinutes;
  }
  return currentMinutes >= startMinutes || currentMinutes < endMinutes;
}

/**
 * Comprueba si el filtro de días aplica para un día de la semana (0 = domingo .. 6 = sábado).
 */
export function matchesDayFilter(days: DayFilter, dayOfWeek: number): boolean {
  if (days === 'all') return true;
  const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;
  return days === 'weekend' ? isWeekend : !isWeekend;
}

function slotMatches(slot: ActivitySlot, currentMinutes: number, dayOfWeek: number): boolean {
  if (!matchesDayFilter(slot.days, dayOfWeek)) {
    return false;
  }
  const startMinutes = parseTimeToMinutes(slot.start);
  const endMinutes = parseTimeToMinutes(slot.end);
  return isMinuteInRange(currentMinutes, startMinutes, endMinutes);
}

/**
 * Determina la actividad actual para un personaje ('co' o 'es') según la hora y día de su zona horaria.
 * Prioriza reglas específicas ('weekdays' / 'weekend') sobre generales ('all').
 */
export function getCurrentActivity(
  schedule: ScheduleConfig,
  prefix: ClockPrefix,
  zoned: Pick<ZonedTime, 'hours24' | 'minutes' | 'dayOfWeek'>,
): ResolvedActivity {
  const slots = schedule[prefix] ?? DEFAULT_SCHEDULE[prefix];
  const currentMinutes = zoned.hours24 * 60 + zoned.minutes;

  const specificMatch = slots.find(
    (slot) => slot.days !== 'all' && slotMatches(slot, currentMinutes, zoned.dayOfWeek),
  );
  const generalMatch =
    specificMatch ??
    slots.find((slot) => slot.days === 'all' && slotMatches(slot, currentMinutes, zoned.dayOfWeek));

  if (generalMatch) {
    return {
      icon: generalMatch.icon,
      label: generalMatch.label,
      speechText: generalMatch.speechText,
      isAsleep: generalMatch.isAsleep,
    };
  }

  const defaultSleepEnd = prefix === 'es' ? 7 : 6;
  const isAsleep = zoned.hours24 >= 21 || zoned.hours24 < defaultSleepEnd;
  const name = prefix === 'es' ? 'Papá' : 'Elliot';

  return isAsleep
    ? {
        icon: '😴',
        label: 'Durmiendo',
        speechText: `${name} está durmiendo`,
        isAsleep: true,
      }
    : {
        icon: '🌟',
        label: 'Tiempo libre',
        speechText: `${name} está en su tiempo libre`,
        isAsleep: false,
      };
}

/**
 * Carga la configuración de horarios desde `schedule.json`, usando `DEFAULT_SCHEDULE` como respaldo.
 */
export async function loadSchedule(): Promise<ScheduleConfig> {
  try {
    const response = await fetch('schedule.json');
    if (!response.ok) {
      throw new Error(`HTTP ${response.status} al cargar schedule.json`);
    }
    const data = (await response.json()) as Partial<ScheduleConfig>;
    if (Array.isArray(data.co) && Array.isArray(data.es)) {
      return {
        co: data.co,
        es: data.es,
      };
    }
  } catch (error) {
    console.warn('Usando horario por defecto (DEFAULT_SCHEDULE):', error);
  }
  return DEFAULT_SCHEDULE;
}
