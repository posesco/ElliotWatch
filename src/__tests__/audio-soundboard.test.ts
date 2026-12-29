import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as audio from '../audio';
import { resetProgress } from '../progression';
import {
  DJ_PRESET_GROOVES,
  DJ_TEMPOS,
  SEQUENCER_STEPS,
  SEQUENCER_TRACKS,
  SOUNDBOARD_PADS,
  initSoundboardModal,
} from '../soundboard';

interface MockAudioRecorder {
  oscillators: number;
  bufferSources: number;
  biquadFilters: number;
  compressors: number;
  buffersCreated: number;
}

function createMockAudioContextClass(recorder: MockAudioRecorder): typeof AudioContext {
  const makeParam = () => ({
    value: 0,
    setValueAtTime: vi.fn(),
    linearRampToValueAtTime: vi.fn(),
    exponentialRampToValueAtTime: vi.fn(),
  });

  class MockAudioContext {
    state: AudioContextState = 'running';
    currentTime = 0;
    sampleRate = 44100;
    destination = {} as AudioDestinationNode;

    resume = vi.fn(() => Promise.resolve());

    createOscillator = vi.fn(() => {
      recorder.oscillators += 1;
      return {
        type: 'sine',
        frequency: makeParam(),
        detune: makeParam(),
        connect: vi.fn(),
        start: vi.fn(),
        stop: vi.fn(),
      };
    });

    createGain = vi.fn(() => ({
      gain: makeParam(),
      connect: vi.fn(),
    }));

    createBiquadFilter = vi.fn(() => {
      recorder.biquadFilters += 1;
      return {
        type: 'lowpass',
        frequency: makeParam(),
        Q: makeParam(),
        connect: vi.fn(),
      };
    });

    createDynamicsCompressor = vi.fn(() => {
      recorder.compressors += 1;
      return {
        threshold: makeParam(),
        knee: makeParam(),
        ratio: makeParam(),
        attack: makeParam(),
        release: makeParam(),
        connect: vi.fn(),
      };
    });

    createBuffer = vi.fn((channels: number, length: number, sampleRate: number) => {
      recorder.buffersCreated += 1;
      const channelData = new Float32Array(length);
      return {
        numberOfChannels: channels,
        length,
        sampleRate,
        duration: length / sampleRate,
        getChannelData: vi.fn(() => channelData),
      };
    });

    createBufferSource = vi.fn(() => {
      recorder.bufferSources += 1;
      return {
        buffer: null,
        connect: vi.fn(),
        start: vi.fn(),
        stop: vi.fn(),
      };
    });
  }

  return MockAudioContext as unknown as typeof AudioContext;
}

describe('Pro Web Audio synth (src/audio.ts)', () => {
  let originalAudioContext: typeof AudioContext | undefined;
  let recorder: MockAudioRecorder;

  beforeEach(() => {
    window.localStorage.clear();
    audio.setMuted(false);
    originalAudioContext = window.AudioContext;
    recorder = {
      oscillators: 0,
      bufferSources: 0,
      biquadFilters: 0,
      compressors: 0,
      buffersCreated: 0,
    };
    window.AudioContext = createMockAudioContextClass(recorder);
  });

  afterEach(() => {
    window.AudioContext = originalAudioContext as typeof AudioContext;
    vi.restoreAllMocks();
  });

  it('plays all 5 new Skibidi/Astro/Titan SFX with compressor, noise buffer, and filters', () => {
    expect(() => audio.playBossSirenSound()).not.toThrow();
    expect(() => audio.playBossHitSound()).not.toThrow();
    expect(() => audio.playBossDefeatSound()).not.toThrow();
    expect(() => audio.playAstroWarpSound()).not.toThrow();
    expect(() => audio.playTitanOrbitalSound()).not.toThrow();

    expect(recorder.compressors).toBe(1);
    expect(recorder.buffersCreated).toBe(1); // Noise buffer cached across all calls
    expect(recorder.oscillators).toBeGreaterThanOrEqual(12);
    expect(recorder.bufferSources).toBeGreaterThanOrEqual(5);
    expect(recorder.biquadFilters).toBeGreaterThanOrEqual(8);
  });

  it('upgrades existing hero & flush SFX with layered noise and filters', () => {
    expect(() => audio.playSonicBlastSound(3)).not.toThrow();
    expect(() => audio.playTvHypnoBeamSound(3)).not.toThrow();
    expect(() => audio.playComboBeamSound()).not.toThrow();
    expect(() => audio.playSkibidiFlushSound()).not.toThrow();

    expect(recorder.bufferSources).toBeGreaterThanOrEqual(4);
    expect(recorder.biquadFilters).toBeGreaterThanOrEqual(5);
  });

  it('supports all 8 DJ pad IDs and backwards-compatible legacy aliases', () => {
    const allIds: audio.SoundboardPadId[] = [
      'bass',
      'snare',
      'hihat',
      'laser',
      'titan-horn',
      'tv-warp',
      'plunger',
      'skibidi-drop',
      'kick',
      'horn',
      'tv-glitch',
      'drop',
      'warp',
      'siren',
      'titan',
      'groove',
    ];

    for (const id of allIds) {
      expect(() => audio.playSoundboardPad(id)).not.toThrow();
    }
    expect(recorder.oscillators).toBeGreaterThan(20);
    expect(recorder.bufferSources).toBeGreaterThan(4);
  });

  it('stays completely silent and never instantiates nodes when muted', () => {
    audio.setMuted(true);

    audio.playBossSirenSound();
    audio.playBossHitSound();
    audio.playBossDefeatSound();
    audio.playAstroWarpSound();
    audio.playTitanOrbitalSound();
    audio.playSoundboardPad('snare');

    expect(recorder.oscillators).toBe(0);
    expect(recorder.bufferSources).toBe(0);
    expect(recorder.compressors).toBe(0);
  });
});

describe('Speakerman DJ Beat Studio (src/soundboard.ts)', () => {
  beforeEach(() => {
    window.localStorage.clear();
    resetProgress();
    audio.setMuted(false);
    document.body.innerHTML = `
      <button type="button" id="open-soundboard-btn"></button>
      <div id="soundboard-modal"></div>
    `;
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('renders 8 tactile pads, VU equalizer bars, and triggers pads via click and keys 1-8', () => {
    const padSpy = vi.spyOn(audio, 'playSoundboardPad').mockImplementation(() => {});
    const trigger = document.getElementById('open-soundboard-btn');
    const modal = document.getElementById('soundboard-modal');

    const studio = initSoundboardModal(modal, trigger);
    studio.open();

    const pads = modal?.querySelectorAll<HTMLButtonElement>('.soundboard-pad');
    expect(pads?.length).toBe(8);
    expect(modal?.querySelectorAll('.dj-vu-bar').length).toBe(8);

    // Click all 8 pads once
    for (const pad of SOUNDBOARD_PADS) {
      modal?.querySelector<HTMLButtonElement>(`[data-pad="${pad.id}"]`)?.click();
    }
    expect(padSpy).toHaveBeenCalledTimes(8);

    // Trigger pad 8 via keyboard shortcut '8'
    document.dispatchEvent(new KeyboardEvent('keydown', { key: '8' }));
    expect(padSpy).toHaveBeenLastCalledWith('skibidi-drop');

    studio.close();
  });

  it('switches between the 3 DJ preset grooves and updates the 3x8 sequencer grid and tempo', () => {
    vi.spyOn(audio, 'playSoundboardPad').mockImplementation(() => {});
    const modal = document.getElementById('soundboard-modal');
    const studio = initSoundboardModal(modal, null);
    studio.open();

    const stepButtons = modal?.querySelectorAll<HTMLButtonElement>('.dj-seq-step');
    expect(stepButtons?.length).toBe(SEQUENCER_TRACKS.length * SEQUENCER_STEPS);

    const presetButtons = modal?.querySelectorAll<HTMLButtonElement>('.dj-preset-btn');
    expect(presetButtons?.length).toBe(DJ_PRESET_GROOVES.length);

    // Switch to Astro Turbo preset (138 BPM)
    const astroBtn = modal?.querySelector<HTMLButtonElement>('[data-preset="astro-turbo"]');
    astroBtn?.click();
    expect(astroBtn?.getAttribute('aria-pressed')).toBe('true');

    const bpm138Btn = modal?.querySelector<HTMLButtonElement>('[data-bpm="138"]');
    expect(bpm138Btn?.getAttribute('aria-pressed')).toBe('true');

    // Verify Astro Turbo snare row (row 1) has step 1 active
    const snareStep1 = modal?.querySelector<HTMLButtonElement>('.dj-seq-step[data-row="1"][data-step="1"]');
    expect(snareStep1?.getAttribute('aria-pressed')).toBe('true');

    studio.close();
  });

  it('toggles individual sequencer steps and switches tempos live while playing', () => {
    const padSpy = vi.spyOn(audio, 'playSoundboardPad').mockImplementation(() => {});
    const modal = document.getElementById('soundboard-modal');
    const studio = initSoundboardModal(modal, null);
    studio.open();

    // Toggle step 1 of row 0 (initially off in Himno Alianza -> becomes on)
    const stepBtn = modal?.querySelector<HTMLButtonElement>('.dj-seq-step[data-row="0"][data-step="1"]');
    expect(stepBtn?.getAttribute('aria-pressed')).toBe('false');
    stepBtn?.click();
    expect(stepBtn?.getAttribute('aria-pressed')).toBe('true');
    expect(padSpy).toHaveBeenCalledWith('bass');

    // Toggle it back off
    stepBtn?.click();
    expect(stepBtn?.getAttribute('aria-pressed')).toBe('false');

    // Check all 3 tempos exist and switch while loop is running
    expect(modal?.querySelectorAll('.dj-tempo-btn').length).toBe(DJ_TEMPOS.length);

    const loopBtn = modal?.querySelector<HTMLButtonElement>('#sound-loop-btn');
    padSpy.mockClear();
    loopBtn?.click();
    expect(document.body.classList.contains('party-beat-active')).toBe(true);

    // Switch tempo to 138 BPM live while running
    modal?.querySelector<HTMLButtonElement>('[data-bpm="138"]')?.click();
    expect(modal?.querySelector('[data-bpm="138"]')?.getAttribute('aria-pressed')).toBe('true');

    const callsBeforeAdvance = padSpy.mock.calls.length;
    vi.advanceTimersByTime(600);
    expect(padSpy.mock.calls.length).toBeGreaterThan(callsBeforeAdvance);

    // Stop cleanly on Escape key
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(modal?.hidden).toBe(true);
    expect(document.body.classList.contains('party-beat-active')).toBe(false);

    const callsAfterClose = padSpy.mock.calls.length;
    vi.advanceTimersByTime(1000);
    expect(padSpy.mock.calls.length).toBe(callsAfterClose);
  });
});
