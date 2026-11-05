import type { Emotion } from './types';

export const MUTE_STORAGE_KEY = 'elliot-watch-muted';

let memoryMutedFallback = false;
let sharedAudioContext: AudioContext | null = null;

type WindowWithWebkitAudio = Window &
  typeof globalThis & {
    webkitAudioContext?: typeof AudioContext;
  };

/**
 * Comprueba si el sonido y la voz están silenciados.
 * Lee el estado desde `localStorage` con respaldo en memoria si el almacenamiento no está disponible.
 */
export function isMuted(): boolean {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const stored = window.localStorage.getItem(MUTE_STORAGE_KEY);
      if (stored !== null) {
        return stored === 'true';
      }
      return false;
    }
  } catch {
    // Entorno sin acceso a localStorage; usar respaldo en memoria
  }
  return memoryMutedFallback;
}

/**
 * Actualiza y persiste el estado de silencio en `localStorage`.
 */
export function setMuted(muted: boolean): void {
  memoryMutedFallback = muted;
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(MUTE_STORAGE_KEY, muted ? 'true' : 'false');
    }
  } catch {
    // Ignorar errores de almacenamiento (modo privado restringido o tests sin storage)
  }
}

/**
 * Alterna el estado de silencio y devuelve el nuevo valor (`true` = silenciado).
 */
export function toggleMuted(): boolean {
  const next = !isMuted();
  setMuted(next);
  return next;
}

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') {
    return null;
  }

  if (sharedAudioContext && sharedAudioContext.state !== 'closed') {
    if (sharedAudioContext.state === 'suspended') {
      void sharedAudioContext.resume().catch(() => {});
    }
    return sharedAudioContext;
  }

  const win = window as WindowWithWebkitAudio;
  const AudioCtx = win.AudioContext ?? win.webkitAudioContext;
  if (!AudioCtx) {
    return null;
  }

  try {
    sharedAudioContext = new AudioCtx();
    if (sharedAudioContext.state === 'suspended') {
      void sharedAudioContext.resume().catch(() => {});
    }
    return sharedAudioContext;
  } catch {
    return null;
  }
}

interface ToneOptions {
  frequency: number;
  endFrequency?: number;
  startTimeOffset?: number;
  duration: number;
  type?: OscillatorType;
  peakGain?: number;
}

function scheduleTone(ctx: AudioContext, options: ToneOptions): void {
  const {
    frequency,
    endFrequency,
    startTimeOffset = 0,
    duration,
    type = 'sine',
    peakGain = 0.12,
  } = options;

  const startTime = ctx.currentTime + startTimeOffset;
  const stopTime = startTime + duration;

  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(frequency, startTime);
  if (endFrequency !== undefined && endFrequency > 0) {
    osc.frequency.exponentialRampToValueAtTime(endFrequency, stopTime);
  }

  gain.gain.setValueAtTime(0.0001, startTime);
  gain.gain.linearRampToValueAtTime(peakGain, startTime + Math.min(0.02, duration * 0.25));
  gain.gain.exponentialRampToValueAtTime(0.0001, stopTime);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(startTime);
  osc.stop(stopTime);
}

/**
 * Reproduce un suave timbre espacial de dos notas al tocar una tarjeta de reloj.
 */
export function playClockChime(): void {
  if (isMuted()) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    scheduleTone(ctx, {
      frequency: 523.25, // C5
      startTimeOffset: 0,
      duration: 0.16,
      type: 'sine',
      peakGain: 0.12,
    });
    scheduleTone(ctx, {
      frequency: 783.99, // G5
      startTimeOffset: 0.12,
      duration: 0.28,
      type: 'triangle',
      peakGain: 0.1,
    });
  } catch {
    // Ignorar errores de audio en navegadores restringidos
  }
}

/**
 * Reproduce un efecto de sonido sintetizado acorde a la emoción del avatar Chibi.
 */
export function playEmotionSound(emotion: Emotion): void {
  if (isMuted()) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    switch (emotion) {
      case 'feliz':
        scheduleTone(ctx, { frequency: 523.25, startTimeOffset: 0, duration: 0.1, type: 'triangle', peakGain: 0.1 });
        scheduleTone(ctx, { frequency: 659.25, startTimeOffset: 0.08, duration: 0.1, type: 'triangle', peakGain: 0.1 });
        scheduleTone(ctx, { frequency: 783.99, startTimeOffset: 0.16, duration: 0.18, type: 'triangle', peakGain: 0.12 });
        break;
      case 'triste':
        scheduleTone(ctx, {
          frequency: 392.0,
          endFrequency: 293.66,
          startTimeOffset: 0,
          duration: 0.32,
          type: 'sine',
          peakGain: 0.09,
        });
        break;
      case 'ira':
        scheduleTone(ctx, { frequency: 164.81, startTimeOffset: 0, duration: 0.12, type: 'sawtooth', peakGain: 0.07 });
        scheduleTone(ctx, { frequency: 146.83, startTimeOffset: 0.1, duration: 0.16, type: 'sawtooth', peakGain: 0.07 });
        break;
      case 'miedo':
        scheduleTone(ctx, { frequency: 440, startTimeOffset: 0, duration: 0.07, type: 'sine', peakGain: 0.08 });
        scheduleTone(ctx, { frequency: 466.16, startTimeOffset: 0.07, duration: 0.07, type: 'sine', peakGain: 0.08 });
        scheduleTone(ctx, { frequency: 440, startTimeOffset: 0.14, duration: 0.12, type: 'sine', peakGain: 0.08 });
        break;
      case 'asco':
        scheduleTone(ctx, {
          frequency: 349.23,
          endFrequency: 220.0,
          startTimeOffset: 0,
          duration: 0.22,
          type: 'triangle',
          peakGain: 0.09,
        });
        break;
      case 'sorpresa':
        scheduleTone(ctx, {
          frequency: 587.33,
          endFrequency: 1046.5,
          startTimeOffset: 0,
          duration: 0.22,
          type: 'sine',
          peakGain: 0.12,
        });
        break;
    }
  } catch {
    // Ignorar errores de audio
  }
}

/**
 * Reproduce una nota de cuna muy suave cuando se interactúa con un avatar dormido.
 */
export function playSleepSound(): void {
  if (isMuted()) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    scheduleTone(ctx, {
      frequency: 329.63, // E4
      endFrequency: 392.0, // G4
      startTimeOffset: 0,
      duration: 0.35,
      type: 'sine',
      peakGain: 0.05,
    });
  } catch {
    // Ignorar errores de audio
  }
}

/**
 * Reproduce un clic sutil al reactivar el sonido desde el botón de cabecera.
 */
export function playToggleSound(): void {
  if (isMuted()) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    scheduleTone(ctx, {
      frequency: 659.25, // E5
      startTimeOffset: 0,
      duration: 0.09,
      type: 'sine',
      peakGain: 0.08,
    });
  } catch {
    // Ignorar errores de audio
  }
}

/**
 * Reproduce un efecto de propulsión espacial y destello estelar al lanzar el cohete entre Colombia y España.
 */
export function playRocketBoostSound(): void {
  if (isMuted()) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    scheduleTone(ctx, {
      frequency: 261.63, // C4
      endFrequency: 783.99, // G5
      startTimeOffset: 0,
      duration: 0.34,
      type: 'triangle',
      peakGain: 0.11,
    });
    scheduleTone(ctx, {
      frequency: 1046.5, // C6
      startTimeOffset: 0.24,
      duration: 0.14,
      type: 'sine',
      peakGain: 0.09,
    });
    scheduleTone(ctx, {
      frequency: 1318.51, // E6
      startTimeOffset: 0.34,
      duration: 0.22,
      type: 'sine',
      peakGain: 0.1,
    });
  } catch {
    // Ignorar errores de audio
  }
}

