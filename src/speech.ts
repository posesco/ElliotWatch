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
 * Construye una frase de reto educativa en español neutro para Misión Reloj de La Alianza.
 * Ejemplo: "Pon la una y media", "Pon las cuatro y cuarto", "Pon las siete y cuarenta y cinco".
 */
export function formatClockChallengePromptEs(hours12: number, minutes: number): string {
  const normalized = ((Math.floor(hours12) % 12) + 12) % 12 || 12;
  const hourWord = HOUR_WORDS[normalized] ?? 'doce';
  const article = normalized === 1 ? 'la' : 'las';
  const minutePhrase = formatMinutePhraseEs(minutes);
  return `Pon ${article} ${hourWord} ${minutePhrase}`;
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

let cachedVoices: SpeechSynthesisVoice[] = [];
let activeUtterance: SpeechSynthesisUtterance | null = null;
let pendingSpeakTimer: ReturnType<typeof setTimeout> | null = null;

/**
 * Indica si el navegador soporta síntesis de voz (Web Speech API).
 */
export function isSpeechSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof SpeechSynthesisUtterance !== 'undefined'
  );
}

function refreshVoices(): void {
  if (!isSpeechSupported()) return;
  try {
    const synth = window.speechSynthesis;
    if (typeof synth.getVoices === 'function') {
      const voices = synth.getVoices();
      if (Array.isArray(voices) && voices.length > 0) {
        cachedVoices = voices;
      }
    }
  } catch {
    // Ignorar errores de carga de voces
  }
}

/**
 * Precarga las voces del navegador (Chrome y Edge las cargan de forma asíncrona).
 */
export function initSpeech(): void {
  if (!isSpeechSupported()) return;
  refreshVoices();
  try {
    const synth = window.speechSynthesis;
    if (typeof synth.addEventListener === 'function') {
      synth.addEventListener('voiceschanged', refreshVoices);
    } else {
      synth.onvoiceschanged = refreshVoices;
    }
  } catch {
    // Ignorar navegadores que no permiten suscribirse a voiceschanged
  }
}

function pickSpanishVoice(synth: SpeechSynthesis): SpeechSynthesisVoice | null {
  let voices = cachedVoices;
  if (typeof synth.getVoices === 'function') {
    const liveVoices = synth.getVoices();
    if (Array.isArray(liveVoices) && liveVoices.length > 0) {
      voices = liveVoices;
      cachedVoices = liveVoices;
    }
  }
  if (!Array.isArray(voices) || voices.length === 0) {
    return null;
  }

  // Priorizar voces locales en español (más fiables en iframes y sin latencia de red)
  const localSpanish = voices.filter(
    (v) => v.localService && v.lang.toLowerCase().startsWith('es'),
  );
  const allSpanish = voices.filter((v) => v.lang.toLowerCase().startsWith('es'));

  const pickByLocale = (list: SpeechSynthesisVoice[]): SpeechSynthesisVoice | null =>
    list.find((v) => v.lang.toLowerCase().startsWith('es-co')) ??
    list.find((v) => v.lang.toLowerCase().startsWith('es-419')) ??
    list.find((v) => v.lang.toLowerCase().startsWith('es-mx')) ??
    list.find((v) => v.lang.toLowerCase().startsWith('es-es')) ??
    list[0] ??
    null;

  return pickByLocale(localSpanish) ?? pickByLocale(allSpanish);
}

/**
 * Cancela cualquier locución en curso en el sintetizador de voz del navegador.
 */
export function stopSpeaking(): void {
  if (pendingSpeakTimer !== null) {
    clearTimeout(pendingSpeakTimer);
    pendingSpeakTimer = null;
  }
  activeUtterance = null;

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
 * Evita bugs conocidos de Chrome/iframes (cancelación inmediata, GC de utterances y cola pausada).
 */
export function speakClockStatus(text: string, onEnd?: () => void): void {
  if (isMuted() || !isSpeechSupported()) {
    onEnd?.();
    return;
  }

  let finished = false;
  const finish = (): void => {
    if (!finished) {
      finished = true;
      activeUtterance = null;
      onEnd?.();
    }
  };

  try {
    const synth = window.speechSynthesis;

    if (pendingSpeakTimer !== null) {
      clearTimeout(pendingSpeakTimer);
      pendingSpeakTimer = null;
    }

    const queueUtterance = (usePreferredVoice: boolean): void => {
      const utterance = new SpeechSynthesisUtterance(text);
      const preferredVoice = usePreferredVoice ? pickSpanishVoice(synth) : null;

      if (preferredVoice) {
        utterance.voice = preferredVoice;
        utterance.lang = preferredVoice.lang;
      } else {
        utterance.lang = 'es-ES';
      }
      utterance.volume = 1;
      utterance.rate = 0.96;
      utterance.pitch = 1.04;

      // Retener referencia fuerte para evitar que Chrome recolecte el objeto antes de terminar
      activeUtterance = utterance;

      utterance.onend = () => {
        if (activeUtterance === utterance) {
          finish();
        }
      };
      utterance.onerror = () => {
        if (activeUtterance !== utterance) {
          return;
        }
        // Si falló una voz específica (p. ej. voz remota bloqueada), reintentar una vez con voz por defecto del sistema
        if (usePreferredVoice && preferredVoice) {
          queueUtterance(false);
          return;
        }
        finish();
      };

      if (synth.paused && typeof synth.resume === 'function') {
        synth.resume();
      }
      synth.speak(utterance);
      if (synth.paused && typeof synth.resume === 'function') {
        synth.resume();
      }
    };

    // Solo cancelar si realmente hay una locución activa/pendiente (evita el bug de Chrome cancel+speak en el mismo tick)
    if (synth.speaking || synth.pending) {
      synth.cancel();
      pendingSpeakTimer = setTimeout(() => {
        pendingSpeakTimer = null;
        queueUtterance(true);
      }, 60);
    } else {
      queueUtterance(true);
    }
  } catch {
    finish();
  }
}
