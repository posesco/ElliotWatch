import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  MUTE_STORAGE_KEY,
  isMuted,
  playClockChime,
  playEmotionSound,
  playSleepSound,
  playToggleSound,
  setMuted,
  toggleMuted,
} from '../audio';
import {
  formatSpokenTimeEs,
  numberToSpanishWords,
  speakClockStatus,
  stopSpeaking,
} from '../speech';

describe('formatSpokenTimeEs', () => {
  it('formats 1:00 PM (13:00) in Colombia with singular "es la una"', () => {
    expect(formatSpokenTimeEs('co', 13, 0, 'Elliot está almorzando')).toBe(
      'En Colombia es la una en punto de la tarde. Elliot está almorzando.',
    );
  });

  it('formats 15:15 in Spain with "y cuarto"', () => {
    expect(formatSpokenTimeEs('es', 15, 15, 'Papá está trabajando')).toBe(
      'En España son las tres y cuarto de la tarde. Papá está trabajando.',
    );
  });

  it('formats 08:30 in Colombia with "y media de la mañana"', () => {
    expect(formatSpokenTimeEs('co', 8, 30, 'Elliot está estudiando en el colegio')).toBe(
      'En Colombia son las ocho y media de la mañana. Elliot está estudiando en el colegio.',
    );
  });

  it('formats 21:45 in Spain with "y cuarenta y cinco de la noche"', () => {
    expect(formatSpokenTimeEs('es', 21, 45, 'Papá está durmiendo')).toBe(
      'En España son las nueve y cuarenta y cinco de la noche. Papá está durmiendo.',
    );
  });

  it('formats 00:05 in Spain with "doce y cinco de la madrugada"', () => {
    expect(formatSpokenTimeEs('es', 0, 5, 'Papá está durmiendo')).toBe(
      'En España son las doce y cinco de la madrugada. Papá está durmiendo.',
    );
  });

  it('formats numbers 16–29 (veinticinco) and 31–59 (treinta y dos, cincuenta y nueve)', () => {
    expect(numberToSpanishWords(16)).toBe('dieciséis');
    expect(numberToSpanishWords(25)).toBe('veinticinco');
    expect(numberToSpanishWords(32)).toBe('treinta y dos');
    expect(numberToSpanishWords(59)).toBe('cincuenta y nueve');

    expect(formatSpokenTimeEs('co', 10, 25)).toBe(
      'En Colombia son las diez y veinticinco de la mañana.',
    );
    expect(formatSpokenTimeEs('es', 14, 32)).toBe(
      'En España son las dos y treinta y dos de la tarde.',
    );
    expect(formatSpokenTimeEs('co', 20, 59)).toBe(
      'En Colombia son las ocho y cincuenta y nueve de la noche.',
    );
    expect(formatSpokenTimeEs('co', 1, 1)).toBe(
      'En Colombia es la una y un minuto de la madrugada.',
    );
  });
});

describe('audio mute state and speech synthesis guards', () => {
  beforeEach(() => {
    window.localStorage.clear();
    setMuted(false);
    vi.restoreAllMocks();
  });

  it('persists mute state in localStorage and toggles accurately', () => {
    expect(isMuted()).toBe(false);
    expect(window.localStorage.getItem(MUTE_STORAGE_KEY)).toBe('false');

    setMuted(true);
    expect(isMuted()).toBe(true);
    expect(window.localStorage.getItem(MUTE_STORAGE_KEY)).toBe('true');

    const afterToggle = toggleMuted();
    expect(afterToggle).toBe(false);
    expect(isMuted()).toBe(false);
    expect(window.localStorage.getItem(MUTE_STORAGE_KEY)).toBe('false');
  });

  it('safely no-ops speakClockStatus and sound helpers when muted or in jsdom', () => {
    const cancelSpy = vi.fn();
    const speakSpy = vi.fn();
    Object.defineProperty(window, 'speechSynthesis', {
      configurable: true,
      writable: true,
      value: {
        cancel: cancelSpy,
        speak: speakSpy,
        getVoices: () => [],
      },
    });

    setMuted(true);
    const onEnd = vi.fn();
    speakClockStatus('En Colombia es la una en punto de la tarde.', onEnd);

    expect(speakSpy).not.toHaveBeenCalled();
    expect(onEnd).toHaveBeenCalledTimes(1);

    expect(() => {
      playClockChime();
      playEmotionSound('feliz');
      playSleepSound();
      playToggleSound();
      stopSpeaking();
    }).not.toThrow();
  });

  it('speaks synchronously when synth is idle without triggering premature cancel and selects local Spanish voice', () => {
    const cancelSpy = vi.fn();
    const resumeSpy = vi.fn();
    const speakSpy = vi.fn();

    class MockUtterance {
      text: string;
      lang = '';
      voice: SpeechSynthesisVoice | null = null;
      volume = 1;
      rate = 1;
      pitch = 1;
      onend: (() => void) | null = null;
      onerror: (() => void) | null = null;
      constructor(text: string) {
        this.text = text;
      }
    }

    const fakeRemoteVoice = {
      lang: 'es-ES',
      localService: false,
      name: 'Google español',
    } as SpeechSynthesisVoice;
    const fakeLocalVoice = {
      lang: 'es-CO',
      localService: true,
      name: 'Local Español Colombia',
    } as SpeechSynthesisVoice;

    Object.defineProperty(globalThis, 'SpeechSynthesisUtterance', {
      configurable: true,
      writable: true,
      value: MockUtterance,
    });

    Object.defineProperty(window, 'speechSynthesis', {
      configurable: true,
      writable: true,
      value: {
        speaking: false,
        pending: false,
        paused: false,
        cancel: cancelSpy,
        resume: resumeSpy,
        speak: speakSpy,
        getVoices: () => [fakeRemoteVoice, fakeLocalVoice],
      },
    });

    setMuted(false);
    speakClockStatus('En Colombia son las tres en punto de la tarde.');

    expect(cancelSpy).not.toHaveBeenCalled();
    expect(speakSpy).toHaveBeenCalledTimes(1);
    const spokenUtterance = speakSpy.mock.calls[0]?.[0] as MockUtterance;
    expect(spokenUtterance.voice).toBe(fakeLocalVoice);
    expect(spokenUtterance.lang).toBe('es-CO');
  });
});
