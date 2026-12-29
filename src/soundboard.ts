import { isMuted, playSoundboardPad, type SoundboardPadId } from './audio';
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

export const SOUNDBOARD_PADS: ReadonlyArray<PadConfig> = [
  { id: 'bass', keyHint: '1', icon: '🥁', label: 'Boom Bass', colorClass: 'pad-red', emojis: ['🥁', '🔊', '💥'] },
  { id: 'drop', keyHint: '2', icon: '🔊', label: 'Drop Sónico', colorClass: 'pad-crimson', emojis: ['🔊', '⚡', '💥'] },
  { id: 'warp', keyHint: '3', icon: '📺', label: 'Warp TV', colorClass: 'pad-purple', emojis: ['📺', '💜', '✨'] },
  { id: 'siren', keyHint: '4', icon: '🚨', label: 'Alerta Base', colorClass: 'pad-amber', emojis: ['🚨', '⚡', '💥'] },
  { id: 'titan', keyHint: '5', icon: '⚡', label: 'Carga Titán', colorClass: 'pad-gold', emojis: ['⚡', '👑', '🔥'] },
  { id: 'groove', keyHint: '6', icon: '🎵', label: 'Ritmo Alianza', colorClass: 'pad-cyan', emojis: ['🎵', '🎶', '🔊'] },
];

const BEAT_PATTERN: readonly SoundboardPadId[] = ['bass', 'groove', 'drop', 'warp'];
const BEAT_INTERVAL_MS = 508; // ~118 BPM
const PAD_REWARD_COOLDOWN_MS = 3000;

/**
 * Inicializa el modal "Mesa Sónica de Speakerman" con 6 pads interactivos (teclas 1–6)
 * y un loop rítmico opcional ("Modo Fiesta") que detiene su temporizador al cerrar o silenciar.
 */
export function initSoundboardModal(
  modalRoot: HTMLElement | null,
  triggerButton: HTMLElement | null,
): { open: () => void; close: () => void; stopLoop: () => void } {
  if (!modalRoot) {
    return { open: () => {}, close: () => {}, stopLoop: () => {} };
  }

  let loopTimer: ReturnType<typeof setInterval> | null = null;
  let loopStep = 0;
  let lastRewardAtMs = 0;

  const padsHtml = SOUNDBOARD_PADS.map(
    (pad) => `
      <button
        type="button"
        class="sound-pad-btn ${pad.colorClass}"
        data-pad="${pad.id}"
        aria-label="Tocar pad ${pad.label} (tecla ${pad.keyHint})"
      >
        <span class="sound-pad-key" aria-hidden="true">${pad.keyHint}</span>
        <span class="sound-pad-icon" aria-hidden="true">${pad.icon}</span>
        <span class="sound-pad-label">${pad.label}</span>
      </button>
    `,
  ).join('');

  modalRoot.innerHTML = `
    <div class="space-modal-backdrop" id="soundboard-backdrop">
      <div class="space-modal-card soundboard-card" role="dialog" aria-modal="true" aria-labelledby="soundboard-title">
        <div class="space-modal-header">
          <h2 id="soundboard-title">🎹 Mesa Sónica de Speakerman</h2>
          <button type="button" class="space-modal-close" id="soundboard-close" aria-label="Cerrar mesa sónica">×</button>
        </div>

        <p class="soundboard-subtitle">¡Crea beats de La Alianza! Toca los pads o usa las teclas 1 al 6.</p>

        <div class="sound-eq-bars" id="sound-eq-bars" aria-hidden="true">
          <span class="eq-bar"></span>
          <span class="eq-bar"></span>
          <span class="eq-bar"></span>
          <span class="eq-bar"></span>
          <span class="eq-bar"></span>
          <span class="eq-bar"></span>
        </div>

        <div class="sound-pads-grid">
          ${padsHtml}
        </div>

        <div class="soundboard-footer">
          <button type="button" class="sound-loop-btn" id="sound-loop-btn" aria-pressed="false">
            🎛️ Activar Ritmo Alianza
          </button>
          <span class="soundboard-status" id="soundboard-status" aria-live="polite">¡Listo para mezclar!</span>
        </div>
      </div>
    </div>
  `;

  modalRoot.hidden = true;

  const eqContainer = modalRoot.querySelector<HTMLElement>('#sound-eq-bars');
  const loopBtn = modalRoot.querySelector<HTMLButtonElement>('#sound-loop-btn');
  const statusEl = modalRoot.querySelector<HTMLElement>('#soundboard-status');

  const pulseEq = (): void => {
    if (!eqContainer) return;
    eqContainer.classList.remove('is-pulsing');
    void eqContainer.offsetWidth;
    eqContainer.classList.add('is-pulsing');
  };

  const triggerPad = (padId: SoundboardPadId, sourceEl?: HTMLElement | null, countReward = true): void => {
    const pad = SOUNDBOARD_PADS.find((p) => p.id === padId);
    if (!pad) return;

    playSoundboardPad(padId);
    pulseEq();

    const btn = sourceEl ?? modalRoot.querySelector<HTMLButtonElement>(`[data-pad="${padId}"]`);
    if (btn) {
      btn.classList.remove('is-hit');
      void btn.offsetWidth;
      btn.classList.add('is-hit');
      setTimeout(() => btn.classList.remove('is-hit'), 260);
    }

    if (statusEl) {
      statusEl.textContent = `${pad.icon} ${pad.label}`;
    }

    if (countReward) {
      const center = getElementCenter(btn ?? modalRoot);
      spawnComicBurst(center.x, center.y, { emojis: pad.emojis, count: 8, spread: 64 });
      const nowMs = Date.now();
      if (nowMs - lastRewardAtMs >= PAD_REWARD_COOLDOWN_MS) {
        lastRewardAtMs = nowMs;
        addEnergy(1, 'beatsPlayed');
        spawnFloatingReward(center.x, center.y - 20, '+1 ⚡');
      } else {
        // Still record pad hit toward DJ Speakerman achievement without extra energy spam
        addEnergy(0, 'beatsPlayed');
      }
    }
  };

  const stopLoop = (): void => {
    if (loopTimer !== null) {
      clearInterval(loopTimer);
      loopTimer = null;
    }
    document.body.classList.remove('party-beat-active');
    if (loopBtn) {
      loopBtn.textContent = '🎛️ Activar Ritmo Alianza';
      loopBtn.setAttribute('aria-pressed', 'false');
      loopBtn.classList.remove('is-playing');
    }
  };

  const toggleLoop = (): void => {
    if (loopTimer !== null) {
      stopLoop();
      if (statusEl) statusEl.textContent = 'Ritmo detenido';
      return;
    }
    if (isMuted()) {
      if (statusEl) statusEl.textContent = '🔇 Activa el sonido para escuchar el ritmo';
      return;
    }

    loopStep = 0;
    document.body.classList.add('party-beat-active');
    if (loopBtn) {
      loopBtn.textContent = '⏹️ Detener Ritmo';
      loopBtn.setAttribute('aria-pressed', 'true');
      loopBtn.classList.add('is-playing');
    }
    if (statusEl) statusEl.textContent = '🔥 ¡Modo Fiesta Speakerman activo!';

    triggerPad(BEAT_PATTERN[0]!, null, false);
    loopTimer = setInterval(() => {
      if (isMuted()) {
        stopLoop();
        return;
      }
      loopStep = (loopStep + 1) % BEAT_PATTERN.length;
      const nextPad = BEAT_PATTERN[loopStep] ?? 'bass';
      triggerPad(nextPad, null, false);
    }, BEAT_INTERVAL_MS);
  };

  const padButtons = modalRoot.querySelectorAll<HTMLButtonElement>('.sound-pad-btn');
  for (const btn of padButtons) {
    btn.addEventListener('click', () => {
      const id = btn.dataset.pad as SoundboardPadId | undefined;
      if (id) triggerPad(id, btn, true);
    });
  }

  loopBtn?.addEventListener('click', toggleLoop);

  const open = (): void => {
    modalRoot.hidden = false;
    modalRoot.querySelector<HTMLButtonElement>('#soundboard-close')?.focus();
  };

  const close = (): void => {
    stopLoop();
    modalRoot.hidden = true;
    triggerButton?.focus();
  };

  triggerButton?.addEventListener('click', open);
  modalRoot.querySelector('#soundboard-close')?.addEventListener('click', close);
  modalRoot.querySelector('#soundboard-backdrop')?.addEventListener('click', (event) => {
    if (event.target === event.currentTarget) close();
  });

  document.addEventListener('keydown', (event) => {
    if (modalRoot.hidden) return;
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
