import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as audio from '../audio';
import { initHqModal } from '../hq-modal';
import { loadProgress, resetProgress, setSelectedBackdrop } from '../progression';
import { initSoundboardModal } from '../soundboard';

describe('Speakerman soundboard & Alliance HQ modal', () => {
  beforeEach(() => {
    window.localStorage.clear();
    resetProgress();
    document.body.innerHTML = `
      <button type="button" id="open-soundboard-btn"></button>
      <div id="soundboard-modal"></div>
      <button type="button" id="hud-energy-btn"></button>
      <div id="hq-modal"></div>
    `;
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('plays soundboard pads, unlocks DJ Speakerman at 5 hits, and stops beat loop on close', () => {
    const padSpy = vi.spyOn(audio, 'playSoundboardPad').mockImplementation(() => {});
    const trigger = document.getElementById('open-soundboard-btn');
    const modal = document.getElementById('soundboard-modal');

    const sb = initSoundboardModal(modal, trigger);
    trigger?.click();
    expect(modal?.hidden).toBe(false);

    const bassBtn = modal?.querySelector<HTMLButtonElement>('[data-pad="bass"]');
    for (let i = 0; i < 5; i++) {
      bassBtn?.click();
    }
    expect(padSpy).toHaveBeenCalledTimes(5);
    expect(loadProgress().achievements).toContain('dj-speakerman');

    // Start beat loop and confirm it stops cleanly on close
    const loopBtn = modal?.querySelector<HTMLButtonElement>('#sound-loop-btn');
    loopBtn?.click();
    expect(document.body.classList.contains('party-beat-active')).toBe(true);
    vi.advanceTimersByTime(1100);
    expect(padSpy.mock.calls.length).toBeGreaterThan(6);

    sb.close();
    expect(modal?.hidden).toBe(true);
    expect(document.body.classList.contains('party-beat-active')).toBe(false);
  });

  it('switches between all 3 Alliance bases in HQ modal and unlocks base-explorer badge', () => {
    vi.spyOn(audio, 'playToggleSound').mockImplementation(() => {});
    const trigger = document.getElementById('hud-energy-btn');
    const modal = document.getElementById('hq-modal');
    const onSelectBackdrop = vi.fn((id) => {
      setSelectedBackdrop(id);
    });

    const hq = initHqModal(modal, trigger, { onSelectBackdrop });
    trigger?.click();
    expect(modal?.hidden).toBe(false);

    modal?.querySelector<HTMLButtonElement>('.hq-base-card[data-backdrop="hq"]')?.click();
    modal?.querySelector<HTMLButtonElement>('.hq-base-card[data-backdrop="outpost"]')?.click();

    expect(onSelectBackdrop).toHaveBeenCalledWith('hq');
    expect(onSelectBackdrop).toHaveBeenCalledWith('outpost');
    expect(loadProgress().achievements).toContain('base-explorer');
    expect(modal?.querySelector('[data-badge="base-explorer"]')?.classList.contains('is-unlocked')).toBe(
      true,
    );

    hq.close();
    expect(modal?.hidden).toBe(true);
  });

  it('keeps DJ beat playing in background with floating stop bar when "Sonar en Base" toggle is active', () => {
    vi.spyOn(audio, 'playSoundboardPad').mockImplementation(() => {});
    const trigger = document.getElementById('open-soundboard-btn');
    const modal = document.getElementById('soundboard-modal');

    const sb = initSoundboardModal(modal, trigger);
    trigger?.click();

    modal?.querySelector<HTMLButtonElement>('#sound-bg-toggle')?.click();
    modal?.querySelector<HTMLButtonElement>('#sound-loop-btn')?.click();
    sb.close();

    expect(modal?.hidden).toBe(true);
    expect(document.body.classList.contains('party-beat-active')).toBe(true);
    const liveBar = document.getElementById('dj-live-bar');
    expect(liveBar).not.toBeNull();

    liveBar?.querySelector<HTMLButtonElement>('#dj-live-stop-btn')?.click();
    expect(document.body.classList.contains('party-beat-active')).toBe(false);
    expect(document.getElementById('dj-live-bar')).toBeNull();
  });
});
