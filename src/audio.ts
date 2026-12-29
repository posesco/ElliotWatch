import type { ClockPrefix, EvolutionLevel } from './types';

export const MUTE_STORAGE_KEY = 'elliot-watch-muted';

let memoryMutedFallback = false;
let sharedAudioContext: AudioContext | null = null;
let sharedAudioContextCtor: unknown = null;

const masterBusCache = new WeakMap<AudioContext, AudioNode>();
const noiseBufferCache = new WeakMap<AudioContext, AudioBuffer>();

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

  const win = window as WindowWithWebkitAudio;
  const AudioCtx = win.AudioContext ?? win.webkitAudioContext;
  if (!AudioCtx) {
    return null;
  }

  if (
    sharedAudioContext &&
    sharedAudioContext.state !== 'closed' &&
    sharedAudioContextCtor === AudioCtx
  ) {
    if (sharedAudioContext.state === 'suspended' && typeof sharedAudioContext.resume === 'function') {
      void sharedAudioContext.resume().catch(() => {});
    }
    return sharedAudioContext;
  }

  try {
    sharedAudioContext = new AudioCtx();
    sharedAudioContextCtor = AudioCtx;
    if (sharedAudioContext.state === 'suspended' && typeof sharedAudioContext.resume === 'function') {
      void sharedAudioContext.resume().catch(() => {});
    }
    return sharedAudioContext;
  } catch {
    return null;
  }
}

function setAudioParam(param: AudioParam | undefined, value: number, time: number): void {
  if (!param) return;
  if (typeof param.setValueAtTime === 'function') {
    param.setValueAtTime(value, time);
  } else {
    param.value = value;
  }
}

/**
 * Devuelve un bus maestro con `DynamicsCompressorNode` (limitador suave)
 * para evitar distorsión/clipping al tocar múltiples pads o batallas en tablet.
 */
function getMasterOutput(ctx: AudioContext): AudioNode {
  const cached = masterBusCache.get(ctx);
  if (cached) {
    return cached;
  }

  if (typeof ctx.createDynamicsCompressor === 'function') {
    try {
      const compressor = ctx.createDynamicsCompressor();
      const now = ctx.currentTime ?? 0;
      setAudioParam(compressor.threshold, -12, now);
      setAudioParam(compressor.knee, 18, now);
      setAudioParam(compressor.ratio, 8, now);
      setAudioParam(compressor.attack, 0.003, now);
      setAudioParam(compressor.release, 0.14, now);
      compressor.connect(ctx.destination);
      masterBusCache.set(ctx, compressor);
      return compressor;
    } catch {
      // Respaldo seguro en navegadores o mocks sin DynamicsCompressorNode
    }
  }

  masterBusCache.set(ctx, ctx.destination);
  return ctx.destination;
}

/**
 * Genera y almacena en caché un `AudioBuffer` de ruido blanco reutilizable
 * para cajas sónicas, hi-hats, estática CRT, explosiones y descargas Skibidi.
 */
export function getNoiseBuffer(ctx: AudioContext, durationSeconds = 1.0): AudioBuffer | null {
  const cached = noiseBufferCache.get(ctx);
  if (cached) {
    return cached;
  }

  if (typeof ctx.createBuffer !== 'function') {
    return null;
  }

  try {
    const sampleRate = ctx.sampleRate || 44100;
    const length = Math.max(1, Math.floor(sampleRate * durationSeconds));
    const buffer = ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    noiseBufferCache.set(ctx, buffer);
    return buffer;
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
  attack?: number;
  detune?: number;
  filterType?: BiquadFilterType;
  filterFrequency?: number;
  filterEndFrequency?: number;
  filterQ?: number;
}

function scheduleTone(ctx: AudioContext, options: ToneOptions): void {
  const {
    frequency,
    endFrequency,
    startTimeOffset = 0,
    duration,
    type = 'sine',
    peakGain = 0.12,
    attack,
    detune,
    filterType,
    filterFrequency,
    filterEndFrequency,
    filterQ = 1.2,
  } = options;

  const startTime = ctx.currentTime + startTimeOffset;
  const stopTime = startTime + duration;
  const attackTime = attack ?? Math.min(0.02, duration * 0.25);

  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  const masterOut = getMasterOutput(ctx);

  osc.type = type;
  osc.frequency.setValueAtTime(frequency, startTime);
  if (endFrequency !== undefined && endFrequency > 0) {
    osc.frequency.exponentialRampToValueAtTime(endFrequency, stopTime);
  }
  if (detune !== undefined && osc.detune) {
    setAudioParam(osc.detune, detune, startTime);
  }

  gain.gain.setValueAtTime(0.0001, startTime);
  gain.gain.linearRampToValueAtTime(peakGain, startTime + attackTime);
  gain.gain.exponentialRampToValueAtTime(0.0001, stopTime);

  if (filterType && filterFrequency && typeof ctx.createBiquadFilter === 'function') {
    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(filterFrequency, startTime);
    if (filterEndFrequency !== undefined && filterEndFrequency > 0) {
      filter.frequency.exponentialRampToValueAtTime(filterEndFrequency, stopTime);
    }
    setAudioParam(filter.Q, filterQ, startTime);
    osc.connect(filter);
    filter.connect(gain);
  } else {
    osc.connect(gain);
  }

  gain.connect(masterOut);
  osc.start(startTime);
  osc.stop(stopTime);
}

interface NoiseOptions {
  startTimeOffset?: number;
  duration: number;
  peakGain?: number;
  attack?: number;
  filterType?: BiquadFilterType;
  filterFrequency?: number;
  filterEndFrequency?: number;
  filterQ?: number;
}

function scheduleNoise(ctx: AudioContext, options: NoiseOptions): void {
  if (typeof ctx.createBufferSource !== 'function') {
    return;
  }
  const buffer = getNoiseBuffer(ctx);
  if (!buffer) {
    return;
  }

  const {
    startTimeOffset = 0,
    duration,
    peakGain = 0.1,
    attack,
    filterType = 'bandpass',
    filterFrequency = 1200,
    filterEndFrequency,
    filterQ = 1.4,
  } = options;

  const startTime = ctx.currentTime + startTimeOffset;
  const clampedDuration = Math.min(duration, buffer.duration || duration);
  const stopTime = startTime + clampedDuration;
  const attackTime = attack ?? Math.min(0.012, clampedDuration * 0.2);

  const source = ctx.createBufferSource();
  source.buffer = buffer;

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, startTime);
  gain.gain.linearRampToValueAtTime(peakGain, startTime + attackTime);
  gain.gain.exponentialRampToValueAtTime(0.0001, stopTime);

  const masterOut = getMasterOutput(ctx);

  if (typeof ctx.createBiquadFilter === 'function') {
    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(filterFrequency, startTime);
    if (filterEndFrequency !== undefined && filterEndFrequency > 0) {
      filter.frequency.exponentialRampToValueAtTime(filterEndFrequency, stopTime);
    }
    setAudioParam(filter.Q, filterQ, startTime);
    source.connect(filter);
    filter.connect(gain);
  } else {
    source.connect(gain);
  }

  gain.connect(masterOut);
  source.start(startTime);
  source.stop(stopTime);
}

/**
 * Reproduce un golpe de bajo Speakerman seguido de un timbre de señal CRT de La Alianza.
 */
export function playClockChime(): void {
  if (isMuted()) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    scheduleTone(ctx, {
      frequency: 135,
      endFrequency: 58,
      startTimeOffset: 0,
      duration: 0.16,
      type: 'triangle',
      peakGain: 0.15,
    });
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
    scheduleTone(ctx, {
      frequency: 185,
      endFrequency: 52,
      startTimeOffset: 0,
      duration: 0.28,
      type: 'triangle',
      peakGain: 0.16,
    });
    scheduleNoise(ctx, {
      startTimeOffset: 0.04,
      duration: 0.34,
      peakGain: 0.08,
      filterType: 'bandpass',
      filterFrequency: 420,
      filterEndFrequency: 2400,
      filterQ: 2.2,
    });
    scheduleTone(ctx, {
      frequency: 220,
      endFrequency: 987.77,
      startTimeOffset: 0.06,
      duration: 0.36,
      type: 'sawtooth',
      peakGain: 0.07,
      filterType: 'lowpass',
      filterFrequency: 2400,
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
      scheduleTone(ctx, {
        frequency: prefix === 'co' ? 160 : 220,
        endFrequency: prefix === 'co' ? 440 : 620,
        startTimeOffset: 0,
        duration: 0.26,
        type: 'sawtooth',
        peakGain: 0.09,
        filterType: 'lowpass',
        filterFrequency: 1800,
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

    // Nivel 3: Modo Titán (Titan Speakerman / Titan TV Man)
    scheduleTone(ctx, {
      frequency: prefix === 'co' ? 130 : 110,
      endFrequency: 42,
      startTimeOffset: 0,
      duration: 0.48,
      type: 'sawtooth',
      peakGain: 0.16,
      filterType: 'lowpass',
      filterFrequency: 950,
      filterEndFrequency: 240,
    });
    scheduleNoise(ctx, {
      startTimeOffset: 0.02,
      duration: 0.34,
      peakGain: 0.09,
      filterType: 'bandpass',
      filterFrequency: 500,
      filterEndFrequency: 2200,
      filterQ: 1.6,
    });
    scheduleTone(ctx, {
      frequency: 220,
      endFrequency: prefix === 'co' ? 880 : 1046.5,
      startTimeOffset: 0.08,
      duration: 0.36,
      type: 'triangle',
      peakGain: 0.12,
    });
    scheduleTone(ctx, {
      frequency: 523.25,
      startTimeOffset: 0.3,
      duration: 0.34,
      type: 'triangle',
      peakGain: 0.11,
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
 * Onda sónica profunda con sub-bajo, barrido filtrado y ráfaga de aire para Elliot Speakerman.
 */
export function playSonicBlastSound(level: EvolutionLevel = 1): void {
  if (isMuted()) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const subStart = level === 3 ? 112 : level === 2 ? 136 : 162;
    const subEnd = level === 3 ? 34 : level === 2 ? 40 : 48;
    const blastDuration = level === 3 ? 0.46 : 0.36;

    // Sub-bass speaker punch
    scheduleTone(ctx, {
      frequency: subStart,
      endFrequency: subEnd,
      startTimeOffset: 0,
      duration: blastDuration,
      type: 'sine',
      peakGain: 0.22,
      attack: 0.008,
    });
    // Aggressive filtered sawtooth body
    scheduleTone(ctx, {
      frequency: subStart * 1.4,
      endFrequency: subEnd * 1.25,
      startTimeOffset: 0,
      duration: blastDuration * 0.9,
      type: 'sawtooth',
      peakGain: 0.12,
      filterType: 'lowpass',
      filterFrequency: level === 3 ? 2400 : 1800,
      filterEndFrequency: 240,
      filterQ: 2.4,
    });
    // Sonic shockwave air burst
    scheduleNoise(ctx, {
      startTimeOffset: 0,
      duration: 0.24,
      peakGain: 0.13,
      filterType: 'bandpass',
      filterFrequency: 1400,
      filterEndFrequency: 320,
      filterQ: 1.8,
    });
    // High-energy harmonic chime
    scheduleTone(ctx, {
      frequency: level === 3 ? 440 : 330,
      endFrequency: level === 3 ? 880 : 660,
      startTimeOffset: 0.04,
      duration: 0.24,
      type: 'triangle',
      peakGain: 0.1,
    });
  } catch {
    // Ignorar errores de audio
  }
}

/**
 * Rayo hipnótico violeta CRT con estática de tubo y armónicos desfasados para Papá TV Man.
 */
export function playTvHypnoBeamSound(level: EvolutionLevel = 1): void {
  if (isMuted()) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const base = level === 3 ? 310 : level === 2 ? 380 : 440;
    const beamDuration = level === 3 ? 0.42 : 0.32;

    // Eerie CRT sub-hum
    scheduleTone(ctx, {
      frequency: base * 0.35,
      endFrequency: base * 0.28,
      startTimeOffset: 0,
      duration: beamDuration,
      type: 'sine',
      peakGain: 0.11,
    });
    // Hypnotic upward shimmer
    scheduleTone(ctx, {
      frequency: base,
      endFrequency: base * 2.2,
      startTimeOffset: 0,
      duration: beamDuration * 0.9,
      type: 'sine',
      peakGain: 0.12,
    });
    // Counter-sweeping harmonic twin
    scheduleTone(ctx, {
      frequency: base * 1.5,
      endFrequency: base * 0.82,
      startTimeOffset: 0.05,
      duration: beamDuration,
      type: 'triangle',
      peakGain: 0.1,
      detune: 14,
    });
    // Crisp CRT static hiss
    scheduleNoise(ctx, {
      startTimeOffset: 0.02,
      duration: beamDuration * 0.85,
      peakGain: 0.08,
      filterType: 'highpass',
      filterFrequency: 3200,
      filterEndFrequency: 5400,
      filterQ: 2.0,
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
    // Titan sub-bass quake
    scheduleTone(ctx, {
      frequency: 125,
      endFrequency: 36,
      startTimeOffset: 0,
      duration: 0.56,
      type: 'sine',
      peakGain: 0.22,
      attack: 0.01,
    });
    scheduleTone(ctx, {
      frequency: 140,
      endFrequency: 48,
      startTimeOffset: 0,
      duration: 0.5,
      type: 'sawtooth',
      peakGain: 0.13,
      filterType: 'lowpass',
      filterFrequency: 2200,
      filterEndFrequency: 280,
      filterQ: 2.2,
    });
    // Plasma beam surge noise
    scheduleNoise(ctx, {
      startTimeOffset: 0.02,
      duration: 0.44,
      peakGain: 0.14,
      filterType: 'bandpass',
      filterFrequency: 600,
      filterEndFrequency: 2800,
      filterQ: 1.5,
    });
    // Dual harmonic charge sweep
    scheduleTone(ctx, {
      frequency: 261.63,
      endFrequency: 1046.5,
      startTimeOffset: 0.06,
      duration: 0.36,
      type: 'triangle',
      peakGain: 0.12,
    });
    // Alliance victory triad
    scheduleTone(ctx, { frequency: 523.25, startTimeOffset: 0.26, duration: 0.36, type: 'triangle', peakGain: 0.1 });
    scheduleTone(ctx, { frequency: 659.25, startTimeOffset: 0.28, duration: 0.36, type: 'sine', peakGain: 0.1 });
    scheduleTone(ctx, { frequency: 783.99, startTimeOffset: 0.3, duration: 0.38, type: 'sine', peakGain: 0.1 });
    scheduleTone(ctx, { frequency: 1046.5, startTimeOffset: 0.32, duration: 0.4, type: 'triangle', peakGain: 0.09 });
  } catch {
    // Ignorar errores de audio
  }
}

/**
 * Efecto épico de descarga ("flush") con remolino filtrado de ruido + pop sónico al derrotar un invasor Skibidi.
 */
export function playSkibidiFlushSound(): void {
  if (isMuted()) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    // Swirling water/air bandpass noise swoosh
    scheduleNoise(ctx, {
      startTimeOffset: 0,
      duration: 0.28,
      peakGain: 0.14,
      filterType: 'bandpass',
      filterFrequency: 1650,
      filterEndFrequency: 260,
      filterQ: 3.2,
    });
    // Comedic descending flush spiral
    scheduleTone(ctx, {
      frequency: 660,
      endFrequency: 115,
      startTimeOffset: 0,
      duration: 0.24,
      type: 'sawtooth',
      peakGain: 0.1,
      filterType: 'lowpass',
      filterFrequency: 1900,
      filterEndFrequency: 320,
    });
    // Crisp sub thump
    scheduleTone(ctx, {
      frequency: 150,
      endFrequency: 55,
      startTimeOffset: 0.02,
      duration: 0.14,
      type: 'sine',
      peakGain: 0.14,
    });
    // Victory pop harmonic
    scheduleTone(ctx, {
      frequency: 880,
      endFrequency: 1396.91,
      startTimeOffset: 0.15,
      duration: 0.15,
      type: 'triangle',
      peakGain: 0.11,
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
    scheduleTone(ctx, {
      frequency: 520,
      endFrequency: 780,
      startTimeOffset: 0,
      duration: 0.18,
      type: 'sawtooth',
      peakGain: 0.1,
      filterType: 'bandpass',
      filterFrequency: 1200,
    });
    scheduleTone(ctx, {
      frequency: 520,
      endFrequency: 880,
      startTimeOffset: 0.22,
      duration: 0.2,
      type: 'sawtooth',
      peakGain: 0.11,
      filterType: 'bandpass',
      filterFrequency: 1400,
    });
  } catch {
    // Ignorar errores de audio
  }
}

/**
 * Cuerno de guerra profundo + sirena de alerta máxima al aparecer el jefe G-Toilet 4.0.
 */
export function playBossSirenSound(): void {
  if (isMuted()) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    // Deep menacing war-horn brass stack
    scheduleTone(ctx, {
      frequency: 82.41, // E2
      endFrequency: 73.42, // D2
      startTimeOffset: 0,
      duration: 0.65,
      type: 'sawtooth',
      peakGain: 0.16,
      attack: 0.04,
      filterType: 'lowpass',
      filterFrequency: 320,
      filterEndFrequency: 980,
      filterQ: 2.5,
    });
    scheduleTone(ctx, {
      frequency: 83.2,
      endFrequency: 74.1,
      startTimeOffset: 0.01,
      duration: 0.64,
      type: 'sawtooth',
      peakGain: 0.13,
      attack: 0.04,
      detune: 12,
      filterType: 'lowpass',
      filterFrequency: 420,
      filterEndFrequency: 1100,
    });
    // Urgent high warning siren pulses
    scheduleTone(ctx, {
      frequency: 460,
      endFrequency: 840,
      startTimeOffset: 0.08,
      duration: 0.24,
      type: 'square',
      peakGain: 0.07,
      filterType: 'bandpass',
      filterFrequency: 1100,
    });
    scheduleTone(ctx, {
      frequency: 460,
      endFrequency: 920,
      startTimeOffset: 0.36,
      duration: 0.26,
      type: 'square',
      peakGain: 0.08,
      filterType: 'bandpass',
      filterFrequency: 1250,
    });
  } catch {
    // Ignorar errores de audio
  }
}

/**
 * Crujido metálico de armadura + impacto láser al golpear a un jefe G-Toilet o Astro blindado.
 */
export function playBossHitSound(): void {
  if (isMuted()) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    // Metallic armor crunch noise
    scheduleNoise(ctx, {
      startTimeOffset: 0,
      duration: 0.16,
      peakGain: 0.15,
      attack: 0.004,
      filterType: 'bandpass',
      filterFrequency: 2100,
      filterEndFrequency: 700,
      filterQ: 2.6,
    });
    // Heavy sub impact
    scheduleTone(ctx, {
      frequency: 170,
      endFrequency: 48,
      startTimeOffset: 0,
      duration: 0.15,
      type: 'sine',
      peakGain: 0.19,
      attack: 0.004,
    });
    // Metallic clang overtone + laser zap
    scheduleTone(ctx, {
      frequency: 980,
      endFrequency: 220,
      startTimeOffset: 0,
      duration: 0.14,
      type: 'sawtooth',
      peakGain: 0.1,
      filterType: 'bandpass',
      filterFrequency: 1500,
    });
    scheduleTone(ctx, {
      frequency: 620,
      endFrequency: 490,
      startTimeOffset: 0.02,
      duration: 0.12,
      type: 'square',
      peakGain: 0.06,
    });
  } catch {
    // Ignorar errores de audio
  }
}

/**
 * Explosión masiva sub-grave seguida de fanfarria triunfal de La Alianza al derrotar al jefe.
 */
export function playBossDefeatSound(): void {
  if (isMuted()) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    // Massive sub-bass explosion
    scheduleTone(ctx, {
      frequency: 120,
      endFrequency: 28,
      startTimeOffset: 0,
      duration: 0.62,
      type: 'sine',
      peakGain: 0.24,
      attack: 0.006,
    });
    scheduleNoise(ctx, {
      startTimeOffset: 0,
      duration: 0.58,
      peakGain: 0.2,
      attack: 0.008,
      filterType: 'lowpass',
      filterFrequency: 1800,
      filterEndFrequency: 110,
      filterQ: 1.4,
    });
    // Secondary debris crackle
    scheduleNoise(ctx, {
      startTimeOffset: 0.14,
      duration: 0.34,
      peakGain: 0.12,
      filterType: 'bandpass',
      filterFrequency: 950,
      filterEndFrequency: 280,
      filterQ: 1.8,
    });
    // Celebratory Alliance heroic fanfare
    scheduleTone(ctx, { frequency: 523.25, startTimeOffset: 0.34, duration: 0.14, type: 'triangle', peakGain: 0.12 });
    scheduleTone(ctx, { frequency: 659.25, startTimeOffset: 0.45, duration: 0.14, type: 'triangle', peakGain: 0.12 });
    scheduleTone(ctx, { frequency: 783.99, startTimeOffset: 0.56, duration: 0.16, type: 'triangle', peakGain: 0.13 });
    scheduleTone(ctx, { frequency: 1046.5, startTimeOffset: 0.68, duration: 0.42, type: 'triangle', peakGain: 0.14 });
    scheduleTone(ctx, { frequency: 523.25, startTimeOffset: 0.68, duration: 0.42, type: 'sine', peakGain: 0.1 });
  } catch {
    // Ignorar errores de audio
  }
}

/**
 * Impulso hiperespacial sci-fi de los Astro Interceptors al hacer warp en pantalla.
 */
export function playAstroWarpSound(): void {
  if (isMuted()) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    // Filtered sci-fi whoosh sweep
    scheduleNoise(ctx, {
      startTimeOffset: 0,
      duration: 0.32,
      peakGain: 0.13,
      filterType: 'bandpass',
      filterFrequency: 360,
      filterEndFrequency: 2900,
      filterQ: 3.4,
    });
    // Hyper-drive rising shimmer
    scheduleTone(ctx, {
      frequency: 210,
      endFrequency: 1420,
      startTimeOffset: 0,
      duration: 0.22,
      type: 'sine',
      peakGain: 0.12,
    });
    // Warp snap-down tail
    scheduleTone(ctx, {
      frequency: 1380,
      endFrequency: 340,
      startTimeOffset: 0.18,
      duration: 0.18,
      type: 'triangle',
      peakGain: 0.1,
    });
  } catch {
    // Ignorar errores de audio
  }
}

/**
 * Martillo orbital del núcleo azul de Titan Cameraman: carga energética + impacto sísmico.
 */
export function playTitanOrbitalSound(): void {
  if (isMuted()) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    // Blue-core orbital charge rise
    scheduleTone(ctx, {
      frequency: 180,
      endFrequency: 740,
      startTimeOffset: 0,
      duration: 0.18,
      type: 'sawtooth',
      peakGain: 0.1,
      filterType: 'lowpass',
      filterFrequency: 2200,
    });
    // Colossal hammer impact boom
    scheduleTone(ctx, {
      frequency: 135,
      endFrequency: 30,
      startTimeOffset: 0.14,
      duration: 0.52,
      type: 'sine',
      peakGain: 0.25,
      attack: 0.005,
    });
    scheduleNoise(ctx, {
      startTimeOffset: 0.14,
      duration: 0.42,
      peakGain: 0.19,
      attack: 0.006,
      filterType: 'lowpass',
      filterFrequency: 2200,
      filterEndFrequency: 160,
      filterQ: 1.5,
    });
    // Crystalline blue-core resonance ring
    scheduleTone(ctx, {
      frequency: 587.33,
      endFrequency: 880,
      startTimeOffset: 0.18,
      duration: 0.32,
      type: 'triangle',
      peakGain: 0.11,
    });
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

export type SoundboardPadId =
  | 'bass'
  | 'snare'
  | 'hihat'
  | 'titan-horn'
  | 'tv-warp'
  | 'plunger'
  | 'laser'
  | 'skibidi-drop'
  | 'kick'
  | 'horn'
  | 'tv-glitch'
  | 'drop'
  | 'warp'
  | 'siren'
  | 'titan'
  | 'groove';

/**
 * Reproduce un pad musical/SFX del Estudio DJ de Speakerman.
 * Soporta los 8 pads del estudio y los alias anteriores para compatibilidad total.
 */
export function playSoundboardPad(padId: SoundboardPadId): void {
  if (isMuted()) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    switch (padId) {
      case 'bass':
      case 'kick':
        // Punchy 808 Speakerman sub-kick + transient click
        scheduleTone(ctx, {
          frequency: 165,
          endFrequency: 42,
          startTimeOffset: 0,
          duration: 0.28,
          type: 'sine',
          peakGain: 0.24,
          attack: 0.004,
        });
        scheduleTone(ctx, {
          frequency: 620,
          endFrequency: 110,
          startTimeOffset: 0,
          duration: 0.045,
          type: 'triangle',
          peakGain: 0.12,
          attack: 0.002,
        });
        break;

      case 'snare':
        // Punchy sonic snare: tonal body + crisp filtered white noise snap
        scheduleTone(ctx, {
          frequency: 220,
          endFrequency: 115,
          startTimeOffset: 0,
          duration: 0.11,
          type: 'triangle',
          peakGain: 0.15,
          attack: 0.003,
        });
        scheduleNoise(ctx, {
          startTimeOffset: 0,
          duration: 0.17,
          peakGain: 0.18,
          attack: 0.002,
          filterType: 'bandpass',
          filterFrequency: 1850,
          filterEndFrequency: 1100,
          filterQ: 1.2,
        });
        break;

      case 'hihat':
        // Crisp metallic closed hi-hat
        scheduleNoise(ctx, {
          startTimeOffset: 0,
          duration: 0.065,
          peakGain: 0.13,
          attack: 0.001,
          filterType: 'highpass',
          filterFrequency: 7200,
          filterQ: 1.5,
        });
        scheduleTone(ctx, {
          frequency: 5400,
          endFrequency: 4100,
          startTimeOffset: 0,
          duration: 0.04,
          type: 'square',
          peakGain: 0.035,
          attack: 0.001,
        });
        break;

      case 'laser':
        // Titan laser zap
        scheduleTone(ctx, {
          frequency: 1480,
          endFrequency: 180,
          startTimeOffset: 0,
          duration: 0.22,
          type: 'sawtooth',
          peakGain: 0.13,
          attack: 0.004,
          filterType: 'bandpass',
          filterFrequency: 1900,
          filterEndFrequency: 420,
          filterQ: 2.2,
        });
        scheduleTone(ctx, {
          frequency: 880,
          endFrequency: 240,
          startTimeOffset: 0.02,
          duration: 0.18,
          type: 'sine',
          peakGain: 0.09,
        });
        break;

      case 'titan-horn':
      case 'horn':
      case 'titan':
        // Epic detuned Titan brass war-horn
        scheduleTone(ctx, {
          frequency: 110,
          endFrequency: 108,
          startTimeOffset: 0,
          duration: 0.42,
          type: 'sawtooth',
          peakGain: 0.14,
          attack: 0.025,
          filterType: 'lowpass',
          filterFrequency: 420,
          filterEndFrequency: 1450,
          filterQ: 2.0,
        });
        scheduleTone(ctx, {
          frequency: 111.2,
          endFrequency: 109.2,
          startTimeOffset: 0,
          duration: 0.42,
          type: 'sawtooth',
          peakGain: 0.12,
          attack: 0.025,
          detune: 14,
          filterType: 'lowpass',
          filterFrequency: 480,
          filterEndFrequency: 1650,
        });
        scheduleTone(ctx, {
          frequency: 220,
          startTimeOffset: 0.02,
          duration: 0.36,
          type: 'triangle',
          peakGain: 0.09,
        });
        break;

      case 'tv-warp':
      case 'tv-glitch':
      case 'warp':
        // TV Man CRT glitch & purple teleport shimmer
        scheduleTone(ctx, {
          frequency: 300,
          endFrequency: 1240,
          startTimeOffset: 0,
          duration: 0.24,
          type: 'sine',
          peakGain: 0.12,
        });
        scheduleTone(ctx, {
          frequency: 960,
          endFrequency: 320,
          startTimeOffset: 0.06,
          duration: 0.16,
          type: 'square',
          peakGain: 0.055,
        });
        scheduleNoise(ctx, {
          startTimeOffset: 0.01,
          duration: 0.18,
          peakGain: 0.09,
          filterType: 'highpass',
          filterFrequency: 3400,
        });
        break;

      case 'plunger':
        // Plungerman elastic boing + heroic pop
        scheduleTone(ctx, {
          frequency: 185,
          endFrequency: 560,
          startTimeOffset: 0,
          duration: 0.14,
          type: 'sine',
          peakGain: 0.16,
          attack: 0.005,
        });
        scheduleTone(ctx, {
          frequency: 560,
          endFrequency: 310,
          startTimeOffset: 0.11,
          duration: 0.14,
          type: 'triangle',
          peakGain: 0.12,
        });
        break;

      case 'skibidi-drop':
      case 'drop':
        // Massive Skibidi bass drop + filtered noise slam
        scheduleTone(ctx, {
          frequency: 240,
          endFrequency: 46,
          startTimeOffset: 0,
          duration: 0.38,
          type: 'sawtooth',
          peakGain: 0.16,
          filterType: 'lowpass',
          filterFrequency: 1900,
          filterEndFrequency: 210,
          filterQ: 2.6,
        });
        scheduleTone(ctx, {
          frequency: 120,
          endFrequency: 36,
          startTimeOffset: 0,
          duration: 0.4,
          type: 'sine',
          peakGain: 0.2,
        });
        scheduleNoise(ctx, {
          startTimeOffset: 0,
          duration: 0.22,
          peakGain: 0.12,
          filterType: 'bandpass',
          filterFrequency: 1200,
          filterEndFrequency: 280,
        });
        break;

      case 'siren':
        playAlertSirenSound();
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
