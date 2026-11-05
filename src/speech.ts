import { isMuted } from './audio';
import type { ClockPrefix } from './types';

const HOUR_WORDS: Readonly<Record<number, string>> = {
  1: 'una',
  2: 'dos',
  3: 'tres',
  4: 'cuatro',
  5: 'cinco',
  6: 'seis',
  7: 'siete',
  8: 'ocho',
  9: 'nueve',
  10: 'diez',
  11: 'once',
  12: 'doce',
};

const EXACT_NUMBER_WORDS: Readonly<Record<number, string>> = {
  0: 'cero',
  1: 'uno',
  2: 'dos',
  3: 'tres',
  4: 'cuatro',
  5: 'cinco',
  6: 'seis',
  7: 'siete',
  8: 'ocho',
  9: 'nueve',
  10: 'diez',
  11: 'once',
  12: 'doce',
  13: 'trece',
  14: 'catorce',
  15: 'quince',
  16: 'dieciséis',
  17: 'diecisiete',
  18: 'dieciocho',
  19: 'diecinueve',
  20: 'veinte',
  21: 'veintiuno',
  22: 'veintidós',
  23: 'veintitrés',
  24: 'veinticuatro',
  25: 'veinticinco',
  26: 'veintiséis',
  27: 'veintisiete',
  28: 'veintiocho',
  29: 'veintinueve',
  30: 'treinta',
  40: 'cuarenta',
  50: 'cincuenta',
};

const TENS_WORDS: Readonly<Record<number, string>> = {
  30: 'treinta',
  40: 'cuarenta',
  50: 'cincuenta',
};

/**
 * Convierte un número de minutos (0..59) a palabras en español.
 */
export function numberToSpanishWords(n: number): string {
  const clamped = Math.max(0, Math.min(59, Math.floor(n)));
  const exact = EXACT_NUMBER_WORDS[clamped];
  if (exact) {
    return exact;
  }

  const tens = Math.floor(clamped / 10) * 10;
  const units = clamped % 10;
  const tensWord = TENS_WORDS[tens] ?? 'treinta';
  const unitWord = EXACT_NUMBER_WORDS[units] ?? 'uno';
  return `${tensWord} y ${unitWord}`;
}

function formatMinutePhraseEs(minutes: number): string {
  const m = ((Math.floor(minutes) % 60) + 60) % 60;
  if (m === 0) return 'en punto';
  if (m === 1) return 'y un minuto';
  if (m === 15) return 'y cuarto';
  if (m === 30) return 'y media';
  if (m === 45) return 'y cuarenta y cinco';
  return `y ${numberToSpanishWords(m)}`;
}

function getDayPeriodEs(hours24: number): string {
  const h = ((Math.floor(hours24) % 24) + 24) % 24;
  if (h < 6) return 'de la madrugada';
  if (h < 12) return 'de la mañana';
  if (h < 20) return 'de la tarde';
  return 'de la noche';
}

/**
 * Construye una frase en español natural y educativa para niños con la hora y actividad actual.
 * Ejemplo: "En España son las tres y cuarto de la tarde. Papá está trabajando."
 */
export function formatSpokenTimeEs(
  prefix: ClockPrefix,
  hours24: number,
  minutes: number,
  activitySpeechText?: string,
): string {
  const normalizedHours24 = ((Math.floor(hours24) % 24) + 24) % 24;
  const hours12 = normalizedHours24 % 12 || 12;
  const location = prefix === 'co' ? 'En Colombia' : 'En España';
  const hourWord = HOUR_WORDS[hours12] ?? 'doce';
  const verbAndHour = hours12 === 1 ? `es la ${hourWord}` : `son las ${hourWord}`;
  const minutePhrase = formatMinutePhraseEs(minutes);
  const period = getDayPeriodEs(normalizedHours24);

  const timeSentence = `${location} ${verbAndHour} ${minutePhrase} ${period}`;
  const cleanActivity = activitySpeechText?.trim().replace(/\.+$/, '');

  return cleanActivity ? `${timeSentence}. ${cleanActivity}.` : `${timeSentence}.`;
}

function pickSpanishVoice(synth: SpeechSynthesis): SpeechSynthesisVoice | null {
  if (typeof synth.getVoices !== 'function') {
    return null;
  }
  const voices = synth.getVoices();
  if (!Array.isArray(voices) || voices.length === 0) {
    return null;
  }

  return (
    voices.find((v) => v.lang.toLowerCase().startsWith('es-co')) ??
    voices.find((v) => v.lang.toLowerCase().startsWith('es-es')) ??
    voices.find((v) => v.lang.toLowerCase().startsWith('es')) ??
    null
  );
}

/**
 * Cancela cualquier locución en curso en el sintetizador de voz del navegador.
 */
export function stopSpeaking(): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return;
  }
  try {
    window.speechSynthesis.cancel();
  } catch {
    // Ignorar errores de cancelación
  }
}

/**
 * Pronuncia en voz alta el estado del reloj usando Web Speech API si el sonido está activo.
 */
export function speakClockStatus(text: string, onEnd?: () => void): void {
  if (
    isMuted() ||
    typeof window === 'undefined' ||
    !('speechSynthesis' in window) ||
    typeof SpeechSynthesisUtterance === 'undefined'
  ) {
    onEnd?.();
    return;
  }

  try {
    const synth = window.speechSynthesis;
    synth.cancel();

    const utterance = new SpeechSynthesisUtterance(text);
    const preferredVoice = pickSpanishVoice(synth);
    if (preferredVoice) {
      utterance.voice = preferredVoice;
      utterance.lang = preferredVoice.lang;
    } else {
      utterance.lang = 'es-ES';
    }
    utterance.rate = 0.95;
    utterance.pitch = 1.05;

    if (onEnd) {
      let called = false;
      const finish = (): void => {
        if (!called) {
          called = true;
          onEnd();
        }
      };
      utterance.onend = finish;
      utterance.onerror = finish;
    }

    synth.speak(utterance);
  } catch {
    onEnd?.();
  }
}
