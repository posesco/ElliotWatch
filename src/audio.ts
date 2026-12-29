import type { ClockPrefix, Emotion, EvolutionLevel } from './types';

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
 * Reproduce un golpe de bajo Speakerman seguido de un timbre de señal CRT de La Alianza.
 */
export function playClockChime(): void {
  if (isMuted()) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    // Speakerman sub-bass punch
    scheduleTone(ctx, {
      frequency: 135,
      endFrequency: 58,
      startTimeOffset: 0,
      duration: 0.16,
      type: 'triangle',
      peakGain: 0.14,
    });
    // TV Man CRT crystal ping
    scheduleTone(ctx, {
      frequency: 587.33, // D5
      startTimeOffset: 0.08,
      duration: 0.14,
      type: 'sine',
      peakGain: 0.1,
    });
    scheduleTone(ctx, {
      frequency: 880, // A5
      startTimeOffset: 0.18,
      duration: 0.24,
      type: 'triangle',
      peakGain: 0.09,
    });
  } catch {
    // Ignorar errores de audio en navegadores restringidos
  }
}

/**
 * Reproduce un efecto de sonido sintetizado estilo Speakerman / TV Man acorde a la emoción.
 */
export function playEmotionSound(emotion: Emotion): void {
  if (isMuted()) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    switch (emotion) {
      case 'feliz':
        // Speakerman upbeat bass groove + bright synth triad
        scheduleTone(ctx, {
          frequency: 146.83,
          endFrequency: 98.0,
          startTimeOffset: 0,
          duration: 0.11,
          type: 'triangle',
          peakGain: 0.12,
        });
        scheduleTone(ctx, {
          frequency: 523.25,
          startTimeOffset: 0.04,
          duration: 0.09,
          type: 'square',
          peakGain: 0.06,
        });
        scheduleTone(ctx, {
          frequency: 659.25,
          startTimeOffset: 0.12,
          duration: 0.09,
          type: 'triangle',
          peakGain: 0.09,
        });
        scheduleTone(ctx, {
          frequency: 783.99,
          startTimeOffset: 0.2,
          duration: 0.18,
          type: 'triangle',
          peakGain: 0.11,
        });
        break;
      case 'triste':
        // TV CRT power-down descending tone
        scheduleTone(ctx, {
          frequency: 420.0,
          endFrequency: 180.0,
          startTimeOffset: 0,
          duration: 0.36,
          type: 'sine',
          peakGain: 0.09,
        });
        scheduleTone(ctx, {
          frequency: 210.0,
          endFrequency: 92.0,
          startTimeOffset: 0.06,
          duration: 0.3,
          type: 'triangle',
          peakGain: 0.07,
        });
        break;
      case 'ira':
        // Heavy Speakerman sonic bass rumble
        scheduleTone(ctx, {
          frequency: 138.59,
          endFrequency: 73.42,
          startTimeOffset: 0,
          duration: 0.14,
          type: 'sawtooth',
          peakGain: 0.09,
        });
        scheduleTone(ctx, {
          frequency: 123.47,
          endFrequency: 65.41,
          startTimeOffset: 0.11,
          duration: 0.18,
          type: 'sawtooth',
          peakGain: 0.09,
        });
        break;
      case 'miedo':
        // CRT signal glitch / trembling transmission
        scheduleTone(ctx, {
          frequency: 466.16,
          startTimeOffset: 0,
          duration: 0.06,
          type: 'square',
          peakGain: 0.05,
        });
        scheduleTone(ctx, {
          frequency: 523.25,
          startTimeOffset: 0.06,
          duration: 0.06,
          type: 'square',
          peakGain: 0.05,
        });
        scheduleTone(ctx, {
          frequency: 440.0,
          startTimeOffset: 0.12,
          duration: 0.06,
          type: 'square',
          peakGain: 0.05,
        });
        scheduleTone(ctx, {
          frequency: 493.88,
          startTimeOffset: 0.18,
          duration: 0.11,
          type: 'sine',
          peakGain: 0.07,
        });
        break;
      case 'asco':
        // Warped low speaker distortion sweep
        scheduleTone(ctx, {
          frequency: 290.0,
          endFrequency: 135.0,
          startTimeOffset: 0,
          duration: 0.24,
          type: 'sawtooth',
          peakGain: 0.07,
        });
        break;
      case 'sorpresa':
        // Sharp Alliance alert sweep
        scheduleTone(ctx, {
          frequency: 440.0,
          endFrequency: 1174.66,
          startTimeOffset: 0,
          duration: 0.2,
          type: 'triangle',
          peakGain: 0.11,
        });
        scheduleTone(ctx, {
          frequency: 1567.98,
          startTimeOffset: 0.16,
          duration: 0.12,
          type: 'sine',
          peakGain: 0.08,
        });
        break;
    }
  } catch {
    // Ignorar errores de audio
  }
}

/**
 * Reproduce un suave zumbido de reposo CRT / cuna cuando se toca un avatar dormido.
 */
export function playSleepSound(): void {
  if (isMuted()) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    scheduleTone(ctx, {
      frequency: 293.66, // D4
      endFrequency: 349.23, // F4
      startTimeOffset: 0,
      duration: 0.36,
      type: 'sine',
      peakGain: 0.05,
    });
  } catch {
    // Ignorar errores de audio
  }
}

/**
 * Reproduce un clic táctil de radio de La Alianza al reactivar el sonido.
 */
export function playToggleSound(): void {
  if (isMuted()) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    scheduleTone(ctx, {
      frequency: 698.46, // F5
      startTimeOffset: 0,
      duration: 0.07,
      type: 'triangle',
      peakGain: 0.08,
    });
    scheduleTone(ctx, {
      frequency: 1046.5, // C6
      startTimeOffset: 0.06,
      duration: 0.09,
      type: 'sine',
      peakGain: 0.07,
    });
  } catch {
    // Ignorar errores de audio
  }
}

/**
 * Reproduce el efecto combinado de Teletransporte Morado de TV Man + Bajo Speakerman
 * al activar el portal entre Colombia y España.
 */
export function playRocketBoostSound(): void {
  if (isMuted()) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    // Speakerman bass shockwave
    scheduleTone(ctx, {
      frequency: 185,
      endFrequency: 58,
      startTimeOffset: 0,
      duration: 0.28,
      type: 'triangle',
      peakGain: 0.15,
    });
    // TV Man purple teleport reverse-warp shimmer
    scheduleTone(ctx, {
      frequency: 220,
      endFrequency: 987.77,
      startTimeOffset: 0.06,
      duration: 0.36,
      type: 'sawtooth',
      peakGain: 0.06,
    });
    scheduleTone(ctx, {
      frequency: 659.25,
      endFrequency: 1318.51,
      startTimeOffset: 0.24,
      duration: 0.24,
      type: 'sine',
      peakGain: 0.1,
    });
  } catch {
    // Ignorar errores de audio
  }
}

/**
 * Reproduce un efecto de evolución / transformación épico según el nivel y personaje
 * (Speakerman: pulso de bajo + cañón sónico; TV Man: carga CRT + acorde de energía violeta).
 */
export function playEvolutionSound(level: EvolutionLevel, prefix: ClockPrefix): void {
  if (isMuted()) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    if (level === 1) {
      // Vuelta a forma base
      scheduleTone(ctx, {
        frequency: 523.25,
        endFrequency: 261.63,
        startTimeOffset: 0,
        duration: 0.22,
        type: 'triangle',
        peakGain: 0.09,
      });
      return;
    }

    if (level === 2) {
      // Evolución intermedia (Dark Speakerman / Large TV Man)
      scheduleTone(ctx, {
        frequency: prefix === 'co' ? 160 : 220,
        endFrequency: prefix === 'co' ? 440 : 620,
        startTimeOffset: 0,
        duration: 0.26,
        type: 'sawtooth',
        peakGain: 0.08,
      });
      scheduleTone(ctx, {
        frequency: 783.99,
        startTimeOffset: 0.18,
        duration: 0.2,
        type: 'triangle',
        peakGain: 0.11,
      });
      return;
    }

    // Nivel 3: ¡MODO TITÁN! (Titan Speakerman / Titan TV Man)
    // Sub-bass Titan boom
    scheduleTone(ctx, {
      frequency: prefix === 'co' ? 130 : 110,
      endFrequency: 48,
      startTimeOffset: 0,
      duration: 0.45,
      type: 'sawtooth',
      peakGain: 0.14,
    });
    // Rising core charge
    scheduleTone(ctx, {
      frequency: 220,
      endFrequency: prefix === 'co' ? 880 : 1046.5,
      startTimeOffset: 0.08,
      duration: 0.36,
      type: 'triangle',
      peakGain: 0.11,
    });
    // Heroic Titan power chord
    scheduleTone(ctx, {
      frequency: 523.25,
      startTimeOffset: 0.3,
      duration: 0.34,
      type: 'triangle',
      peakGain: 0.1,
    });
    scheduleTone(ctx, {
      frequency: 783.99,
      startTimeOffset: 0.32,
      duration: 0.36,
      type: 'sine',
      peakGain: 0.1,
    });
    scheduleTone(ctx, {
      frequency: 1046.5,
      startTimeOffset: 0.34,
      duration: 0.38,
      type: 'sine',
      peakGain: 0.09,
    });
  } catch {
    // Ignorar errores de audio
  }
}

/**
 * Onda sónica grave + resonancia de parlante para Elliot Speakerman.
 */
export function playSonicBlastSound(level: EvolutionLevel = 1): void {
  if (isMuted()) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const startFreq = level === 3 ? 115 : level === 2 ? 145 : 175;
    scheduleTone(ctx, {
      frequency: startFreq,
      endFrequency: 46,
      startTimeOffset: 0,
      duration: 0.36,
      type: 'sawtooth',
      peakGain: 0.14,
    });
    scheduleTone(ctx, {
      frequency: 330,
      endFrequency: 660,
      startTimeOffset: 0.05,
      duration: 0.24,
      type: 'triangle',
      peakGain: 0.1,
    });
  } catch {
    // Ignorar errores de audio
  }
}

/**
 * Rayo hipnótico violeta CRT para Papá TV Man.
 */
export function playTvHypnoBeamSound(level: EvolutionLevel = 1): void {
  if (isMuted()) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const base = level === 3 ? 330 : 440;
    scheduleTone(ctx, {
      frequency: base,
      endFrequency: base * 2.1,
      startTimeOffset: 0,
      duration: 0.28,
      type: 'sine',
      peakGain: 0.11,
    });
    scheduleTone(ctx, {
      frequency: base * 1.5,
      endFrequency: base * 0.85,
      startTimeOffset: 0.08,
      duration: 0.3,
      type: 'triangle',
      peakGain: 0.09,
    });
  } catch {
    // Ignorar errores de audio
  }
}

/**
 * Ataque combinado épico Speakerman + TV Man (Combo de La Alianza).
 */
export function playComboBeamSound(): void {
  if (isMuted()) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    scheduleTone(ctx, { frequency: 120, endFrequency: 45, startTimeOffset: 0, duration: 0.5, type: 'sawtooth', peakGain: 0.15 });
    scheduleTone(ctx, { frequency: 261.63, endFrequency: 1046.5, startTimeOffset: 0.06, duration: 0.35, type: 'triangle', peakGain: 0.12 });
    scheduleTone(ctx, { frequency: 523.25, startTimeOffset: 0.26, duration: 0.35, type: 'triangle', peakGain: 0.1 });
    scheduleTone(ctx, { frequency: 659.25, startTimeOffset: 0.28, duration: 0.35, type: 'sine', peakGain: 0.1 });
    scheduleTone(ctx, { frequency: 783.99, startTimeOffset: 0.3, duration: 0.38, type: 'sine', peakGain: 0.1 });
  } catch {
    // Ignorar errores de audio
  }
}

/**
 * Efecto cómico de descarga ("flush") + pop sónico al derrotar un invasor Skibidi.
 */
export function playSkibidiFlushSound(): void {
  if (isMuted()) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    scheduleTone(ctx, {
      frequency: 620,
      endFrequency: 140,
      startTimeOffset: 0,
      duration: 0.22,
      type: 'sawtooth',
      peakGain: 0.09,
    });
    scheduleTone(ctx, {
      frequency: 880,
      endFrequency: 1318.51,
      startTimeOffset: 0.14,
      duration: 0.14,
      type: 'triangle',
      peakGain: 0.1,
    });
  } catch {
    // Ignorar errores de audio
  }
}

/**
 * Alerta rápida de dos pulsos al iniciar una oleada Skibidi.
 */
export function playAlertSirenSound(): void {
  if (isMuted()) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    scheduleTone(ctx, { frequency: 520, endFrequency: 780, startTimeOffset: 0, duration: 0.18, type: 'sawtooth', peakGain: 0.09 });
    scheduleTone(ctx, { frequency: 520, endFrequency: 880, startTimeOffset: 0.22, duration: 0.2, type: 'sawtooth', peakGain: 0.1 });
  } catch {
    // Ignorar errores de audio
  }
}

/**
 * Efecto distintivo al tocar cameos del escenario (Plungerman, G-Man, Dron, Helicóptero).
 */
export function playCameoSound(kind: 'plungerman' | 'gman' | 'drone' | 'heli'): void {
  if (isMuted()) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    if (kind === 'plungerman') {
      scheduleTone(ctx, { frequency: 330, endFrequency: 660, startTimeOffset: 0, duration: 0.16, type: 'triangle', peakGain: 0.11 });
      scheduleTone(ctx, { frequency: 880, startTimeOffset: 0.12, duration: 0.16, type: 'sine', peakGain: 0.09 });
    } else if (kind === 'gman') {
      scheduleTone(ctx, { frequency: 190, endFrequency: 95, startTimeOffset: 0, duration: 0.28, type: 'sawtooth', peakGain: 0.1 });
      scheduleTone(ctx, { frequency: 740, endFrequency: 310, startTimeOffset: 0.08, duration: 0.22, type: 'square', peakGain: 0.06 });
    } else if (kind === 'drone') {
      scheduleTone(ctx, { frequency: 980, startTimeOffset: 0, duration: 0.07, type: 'sine', peakGain: 0.09 });
      scheduleTone(ctx, { frequency: 1320, startTimeOffset: 0.08, duration: 0.1, type: 'sine', peakGain: 0.09 });
    } else {
      scheduleTone(ctx, { frequency: 240, endFrequency: 360, startTimeOffset: 0, duration: 0.14, type: 'triangle', peakGain: 0.09 });
      scheduleTone(ctx, { frequency: 360, endFrequency: 260, startTimeOffset: 0.14, duration: 0.16, type: 'triangle', peakGain: 0.08 });
    }
  } catch {
    // Ignorar errores de audio
  }
}

/**
 * Fanfarria festiva al resolver un reto del reloj o terminar una oleada.
 */
export function playVictoryFanfare(): void {
  if (isMuted()) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    scheduleTone(ctx, { frequency: 523.25, startTimeOffset: 0, duration: 0.12, type: 'triangle', peakGain: 0.11 });
    scheduleTone(ctx, { frequency: 659.25, startTimeOffset: 0.1, duration: 0.12, type: 'triangle', peakGain: 0.11 });
    scheduleTone(ctx, { frequency: 783.99, startTimeOffset: 0.2, duration: 0.12, type: 'triangle', peakGain: 0.12 });
    scheduleTone(ctx, { frequency: 1046.5, startTimeOffset: 0.3, duration: 0.34, type: 'triangle', peakGain: 0.13 });
  } catch {
    // Ignorar errores de audio
  }
}

/**
 * Aviso suave y amigable cuando hay que ajustar las agujas del reloj.
 */
export function playGentleHintSound(): void {
  if (isMuted()) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    scheduleTone(ctx, { frequency: 349.23, startTimeOffset: 0, duration: 0.12, type: 'sine', peakGain: 0.08 });
    scheduleTone(ctx, { frequency: 311.13, startTimeOffset: 0.11, duration: 0.18, type: 'sine', peakGain: 0.07 });
  } catch {
    // Ignorar errores de audio
  }
}

/**
 * Destello corto al mover el simulador de tiempo.
 */
export function playTimeWarpSound(): void {
  if (isMuted()) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    scheduleTone(ctx, { frequency: 410, endFrequency: 640, startTimeOffset: 0, duration: 0.08, type: 'sine', peakGain: 0.045 });
  } catch {
    // Ignorar errores de audio
  }
}

export type SoundboardPadId = 'bass' | 'drop' | 'warp' | 'siren' | 'titan' | 'groove';

/**
 * Reproduce un pad musical/SFX de la Mesa Sónica de Speakerman.
 */
export function playSoundboardPad(padId: SoundboardPadId): void {
  if (isMuted()) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    switch (padId) {
      case 'bass':
        scheduleTone(ctx, { frequency: 150, endFrequency: 44, startTimeOffset: 0, duration: 0.28, type: 'sine', peakGain: 0.18 });
        break;
      case 'drop':
        scheduleTone(ctx, { frequency: 220, endFrequency: 65, startTimeOffset: 0, duration: 0.34, type: 'sawtooth', peakGain: 0.13 });
        scheduleTone(ctx, { frequency: 440, endFrequency: 110, startTimeOffset: 0.04, duration: 0.28, type: 'triangle', peakGain: 0.09 });
        break;
      case 'warp':
        scheduleTone(ctx, { frequency: 320, endFrequency: 1180, startTimeOffset: 0, duration: 0.26, type: 'sine', peakGain: 0.11 });
        break;
      case 'siren':
        playAlertSirenSound();
        break;
      case 'titan':
        playEvolutionSound(3, 'co');
        break;
      case 'groove':
        scheduleTone(ctx, { frequency: 261.63, startTimeOffset: 0, duration: 0.1, type: 'triangle', peakGain: 0.11 });
        scheduleTone(ctx, { frequency: 392.0, startTimeOffset: 0.1, duration: 0.1, type: 'triangle', peakGain: 0.11 });
        scheduleTone(ctx, { frequency: 523.25, startTimeOffset: 0.2, duration: 0.16, type: 'sine', peakGain: 0.11 });
        break;
    }
  } catch {
    // Ignorar errores de audio
  }
}
