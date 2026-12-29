import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as audio from '../audio';
import {
  EVOLUTION_META,
  TV_SCREEN_CYCLE,
  TV_SCREEN_META,
  cycleEvolution,
  cycleTvScreenMode,
  getCurrentEvolution,
  getStoredEvolution,
  getTvScreenMode,
  handleAvatarInteraction,
  handleEvolutionInteraction,
  loadAvatars,
  reactToPortalPayload,
  renderEvolutionControls,
  renderHeroPowerButton,
  resetPowerComboState,
  setEvolution,
  setTvScreenMode,
  triggerHeroPower,
} from '../avatars';
import type { ClockDOMElements, ClockPrefix, EvolutionLevel } from '../types';

function createMockClocks(): Record<ClockPrefix, ClockDOMElements> {
  const createClockElements = (prefix: ClockPrefix): ClockDOMElements => {
    const column = document.createElement('article');
    column.id = `col-${prefix}`;
    column.className = prefix === 'es' ? 'clock-column awake crt-normal' : 'clock-column awake';

    const container = document.createElement('div');
    container.className =
      prefix === 'es' ? 'avatar-container crt-normal' : 'avatar-container';

    const card = document.createElement('div');
    card.id = `card-${prefix}`;
    card.className = 'clock-card';

    column.appendChild(container);
    column.appendChild(card);

    return {
      column,
      container,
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

describe('TV Man CRT screen modes (mood picker removed)', () => {
  it('defines authentic @skibidi TV Man CRT kaomoji modes and cycles cleanly', () => {
    const clocks = createMockClocks();
    setTvScreenMode(clocks, 'normal');
    expect(getTvScreenMode(clocks.es.container)).toBe('normal');
    expect(TV_SCREEN_META.normal.kaomoji).toBe(':3');
    expect(TV_SCREEN_META.red.kaomoji).toBe('>:)');

    const expectedSequence = ['red', 'purple', 'orange', 'normal'] as const;
    for (const expected of expectedSequence) {
      const next = cycleTvScreenMode(clocks);
      expect(next).toBe(expected);
      expect(clocks.es.container?.classList.contains(`crt-${expected}`)).toBe(true);
      expect(clocks.es.column?.classList.contains(`crt-${expected}`)).toBe(true);
    }
    expect(TV_SCREEN_CYCLE).toHaveLength(4);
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

  it('triggers Speakerman sonic pulse on Elliot tap and cycles TV Man CRT screen on Papá tap when awake', () => {
    const sonicSpy = vi.spyOn(audio, 'playSonicBlastSound').mockImplementation(() => {});
    const tvSpy = vi.spyOn(audio, 'playTvHypnoBeamSound').mockImplementation(() => {});
    const sleepSpy = vi.spyOn(audio, 'playSleepSound').mockImplementation(() => {});

    const clocks = createMockClocks();

    const coResult = handleAvatarInteraction(clocks, 'co');
    expect(coResult).toBe('sonic-pulse');
    expect(clocks.co.container?.classList.contains('avatar-bounce')).toBe(true);
    expect(clocks.co.column?.querySelector('.avatar-speech-bubble')?.textContent).toContain('🔊');
    expect(sonicSpy).toHaveBeenCalledTimes(1);

    const esResult = handleAvatarInteraction(clocks, 'es');
    expect(esResult).toBe('red');
    expect(clocks.es.container?.classList.contains('crt-red')).toBe(true);
    expect(clocks.es.column?.querySelector('.avatar-speech-bubble')?.textContent).toContain('PANTALLA ROJA');
    expect(tvSpy).toHaveBeenCalledTimes(1);
    expect(sleepSpy).not.toHaveBeenCalled();

    vi.advanceTimersByTime(700);
    expect(clocks.co.container?.classList.contains('avatar-bounce')).toBe(false);
    expect(clocks.es.container?.classList.contains('avatar-bounce')).toBe(false);
  });

  it('respects sleep mode (.asleep) without changing CRT mode and plays sleep sound', () => {
    const tvSpy = vi.spyOn(audio, 'playTvHypnoBeamSound').mockImplementation(() => {});
    const sleepSpy = vi.spyOn(audio, 'playSleepSound').mockImplementation(() => {});

    const clocks = createMockClocks();
    clocks.es.column?.classList.remove('awake');
    clocks.es.column?.classList.add('asleep');
    setTvScreenMode(clocks, 'normal');

    const result = handleAvatarInteraction(clocks, 'es');
    expect(result).toBe('asleep');
    expect(getTvScreenMode(clocks.es.container)).toBe('normal');
    expect(clocks.es.container?.classList.contains('sleep-nuzzle')).toBe(true);
    expect(clocks.es.column?.querySelector('.avatar-speech-bubble')?.textContent).toContain('Shhh');
    expect(sleepSpy).toHaveBeenCalledTimes(1);
    expect(tvSpy).not.toHaveBeenCalled();

    vi.advanceTimersByTime(1900);
    expect(clocks.es.container?.classList.contains('sleep-nuzzle')).toBe(false);
  });

  it('loads SVG avatars into containers and sets aria-hidden="true" on inner svg', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      text: async () => '<svg class="alliance-svg"><g></g></svg>',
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

    const cycleBtn = coEvoSlot.querySelector<HTMLButtonElement>('.evo-cycle-btn');
    cycleBtn?.click();
    expect(getCurrentEvolution(clocks.co.column)).toBe(2);
    expect(coLabel.textContent).toBe('🇨🇴 Elliot · Dark Speakerman');
    expect(clocks.co.container?.classList.contains('evolution-surge')).toBe(true);
    expect(getStoredEvolution('co')).toBe(2);
    expect(evoSoundSpy).toHaveBeenCalledWith(2, 'co');

    const titanBtn = coEvoSlot.querySelector<HTMLButtonElement>('.evo-stage-btn[data-level="3"]');
    titanBtn?.click();
    expect(getCurrentEvolution(clocks.co.column)).toBe(3);
    expect(coLabel.textContent).toBe('🇨🇴 Elliot · Titan Speakerman');
    expect(document.body.classList.contains('titan-active')).toBe(true);
    expect(getStoredEvolution('co')).toBe(3);

    expect(cycleEvolution(clocks, 'co')).toBe(1);
    expect(document.body.classList.contains('titan-active')).toBe(false);

    vi.advanceTimersByTime(900);
    expect(clocks.co.container?.classList.contains('evolution-surge')).toBe(false);
  });

  it('triggers hero powers, detects Alliance Combo within 5s, and respects sleep on portal/power', () => {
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

    const second = triggerHeroPower(clocks, 'es');
    expect(second).toEqual({ triggeredCombo: true, wasAsleep: false });
    expect(comboSpy).toHaveBeenCalledTimes(1);

    // Sleeping avatar stays asleep on both portal payload and power
    clocks.es.column?.classList.remove('awake');
    clocks.es.column?.classList.add('asleep');
    setTvScreenMode(clocks, 'normal');
    reactToPortalPayload(clocks, 'es', 'plunger');
    expect(getTvScreenMode(clocks.es.container)).toBe('normal');
    expect(clocks.es.column?.querySelector('.avatar-speech-bubble')?.textContent).toContain('Plungerman');

    const asleepPower = triggerHeroPower(clocks, 'es');
    expect(asleepPower).toEqual({ triggeredCombo: false, wasAsleep: true });
    expect(sleepSpy).toHaveBeenCalled();
  });

  it('activates Alliance Party Dance Mode on 5 rapid awake avatar taps and clears after duration', () => {
    vi.spyOn(audio, 'playSonicBlastSound').mockImplementation(() => {});
    const fanfareSpy = vi.spyOn(audio, 'playVictoryFanfare').mockImplementation(() => {});
    const onPartyMode = vi.fn();

    resetPowerComboState();
    const clocks = createMockClocks();

    for (let i = 0; i < 5; i++) {
      handleAvatarInteraction(clocks, 'co', onPartyMode);
    }

    expect(onPartyMode).toHaveBeenCalledTimes(1);
    expect(fanfareSpy).toHaveBeenCalledTimes(1);
    expect(document.body.classList.contains('party-dance-active')).toBe(true);
    expect(clocks.co.container?.classList.contains('avatar-party-dance')).toBe(true);

    vi.advanceTimersByTime(4500);
    expect(document.body.classList.contains('party-dance-active')).toBe(false);
    expect(clocks.co.container?.classList.contains('avatar-party-dance')).toBe(false);
  });
});
