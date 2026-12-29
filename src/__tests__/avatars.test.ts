import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as audio from '../audio';
import {
  EMOTION_META,
  EVOLUTION_META,
  cycleEmotion,
  cycleEvolution,
  getCurrentEmotion,
  getCurrentEvolution,
  getStoredEvolution,
  handleAvatarInteraction,
  handleEvolutionInteraction,
  loadAvatars,
  reactToPortalPayload,
  renderEmotionPicker,
  renderEvolutionControls,
  renderHeroPowerButton,
  resetPowerComboState,
  setEmotion,
  setEvolution,
  syncEmotionPickerState,
  triggerHeroPower,
} from '../avatars';
import { CONFIG } from '../config';
import type { ClockDOMElements, ClockPrefix, Emotion, EvolutionLevel } from '../types';

function createMockClocks(): Record<ClockPrefix, ClockDOMElements> {
  const createClockElements = (prefix: ClockPrefix): ClockDOMElements => {
    const column = document.createElement('article');
    column.id = `col-${prefix}`;
    column.className = 'clock-column emotion-feliz awake';

    const container = document.createElement('div');
    container.className = 'avatar-container emotion-feliz';

    const emotionPickerSlot = document.createElement('div');
    emotionPickerSlot.className = 'emotion-picker-slot';
    emotionPickerSlot.id = `emotions-${prefix}`;

    const card = document.createElement('div');
    card.id = `card-${prefix}`;
    card.className = 'clock-card';

    column.appendChild(container);
    column.appendChild(emotionPickerSlot);
    column.appendChild(card);

    return {
      column,
      container,
      emotionPickerSlot,
      card,
      analogContainer: null,
      analogClock: null,
      time: null,
      secondsText: null,
      ampm: null,
      icon: null,
      date: null,
      activityBadge: null,
      activityIcon: null,
      activityText: null,
    };
  };

  return {
    co: createClockElements('co'),
    es: createClockElements('es'),
  };
}

describe('EMOTION_META & setEmotion / cycleEmotion', () => {
  it('defines Spanish labels and emojis for all 6 emotions in CONFIG.emocionesCiclo', () => {
    expect(EMOTION_META).toEqual({
      feliz: { emoji: '😊', label: '¡Feliz!' },
      sorpresa: { emoji: '😮', label: '¡Sorpresa!' },
      triste: { emoji: '😢', label: 'Triste' },
      ira: { emoji: '😠', label: 'Enojado' },
      miedo: { emoji: '😨', label: 'Asustado' },
      asco: { emoji: '🤢', label: 'Asco' },
    });

    for (const emotion of CONFIG.emocionesCiclo) {
      expect(EMOTION_META[emotion]).toBeDefined();
      expect(EMOTION_META[emotion].emoji.length).toBeGreaterThan(0);
      expect(EMOTION_META[emotion].label.length).toBeGreaterThan(0);
    }
  });

  it('sets each of the 6 emotions on both container and column removing previous emotion classes', () => {
    const clocks = createMockClocks();

    for (const emotion of CONFIG.emocionesCiclo) {
      setEmotion(clocks, 'co', emotion);

      expect(clocks.co.container?.classList.contains(`emotion-${emotion}`)).toBe(true);
      expect(clocks.co.column?.classList.contains(`emotion-${emotion}`)).toBe(true);
      expect(getCurrentEmotion(clocks.co.container)).toBe(emotion);

      for (const other of CONFIG.emocionesCiclo) {
        if (other !== emotion) {
          expect(clocks.co.container?.classList.contains(`emotion-${other}`)).toBe(false);
          expect(clocks.co.column?.classList.contains(`emotion-${other}`)).toBe(false);
        }
      }
    }
  });

  it('cycles through all 6 emotions in CONFIG.emocionesCiclo order and wraps back to feliz', () => {
    const clocks = createMockClocks();
    setEmotion(clocks, 'es', 'feliz');

    const expectedSequence: Emotion[] = ['triste', 'ira', 'miedo', 'asco', 'sorpresa', 'feliz'];
    for (const expected of expectedSequence) {
      const next = cycleEmotion(clocks, 'es');
      expect(next).toBe(expected);
      expect(clocks.es.container?.classList.contains(`emotion-${expected}`)).toBe(true);
      expect(clocks.es.column?.classList.contains(`emotion-${expected}`)).toBe(true);
    }
  });
});

describe('renderEmotionPicker & syncEmotionPickerState', () => {
  it('renders 6 emotion buttons and status badge, invokes onSelect on click, and marks active button with aria-pressed="true"', () => {
    const slot = document.createElement('div');
    const onSelect = vi.fn<(emotion: Emotion) => void>();

    renderEmotionPicker(slot, 'co', 'feliz', onSelect);

    const picker = slot.querySelector('.emotion-picker');
    expect(picker).not.toBeNull();
    expect(picker?.getAttribute('role')).toBe('group');
    expect(picker?.getAttribute('aria-label')).toBe('Cambiar emoción');

    const statusPill = slot.querySelector('.emotion-status-pill');
    expect(statusPill?.textContent).toBe('😊 ¡Feliz!');

    const buttons = slot.querySelectorAll<HTMLButtonElement>('.emotion-btn');
    expect(buttons).toHaveLength(6);

    const felizBtn = slot.querySelector<HTMLButtonElement>('.emotion-btn[data-emotion="feliz"]');
    const sorpresaBtn = slot.querySelector<HTMLButtonElement>(
      '.emotion-btn[data-emotion="sorpresa"]',
    );
    expect(felizBtn?.getAttribute('aria-pressed')).toBe('true');
    expect(sorpresaBtn?.getAttribute('aria-pressed')).toBe('false');

    sorpresaBtn?.click();
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(onSelect).toHaveBeenCalledWith('sorpresa');
  });

  it('syncs active button aria-pressed="true" and displays "😴 Durmiendo" when isAsleep is true', () => {
    const column = document.createElement('article');
    const slot = document.createElement('div');
    column.appendChild(slot);

    renderEmotionPicker(slot, 'es', 'feliz', () => {});

    syncEmotionPickerState(column, 'sorpresa', false);
    const statusPill = column.querySelector('.emotion-status-pill');
    const sorpresaBtn = column.querySelector<HTMLButtonElement>(
      '.emotion-btn[data-emotion="sorpresa"]',
    );
    const felizBtn = column.querySelector<HTMLButtonElement>('.emotion-btn[data-emotion="feliz"]');

    expect(statusPill?.textContent).toBe('😮 ¡Sorpresa!');
    expect(sorpresaBtn?.getAttribute('aria-pressed')).toBe('true');
    expect(felizBtn?.getAttribute('aria-pressed')).toBe('false');

    syncEmotionPickerState(column, 'sorpresa', true);
    expect(statusPill?.textContent).toBe('😴 Durmiendo');
    expect(column.querySelector('.emotion-picker')?.classList.contains('is-asleep')).toBe(true);
  });
});

describe('handleAvatarInteraction & loadAvatars', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.runOnlyPendingTimers();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('cycles or selects emotion, triggers .avatar-bounce, updates pill, and plays emotion sound when .awake', () => {
    const emotionSoundSpy = vi.spyOn(audio, 'playEmotionSound').mockImplementation(() => {});
    const sleepSoundSpy = vi.spyOn(audio, 'playSleepSound').mockImplementation(() => {});

    const clocks = createMockClocks();
    renderEmotionPicker(clocks.co.emotionPickerSlot!, 'co', 'feliz', (emotion) => {
      handleAvatarInteraction(clocks, 'co', emotion);
    });

    // Direct avatar tap cycles feliz -> triste
    const nextEmotion = handleAvatarInteraction(clocks, 'co');
    expect(nextEmotion).toBe('triste');
    expect(clocks.co.container?.classList.contains('emotion-triste')).toBe(true);
    expect(clocks.co.container?.classList.contains('avatar-bounce')).toBe(true);
    expect(clocks.co.column?.querySelector('.emotion-status-pill')?.textContent).toBe('😢 Triste');
    expect(emotionSoundSpy).toHaveBeenCalledWith('triste');
    expect(sleepSoundSpy).not.toHaveBeenCalled();

    // Direct selection via emotion picker button sets surprise
    const selected = handleAvatarInteraction(clocks, 'co', 'sorpresa');
    expect(selected).toBe('sorpresa');
    expect(clocks.co.container?.classList.contains('emotion-sorpresa')).toBe(true);
    expect(clocks.co.container?.classList.contains('avatar-bounce')).toBe(true);
    expect(clocks.co.column?.querySelector('.emotion-status-pill')?.textContent).toBe(
      '😮 ¡Sorpresa!',
    );
    expect(emotionSoundSpy).toHaveBeenCalledWith('sorpresa');

    vi.advanceTimersByTime(700);
    expect(clocks.co.container?.classList.contains('avatar-bounce')).toBe(false);
  });

  it('preserves current emotion, triggers .sleep-nuzzle, shows sleeping message, and plays sleep sound when .asleep', () => {
    const emotionSoundSpy = vi.spyOn(audio, 'playEmotionSound').mockImplementation(() => {});
    const sleepSoundSpy = vi.spyOn(audio, 'playSleepSound').mockImplementation(() => {});

    const clocks = createMockClocks();
    clocks.es.column?.classList.remove('awake');
    clocks.es.column?.classList.add('asleep');
    renderEmotionPicker(clocks.es.emotionPickerSlot!, 'es', 'feliz', (emotion) => {
      handleAvatarInteraction(clocks, 'es', emotion);
    });
    syncEmotionPickerState(clocks.es.column!, 'feliz', true);

    // Tapping avatar or picking 'ira' while asleep preserves 'feliz'
    const result = handleAvatarInteraction(clocks, 'es', 'ira');
    expect(result).toBe('feliz');
    expect(clocks.es.container?.classList.contains('emotion-feliz')).toBe(true);
    expect(clocks.es.container?.classList.contains('emotion-ira')).toBe(false);
    expect(clocks.es.container?.classList.contains('sleep-nuzzle')).toBe(true);
    expect(clocks.es.column?.querySelector('.emotion-status-pill')?.textContent).toBe(
      '💤 Shhh... está durmiendo',
    );
    expect(sleepSoundSpy).toHaveBeenCalledTimes(1);
    expect(emotionSoundSpy).not.toHaveBeenCalled();

    vi.advanceTimersByTime(2100);
    expect(clocks.es.container?.classList.contains('sleep-nuzzle')).toBe(false);
    expect(clocks.es.column?.querySelector('.emotion-status-pill')?.textContent).toBe(
      '😴 Durmiendo',
    );
  });

  it('loads SVG avatars into containers and sets aria-hidden="true" on inner svg', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      text: async () => '<svg class="chibi-astronaut"><g class="chibi-master"></g></svg>',
    } as Response);

    const clocks = createMockClocks();
    await loadAvatars(clocks);

    const coSvg = clocks.co.container?.querySelector('svg');
    const esSvg = clocks.es.container?.querySelector('svg');
    expect(coSvg).not.toBeNull();
    expect(esSvg).not.toBeNull();
    expect(coSvg?.getAttribute('aria-hidden')).toBe('true');
    expect(esSvg?.getAttribute('aria-hidden')).toBe('true');
  });
});

describe('character evolutions (Speakerman & TV Man)', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    window.localStorage.clear();
    document.body.classList.remove('titan-active');
  });

  afterEach(() => {
    vi.runOnlyPendingTimers();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('cycles through all 3 evolutions, updates personLabel, toggles titan-active, and persists to localStorage', () => {
    const evoSoundSpy = vi.spyOn(audio, 'playEvolutionSound').mockImplementation(() => {});
    const clocks = createMockClocks();
    const coLabel = document.createElement('div');
    const coEvoSlot = document.createElement('div');
    clocks.co.personLabel = coLabel;
    clocks.co.evolutionSlot = coEvoSlot;
    clocks.co.column?.appendChild(coEvoSlot);

    const onSelect = vi.fn<(level: EvolutionLevel) => void>((lv) => {
      handleEvolutionInteraction(clocks, 'co', lv);
    });
    const onCycle = vi.fn(() => {
      handleEvolutionInteraction(clocks, 'co');
    });

    setEvolution(clocks, 'co', 1);
    renderEvolutionControls(coEvoSlot, 'co', 1, onSelect, onCycle);

    expect(coLabel.textContent).toBe('🇨🇴 Elliot · Speakerman');
    expect(EVOLUTION_META.co[3].name).toBe('Titan Speakerman');
    expect(EVOLUTION_META.es[3].name).toBe('Titan TV Man');

    // Click main Evolucionar button: 1 -> 2 (Dark Speakerman)
    const cycleBtn = coEvoSlot.querySelector<HTMLButtonElement>('.evo-cycle-btn');
    cycleBtn?.click();
    expect(getCurrentEvolution(clocks.co.column)).toBe(2);
    expect(coLabel.textContent).toBe('🇨🇴 Elliot · Dark Speakerman');
    expect(clocks.co.container?.classList.contains('evolution-surge')).toBe(true);
    expect(getStoredEvolution('co')).toBe(2);
    expect(evoSoundSpy).toHaveBeenCalledWith(2, 'co');

    // Click direct Titan button: 2 -> 3 (Titan Speakerman)
    const titanBtn = coEvoSlot.querySelector<HTMLButtonElement>('.evo-stage-btn[data-level="3"]');
    titanBtn?.click();
    expect(getCurrentEvolution(clocks.co.column)).toBe(3);
    expect(coLabel.textContent).toBe('🇨🇴 Elliot · Titan Speakerman');
    expect(document.body.classList.contains('titan-active')).toBe(true);
    expect(getStoredEvolution('co')).toBe(3);

    // Cycle wraps 3 -> 1
    expect(cycleEvolution(clocks, 'co')).toBe(1);
    expect(document.body.classList.contains('titan-active')).toBe(false);

    vi.advanceTimersByTime(900);
    expect(clocks.co.container?.classList.contains('evolution-surge')).toBe(false);
  });

  it('triggers hero powers, detects Alliance Combo within 4.5s, and respects sleep on portal/power', () => {
    vi.spyOn(audio, 'playSonicBlastSound').mockImplementation(() => {});
    vi.spyOn(audio, 'playTvHypnoBeamSound').mockImplementation(() => {});
    const comboSpy = vi.spyOn(audio, 'playComboBeamSound').mockImplementation(() => {});
    const sleepSpy = vi.spyOn(audio, 'playSleepSound').mockImplementation(() => {});

    resetPowerComboState();
    const clocks = createMockClocks();
    clocks.co.evolutionSlot = document.createElement('div');
    clocks.es.evolutionSlot = document.createElement('div');
    renderHeroPowerButton(clocks.co.evolutionSlot, 'co', () => triggerHeroPower(clocks, 'co'));

    const first = triggerHeroPower(clocks, 'co');
    expect(first).toEqual({ triggeredCombo: false, wasAsleep: false });
    expect(clocks.co.container?.classList.contains('power-sonic-active')).toBe(true);

    // Firing Papá's TV beam within 4.5s triggers Alliance Combo!
    const second = triggerHeroPower(clocks, 'es');
    expect(second).toEqual({ triggeredCombo: true, wasAsleep: false });
    expect(comboSpy).toHaveBeenCalledTimes(1);

    // Sleeping avatar stays asleep on both portal payload and power
    clocks.es.column?.classList.remove('awake');
    clocks.es.column?.classList.add('asleep');
    setEmotion(clocks, 'es', 'triste');
    reactToPortalPayload(clocks, 'es', 'plunger');
    expect(clocks.es.container?.classList.contains('emotion-triste')).toBe(true);
    expect(clocks.es.column?.querySelector('.avatar-speech-bubble')?.textContent).toContain('Plungerman');

    const asleepPower = triggerHeroPower(clocks, 'es');
    expect(asleepPower).toEqual({ triggeredCombo: false, wasAsleep: true });
    expect(sleepSpy).toHaveBeenCalled();
  });
});
