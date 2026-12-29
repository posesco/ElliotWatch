import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as audio from '../audio';
import {
  CLOCK_DIFFICULTIES,
  evaluateClockAnswer,
  generateClockChallenge,
  initClockGameModal,
  pointerPointToClockValue,
} from '../clock-game';
import { loadProgress, resetProgress } from '../progression';
import { formatClockChallengePromptEs } from '../speech';

describe('Alliance clock challenge game', () => {
  beforeEach(() => {
    window.localStorage.clear();
    resetProgress();
    document.body.innerHTML = `
      <button type="button" id="open-clock-game-btn"></button>
      <div id="clock-game-modal"></div>
    `;
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('formats neutral Spanish challenge prompts', () => {
    expect(formatClockChallengePromptEs(1, 0)).toBe('Pon la una en punto');
    expect(formatClockChallengePromptEs(1, 30)).toBe('Pon la una y media');
    expect(formatClockChallengePromptEs(4, 15)).toBe('Pon las cuatro y cuarto');
    expect(formatClockChallengePromptEs(7, 45)).toBe('Pon las siete y cuarenta y cinco');
  });

  it('generates valid non-repeating targets across all 3 Alliance levels', () => {
    for (const diff of ['easy', 'medium', 'hard'] as const) {
      const first = generateClockChallenge(diff, undefined, () => 0.1);
      expect(CLOCK_DIFFICULTIES[diff].minuteOptions).toContain(first.minutes);
      const second = generateClockChallenge(diff, first, () => 0.1);
      expect(second.hours12 !== first.hours12 || second.minutes !== first.minutes).toBe(true);
    }
  });

  it('gives targeted color-coded hints and maps pointer angles accurately', () => {
    expect(evaluateClockAnswer({ hours12: 3, minutes: 30 }, { hours12: 3, minutes: 30 }).correct).toBe(true);
    expect(evaluateClockAnswer({ hours12: 3, minutes: 15 }, { hours12: 3, minutes: 30 }).hint).toContain('celeste');
    expect(evaluateClockAnswer({ hours12: 5, minutes: 30 }, { hours12: 3, minutes: 30 }).hint).toContain('dorada');

    expect(pointerPointToClockValue(0, -40)).toMatchObject({ hours12: 12, minutes: 0 });
    expect(pointerPointToClockValue(70, 0)).toMatchObject({ hours12: 3, minutes: 15 });
    expect(pointerPointToClockValue(0, 70)).toMatchObject({ hours12: 6, minutes: 30 });
    expect(pointerPointToClockValue(-70, 0)).toMatchObject({ hours12: 9, minutes: 45 });
  });

  it('opens modal, adjusts hands, checks answer, and rewards Alliance energy', () => {
    vi.spyOn(audio, 'playVictoryFanfare').mockImplementation(() => {});
    vi.spyOn(audio, 'playGentleHintSound').mockImplementation(() => {});

    const trigger = document.getElementById('open-clock-game-btn');
    const modal = document.getElementById('clock-game-modal');
    const game = initClockGameModal(modal, trigger);

    trigger?.click();
    expect(modal?.hidden).toBe(false);

    const hourPlus = modal?.querySelector<HTMLButtonElement>('#game-hour-plus');
    const minPlus = modal?.querySelector<HTMLButtonElement>('#game-min-plus');
    const checkBtn = modal?.querySelector<HTMLButtonElement>('#game-check-btn');

    for (let h = 0; h < 12; h++) {
      hourPlus?.click();
      for (let m = 0; m < 12; m++) {
        minPlus?.click();
        if (checkBtn && !checkBtn.hidden) checkBtn.click();
        if (checkBtn?.hidden) break;
      }
      if (checkBtn?.hidden) break;
    }

    expect(checkBtn?.hidden).toBe(true);
    expect(loadProgress().stats.clockSolved).toBe(1);
    expect(loadProgress().energy).toBe(4);

    game.close();
    expect(modal?.hidden).toBe(true);
  });
});
