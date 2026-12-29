import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  ALLIANCE_PROGRESS_KEY,
  addEnergy,
  getAllianceRank,
  loadProgress,
  recordBestWaveScore,
  resetProgress,
  setSelectedBackdrop,
  subscribeAchievements,
  subscribeProgress,
  updateClockStreak,
} from '../progression';

describe('Alliance progression store', () => {
  beforeEach(() => {
    window.localStorage.clear();
    resetProgress();
  });

  it('starts at 0 energy, battleground backdrop, and Agente Novato rank', () => {
    const progress = loadProgress();
    expect(progress.energy).toBe(0);
    expect(progress.selectedBackdrop).toBe('battleground');
    expect(progress.stats.basesVisited).toEqual(['battleground']);
    expect(getAllianceRank(0).title).toBe('Agente Novato');
    expect(getAllianceRank(15).title).toBe('Speakerman Élite');
    expect(getAllianceRank(40).title).toBe('Maestro TV Man');
    expect(getAllianceRank(80).title).toBe('Comandante Titán');
    expect(getAllianceRank(120).nextThreshold).toBeNull();
  });

  it('persists energy, triggers achievement listeners, and avoids duplicate unlocks', () => {
    const onProgress = vi.fn();
    const onAchievement = vi.fn();
    const unsubP = subscribeProgress(onProgress);
    const unsubA = subscribeAchievements(onAchievement);

    const first = addEnergy(2, 'portalsSent');
    expect(first.progress.energy).toBe(2);
    expect(first.newlyUnlocked.map((a) => a.id)).toEqual(['first-portal']);
    expect(onAchievement).toHaveBeenCalledTimes(1);

    const second = addEnergy(2, 'portalsSent');
    expect(second.newlyUnlocked).toEqual([]);
    expect(onAchievement).toHaveBeenCalledTimes(1);

    const stored = JSON.parse(window.localStorage.getItem(ALLIANCE_PROGRESS_KEY) ?? '{}');
    expect(stored.energy).toBe(4);
    expect(stored.achievements).toContain('first-portal');

    unsubP();
    unsubA();
  });

  it('unlocks base-explorer once all 3 Alliance bases are visited', () => {
    expect(setSelectedBackdrop('hq').newlyUnlocked).toEqual([]);
    const third = setSelectedBackdrop('outpost');
    expect(third.progress.selectedBackdrop).toBe('outpost');
    expect(third.newlyUnlocked.map((a) => a.id)).toEqual(['base-explorer']);
  });

  it('tracks best wave score and clock streaks', () => {
    expect(recordBestWaveScore(7).stats.bestWaveScore).toBe(7);
    expect(recordBestWaveScore(4).stats.bestWaveScore).toBe(7);

    updateClockStreak(true);
    updateClockStreak(true);
    expect(updateClockStreak(true).stats.bestStreak).toBe(3);
    const broken = updateClockStreak(false);
    expect(broken.stats.clockStreak).toBe(0);
    expect(broken.stats.bestStreak).toBe(3);
  });
});
