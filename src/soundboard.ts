import { isMuted, playSoundboardPad, type SoundboardPadId } from './audio';
import { vibrateTap } from './haptics';
import { getElementCenter, spawnComicBurst, spawnFloatingReward } from './particles';
import { addEnergy } from './progression';

interface PadConfig {
  id: SoundboardPadId;
  keyHint: string;
  icon: string;
  label: string;
  colorClass: string;
  emojis: string[];
}

export interface SequencerTrack {
  id: 'bass' | 'snare' | 'synth';
  padId: SoundboardPadId;
  icon: string;
  label: string;
  colorClass: string;
}

export interface DjPresetGroove {
  id: 'alliance-anthem' | 'titan-drop' | 'astro-turbo';
  label: string;
  bpm: DjTempoBpm;
  steps: [readonly boolean[], readonly boolean[], readonly boolean[]];
}

export type DjTempoBpm = 105 | 122 | 138;

export const DJ_TEMPOS: readonly DjTempoBpm[] = [105, 122, 138];

export const SOUNDBOARD_PADS: ReadonlyArray<PadConfig> = [
  { id: 'bass', keyHint: '1', icon: '🥁', label: 'Bass 808', colorClass: 'pad-red', emojis: ['🥁', '🔊', '💥'] },
  { id: 'snare', keyHint: '2', icon: '💥', label: 'Caja Sónica', colorClass: 'pad-crimson', emojis: ['💥', '⚡', '🔊'] },
  { id: 'hihat', keyHint: '3', icon: '✨', label: 'Hi-Hat', colorClass: 'pad-cyan', emojis: ['✨', '🎵', '⚡'] },
  { id: 'laser', keyHint: '4', icon: '⚡', label: 'Láser Titán', colorClass: 'pad-amber', emojis: ['⚡', '🔥', '💥'] },
  { id: 'titan-horn', keyHint: '5', icon: '📯', label: 'Cuerno Titán', colorClass: 'pad-gold', emojis: ['📯', '👑', '🔥'] },
  { id: 'tv-warp', keyHint: '6', icon: '📺', label: 'Warp TV', colorClass: 'pad-purple', emojis: ['📺', '💜', '✨'] },
  { id: 'plunger', keyHint: '7', icon: '🪠', label: 'Plunger Boing', colorClass: 'pad-cyan', emojis: ['🪠', '💙', '⭐'] },
  { id: 'skibidi-drop', keyHint: '8', icon: '🔊', label: 'Skibidi Drop', colorClass: 'pad-red', emojis: ['🔊', '💥', '🎶'] },
];

export const SEQUENCER_TRACKS: ReadonlyArray<SequencerTrack> = [
  { id: 'bass', padId: 'bass', icon: '🥁', label: 'Bass', colorClass: 'track-bass' },
  { id: 'snare', padId: 'snare', icon: '💥', label: 'Caja', colorClass: 'track-snare' },
  { id: 'synth', padId: 'titan-horn', icon: '📯', label: 'Titán', colorClass: 'track-synth' },
];

export const SEQUENCER_STEPS = 8;

const row = (pattern: readonly number[]): readonly boolean[] => pattern.map((v) => v === 1);

export const DJ_PRESET_GROOVES: ReadonlyArray<DjPresetGroove> = [
  {
    id: 'alliance-anthem',
    label: '🔥 Himno Alianza',
    bpm: 122,
    steps: [
      row([1, 0, 0, 1, 1, 0, 0, 0]),
      row([0, 0, 1, 0, 0, 0, 1, 0]),
      row([1, 0, 0, 0, 0, 1, 0, 1]),
    ],
  },
  {
    id: 'titan-drop',
    label: '⚡ Titan Drop',
    bpm: 105,
    steps: [
      row([1, 0, 1, 0, 1, 1, 0, 0]),
      row([0, 0, 0, 0, 1, 0, 0, 1]),
      row([1, 0, 0, 1, 0, 0, 1, 0]),
    ],
  },
  {
    id: 'astro-turbo',
    label: '🛸 Astro Turbo',
    bpm: 138,
    steps: [
      row([1, 0, 1, 0, 1, 0, 1, 0]),
      row([0, 1, 0, 1, 0, 1, 0, 1]),
      row([1, 0, 0, 1, 0, 1, 0, 0]),
    ],
  },
];

const PAD_REWARD_COOLDOWN_MS = 3000;
const VU_BAR_COUNT = 8;

function getStepIntervalMs(bpm: DjTempoBpm): number {
  return Math.round(60_000 / bpm / 2);
}

/**
 * Inicializa el modal "Estudio DJ de Speakerman" para tablet de 11 pulgadas:
 * - 8 pads táctiles neón (teclas 1–8)
 * - Secuenciador DJ visual en vivo de 3 filas x 8 pasos
 * - 3 ritmos instantáneos (Himno Alianza, Titan Drop, Astro Turbo) + selector de BPM
 * - Barras VU animadas + vibración háptica + progresión de energía y medalla DJ Speakerman
 */
export function initSoundboardModal(
  modalRoot: HTMLElement | null,
  triggerButton: HTMLElement | null,
): { open: () => void; close: () => void; stopLoop: () => void } {
  if (!modalRoot) {
    return { open: () => {}, close: () => {}, stopLoop: () => {} };
  }

  let loopTimer: ReturnType<typeof setInterval> | null = null;
  let currentStep = -1;
  let lastRewardAtMs = 0;
  let keepPlayingOnClose = false;
  let activePresetId: DjPresetGroove['id'] = DJ_PRESET_GROOVES[0]!.id;
  let currentBpm: DjTempoBpm = DJ_PRESET_GROOVES[0]!.bpm;

  // Mutable 3x8 step grid initialized from default preset
  const grid: boolean[][] = DJ_PRESET_GROOVES[0]!.steps.map((r) => [...r]);

  const vuBarsHtml = Array.from({ length: VU_BAR_COUNT }, (_, idx) => {
    return `<span class="eq-bar dj-vu-bar" data-vu-index="${idx}"></span>`;
  }).join('');

  const padsHtml = SOUNDBOARD_PADS.map(
    (pad) => `
      <button
        type="button"
        class="sound-pad-btn soundboard-pad ${pad.colorClass}"
        data-pad="${pad.id}"
        aria-label="Tocar pad ${pad.label} (tecla ${pad.keyHint})"
      >
        <span class="sound-pad-key" aria-hidden="true">${pad.keyHint}</span>
        <span class="sound-pad-icon" aria-hidden="true">${pad.icon}</span>
        <span class="sound-pad-label">${pad.label}</span>
      </button>
    `,
  ).join('');

  const presetsHtml = DJ_PRESET_GROOVES.map(
    (preset, idx) => `
      <button
        type="button"
        class="dj-preset-btn ${idx === 0 ? 'is-active' : ''}"
        data-preset="${preset.id}"
        aria-pressed="${idx === 0 ? 'true' : 'false'}"
      >
        ${preset.label}
      </button>
    `,
  ).join('');

  const temposHtml = DJ_TEMPOS.map(
    (bpm) => `
      <button
        type="button"
        class="dj-tempo-btn ${bpm === currentBpm ? 'is-active' : ''}"
        data-bpm="${bpm}"
        aria-pressed="${bpm === currentBpm ? 'true' : 'false'}"
      >
        ${bpm} BPM
      </button>
    `,
  ).join('');

  const sequencerRowsHtml = SEQUENCER_TRACKS.map((track, rowIdx) => {
    const stepsHtml = Array.from({ length: SEQUENCER_STEPS }, (_, stepIdx) => {
      const active = grid[rowIdx]?.[stepIdx] ?? false;
      return `
        <button
          type="button"
          class="dj-seq-step ${active ? 'is-active' : ''}"
          data-row="${rowIdx}"
          data-step="${stepIdx}"
          aria-pressed="${active ? 'true' : 'false'}"
          aria-label="${track.label} paso ${stepIdx + 1}"
        ></button>
      `;
    }).join('');

    return `
      <div class="dj-seq-row ${track.colorClass}" data-track="${track.id}">
        <span class="dj-seq-label" aria-hidden="true">${track.icon} ${track.label}</span>
        <div class="dj-seq-steps">${stepsHtml}</div>
      </div>
    `;
  }).join('');

  modalRoot.innerHTML = `
    <div class="space-modal-backdrop" id="soundboard-backdrop">
      <div class="space-modal-card soundboard-card dj-studio-card" role="dialog" aria-modal="true" aria-labelledby="soundboard-title">
        <div class="space-modal-header">
          <h2 id="soundboard-title">🎧 Estudio DJ de Speakerman</h2>
          <button type="button" class="space-modal-close" id="soundboard-close" aria-label="Cerrar estudio DJ">×</button>
        </div>

        <p class="soundboard-subtitle">¡Crea beats épicos de La Alianza! Toca los 8 pads (teclas 1–8) o programa el Secuenciador DJ.</p>

        <div class="sound-eq-bars dj-vu-meter" id="sound-eq-bars" aria-hidden="true">
          ${vuBarsHtml}
        </div>

        <div class="sound-pads-grid dj-pads-grid">
          ${padsHtml}
        </div>

        <section class="dj-sequencer" aria-label="Secuenciador DJ de 8 pasos">
          <div class="dj-sequencer-header">
            <span class="dj-sequencer-title">🎛️ Secuenciador DJ</span>
            <div class="dj-tempo-group" role="group" aria-label="Velocidad del ritmo">
              ${temposHtml}
            </div>
          </div>

          <div class="dj-presets-row" role="group" aria-label="Ritmos rápidos">
            ${presetsHtml}
          </div>

          <div class="dj-seq-grid" id="dj-seq-grid">
            ${sequencerRowsHtml}
          </div>
        </section>

        <div class="soundboard-footer">
          <div class="soundboard-footer-actions">
            <button type="button" class="sound-loop-btn" id="sound-loop-btn" data-soundboard-loop="true" aria-pressed="false">
              ▶️ Activar Ritmo Alianza
            </button>
            <button type="button" class="sound-bg-toggle" id="sound-bg-toggle" aria-pressed="false" title="Mantener el beat sonando en la base al cerrar">
              🎵 Sonar en Base
            </button>
          </div>
          <span class="soundboard-status" id="soundboard-status" aria-live="polite">¡Listo para mezclar a ${currentBpm} BPM!</span>
        </div>
      </div>
    </div>
  `;

  modalRoot.hidden = true;

  const eqContainer = modalRoot.querySelector<HTMLElement>('#sound-eq-bars');
  const vuBars = Array.from(modalRoot.querySelectorAll<HTMLElement>('.dj-vu-bar'));
  const loopBtn = modalRoot.querySelector<HTMLButtonElement>('#sound-loop-btn');
  const bgToggleBtn = modalRoot.querySelector<HTMLButtonElement>('#sound-bg-toggle');
  const statusEl = modalRoot.querySelector<HTMLElement>('#soundboard-status');
  const presetButtons = Array.from(modalRoot.querySelectorAll<HTMLButtonElement>('.dj-preset-btn'));
  const tempoButtons = Array.from(modalRoot.querySelectorAll<HTMLButtonElement>('.dj-tempo-btn'));
  const stepButtons = Array.from(modalRoot.querySelectorAll<HTMLButtonElement>('.dj-seq-step'));

  let vuDecayTimer: ReturnType<typeof setTimeout> | null = null;

  const pulseEq = (intensity = 1): void => {
    if (!eqContainer) return;
    eqContainer.classList.remove('is-pulsing');
    void eqContainer.offsetWidth;
    eqContainer.classList.add('is-pulsing');

    const baseMin = 12;
    const maxPx = 34;
    for (let i = 0; i < vuBars.length; i++) {
      const bar = vuBars[i]!;
      const wave = 0.55 + Math.sin((i + 1) * 1.15 + Date.now() * 0.02) * 0.35;
      const height = Math.round(Math.min(maxPx, Math.max(baseMin, (baseMin + 20 * wave) * intensity)));
      bar.style.height = `${height}px`;
    }

    if (vuDecayTimer !== null) {
      clearTimeout(vuDecayTimer);
    }
    vuDecayTimer = setTimeout(() => {
      for (const bar of vuBars) {
        bar.style.height = '10px';
      }
      vuDecayTimer = null;
    }, 240);
  };

  const highlightPadButton = (padId: SoundboardPadId, sourceEl?: HTMLElement | null): HTMLButtonElement | null => {
    const btn =
      (sourceEl as HTMLButtonElement | null) ??
      modalRoot.querySelector<HTMLButtonElement>(`[data-pad="${padId}"]`);
    if (btn) {
      btn.classList.remove('is-hit');
      void btn.offsetWidth;
      btn.classList.add('is-hit');
      setTimeout(() => btn.classList.remove('is-hit'), 220);
    }
    return btn;
  };

  const triggerPad = (
    padId: SoundboardPadId,
    sourceEl?: HTMLElement | null,
    countReward = true,
  ): void => {
    const pad = SOUNDBOARD_PADS.find((p) => p.id === padId);
    if (!pad) return;

    playSoundboardPad(padId);
    pulseEq(1.1);

    const btn = highlightPadButton(padId, sourceEl);

    if (statusEl && countReward) {
      statusEl.textContent = `${pad.icon} ${pad.label}`;
    }

    if (countReward) {
      vibrateTap();
      const center = getElementCenter(btn ?? modalRoot);
      spawnComicBurst(center.x, center.y, { emojis: pad.emojis, count: 8, spread: 64 });
      const nowMs = Date.now();
      if (nowMs - lastRewardAtMs >= PAD_REWARD_COOLDOWN_MS) {
        lastRewardAtMs = nowMs;
        addEnergy(1, 'beatsPlayed');
        spawnFloatingReward(center.x, center.y - 20, '+1 ⚡');
      } else {
        // Still record pad hit toward DJ Speakerman achievement without energy spam
        addEnergy(0, 'beatsPlayed');
      }
    }
  };

  const clearPlayhead = (): void => {
    for (const btn of stepButtons) {
      btn.classList.remove('is-current');
    }
  };

  const syncGridUI = (): void => {
    for (const btn of stepButtons) {
      const r = Number(btn.dataset.row);
      const s = Number(btn.dataset.step);
      const active = Boolean(grid[r]?.[s]);
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    }
  };

  const syncPresetButtonsUI = (): void => {
    for (const btn of presetButtons) {
      const isMatch = btn.dataset.preset === activePresetId;
      btn.classList.toggle('is-active', isMatch);
      btn.setAttribute('aria-pressed', isMatch ? 'true' : 'false');
    }
  };

  const syncTempoButtonsUI = (): void => {
    for (const btn of tempoButtons) {
      const isMatch = Number(btn.dataset.bpm) === currentBpm;
      btn.classList.toggle('is-active', isMatch);
      btn.setAttribute('aria-pressed', isMatch ? 'true' : 'false');
    }
  };

  const playSequencerStep = (stepIndex: number): void => {
    clearPlayhead();
    let hitsInStep = 0;

    for (let rowIdx = 0; rowIdx < SEQUENCER_TRACKS.length; rowIdx++) {
      const track = SEQUENCER_TRACKS[rowIdx]!;
      const cellBtn = modalRoot.querySelector<HTMLButtonElement>(
        `.dj-seq-step[data-row="${rowIdx}"][data-step="${stepIndex}"]`,
      );
      cellBtn?.classList.add('is-current');

      if (grid[rowIdx]?.[stepIndex]) {
        hitsInStep += 1;
        playSoundboardPad(track.padId);
        highlightPadButton(track.padId);
      }
    }

    if (hitsInStep > 0) {
      pulseEq(0.95 + hitsInStep * 0.15);
    }
  };

  const hideFloatingDjBar = (): void => {
    document.getElementById('dj-live-bar')?.remove();
  };

  const showFloatingDjBar = (): void => {
    if (typeof document === 'undefined' || !document.body) return;
    hideFloatingDjBar();
    const bar = document.createElement('div');
    bar.id = 'dj-live-bar';
    bar.className = 'dj-live-bar';
    bar.setAttribute('role', 'region');
    bar.setAttribute('aria-label', 'Ritmo DJ de Speakerman sonando');
    bar.innerHTML = `
      <span class="dj-live-label">🎧 Ritmo DJ · ${currentBpm} BPM</span>
      <button type="button" class="dj-live-stop" id="dj-live-stop-btn" aria-label="Detener ritmo DJ">⏹️ Parar</button>
    `;
    bar.querySelector('#dj-live-stop-btn')?.addEventListener('click', () => {
      stopLoop();
    });
    document.body.appendChild(bar);
  };

  const stopLoop = (): void => {
    if (loopTimer !== null) {
      clearInterval(loopTimer);
      loopTimer = null;
    }
    currentStep = -1;
    clearPlayhead();
    hideFloatingDjBar();
    document.body.classList.remove('party-beat-active');
    if (loopBtn) {
      loopBtn.textContent = '▶️ Activar Ritmo Alianza';
      loopBtn.setAttribute('aria-pressed', 'false');
      loopBtn.classList.remove('is-playing');
    }
  };

  const startSequencerInterval = (): void => {
    if (loopTimer !== null) {
      clearInterval(loopTimer);
      loopTimer = null;
    }
    loopTimer = setInterval(() => {
      if (isMuted()) {
        stopLoop();
        return;
      }
      currentStep = (currentStep + 1) % SEQUENCER_STEPS;
      playSequencerStep(currentStep);
    }, getStepIntervalMs(currentBpm));
  };

  const toggleLoop = (): void => {
    vibrateTap();
    if (loopTimer !== null) {
      stopLoop();
      if (statusEl) statusEl.textContent = 'Ritmo detenido';
      return;
    }
    if (isMuted()) {
      if (statusEl) statusEl.textContent = '🔇 Activa el sonido para escuchar el ritmo';
      return;
    }

    currentStep = 0;
    document.body.classList.add('party-beat-active');
    if (loopBtn) {
      loopBtn.textContent = '⏹️ Detener Ritmo';
      loopBtn.setAttribute('aria-pressed', 'true');
      loopBtn.classList.add('is-playing');
    }
    const activePreset = DJ_PRESET_GROOVES.find((p) => p.id === activePresetId);
    if (statusEl) {
      statusEl.textContent = `${activePreset?.label ?? '🎛️ Ritmo'} · ${currentBpm} BPM`;
    }

    playSequencerStep(0);
    startSequencerInterval();
  };

  const applyPreset = (presetId: DjPresetGroove['id']): void => {
    const preset = DJ_PRESET_GROOVES.find((p) => p.id === presetId);
    if (!preset) return;

    vibrateTap();
    activePresetId = preset.id;
    currentBpm = preset.bpm;
    for (let r = 0; r < preset.steps.length; r++) {
      grid[r] = [...preset.steps[r]!];
    }
    syncGridUI();
    syncPresetButtonsUI();
    syncTempoButtonsUI();

    if (statusEl) {
      statusEl.textContent = `${preset.label} cargado (${currentBpm} BPM)`;
    }

    if (loopTimer !== null) {
      startSequencerInterval();
    }
  };

  const setTempo = (bpm: DjTempoBpm): void => {
    if (!DJ_TEMPOS.includes(bpm)) return;
    vibrateTap();
    currentBpm = bpm;
    syncTempoButtonsUI();
    if (statusEl) {
      statusEl.textContent = `⚡ Tempo ajustado a ${currentBpm} BPM`;
    }
    if (loopTimer !== null) {
      startSequencerInterval();
    }
  };

  const padButtons = modalRoot.querySelectorAll<HTMLButtonElement>('.sound-pad-btn');
  for (const btn of padButtons) {
    btn.addEventListener('click', () => {
      const id = btn.dataset.pad as SoundboardPadId | undefined;
      if (id) triggerPad(id, btn, true);
    });
  }

  for (const btn of presetButtons) {
    btn.addEventListener('click', () => {
      const presetId = btn.dataset.preset as DjPresetGroove['id'] | undefined;
      if (presetId) applyPreset(presetId);
    });
  }

  for (const btn of tempoButtons) {
    btn.addEventListener('click', () => {
      const bpm = Number(btn.dataset.bpm) as DjTempoBpm;
      setTempo(bpm);
    });
  }

  for (const btn of stepButtons) {
    btn.addEventListener('click', () => {
      const r = Number(btn.dataset.row);
      const s = Number(btn.dataset.step);
      const track = SEQUENCER_TRACKS[r];
      if (!track || !grid[r]) return;

      const nextActive = !grid[r]![s];
      grid[r]![s] = nextActive;
      btn.classList.toggle('is-active', nextActive);
      btn.setAttribute('aria-pressed', nextActive ? 'true' : 'false');
      vibrateTap();

      if (nextActive) {
        playSoundboardPad(track.padId);
        pulseEq(0.95);
        if (statusEl) {
          statusEl.textContent = `${track.icon} ${track.label} paso ${s + 1} activado`;
        }
      } else if (statusEl) {
        statusEl.textContent = `${track.icon} ${track.label} paso ${s + 1} apagado`;
      }
    });
  }

  loopBtn?.addEventListener('click', toggleLoop);
  bgToggleBtn?.addEventListener('click', () => {
    keepPlayingOnClose = !keepPlayingOnClose;
    vibrateTap();
    bgToggleBtn.classList.toggle('is-active', keepPlayingOnClose);
    bgToggleBtn.setAttribute('aria-pressed', keepPlayingOnClose ? 'true' : 'false');
    if (statusEl) {
      statusEl.textContent = keepPlayingOnClose
        ? '🎵 ¡El ritmo seguirá sonando en la Base al cerrar!'
        : '⏹️ El ritmo se detendrá al cerrar el estudio';
    }
  });

  const open = (): void => {
    hideFloatingDjBar();
    modalRoot.hidden = false;
    modalRoot.querySelector<HTMLButtonElement>('#soundboard-close')?.focus();
  };

  const close = (): void => {
    if (!keepPlayingOnClose || loopTimer === null) {
      stopLoop();
    } else {
      showFloatingDjBar();
    }
    if (vuDecayTimer !== null) {
      clearTimeout(vuDecayTimer);
      vuDecayTimer = null;
    }
    modalRoot.hidden = true;
    triggerButton?.focus();
  };

  triggerButton?.addEventListener('click', open);
  modalRoot.querySelector('#soundboard-close')?.addEventListener('click', close);
  modalRoot.querySelector('#soundboard-backdrop')?.addEventListener('click', (event) => {
    if (event.target === event.currentTarget) close();
  });

  document.addEventListener('keydown', (event) => {
    if (modalRoot.hidden || !modalRoot.isConnected) return;
    if (event.key === 'Escape') {
      close();
      return;
    }
    const num = Number(event.key);
    if (num >= 1 && num <= SOUNDBOARD_PADS.length) {
      const pad = SOUNDBOARD_PADS[num - 1];
      if (pad) triggerPad(pad.id, null, true);
    }
  });

  return { open, close, stopLoop };
}
