import { playCameoSound, playToggleSound } from './audio';
import { vibrateTap } from './haptics';
import { getElementCenter, spawnComicBurst, spawnShockwave } from './particles';
import {
  ACHIEVEMENTS,
  ALLIANCE_ALLIES,
  getAllianceRank,
  loadProgress,
} from './progression';
import { ALLIANCE_BACKDROPS } from './space-scene';
import type { BackdropId } from './types';

export interface HqModalOptions {
  onSelectBackdrop: (backdrop: BackdropId) => void;
}

/**
 * Inicializa el modal "Cuartel de La Alianza" con rango, Escuadrón @skibidi desbloqueable,
 * selector visual de los 3 escenarios WebP y vitrina de medallas.
 */
export function initHqModal(
  modalRoot: HTMLElement | null,
  triggerButton: HTMLElement | null,
  options: HqModalOptions,
): { open: () => void; close: () => void; render: () => void } {
  if (!modalRoot) {
    return { open: () => {}, close: () => {}, render: () => {} };
  }

  modalRoot.innerHTML = `
    <div class="space-modal-backdrop" id="hq-backdrop">
      <div class="space-modal-card hq-modal-card" role="dialog" aria-modal="true" aria-labelledby="hq-title">
        <div class="space-modal-header">
          <h2 id="hq-title">🏆 Cuartel de La Alianza</h2>
          <button type="button" class="space-modal-close" id="hq-close" aria-label="Cerrar cuartel de La Alianza">×</button>
        </div>

        <div class="hq-profile-card" id="hq-profile-card"></div>

        <section class="hq-section" aria-label="Escuadrón de La Alianza desbloqueable">
          <div class="hq-section-head">
            <h3 class="hq-section-title">🛡️ Escuadrón de La Alianza</h3>
            <span class="hq-ally-quote" id="hq-ally-quote" aria-live="polite">Toca un aliado desbloqueado para saludarlo</span>
          </div>
          <div class="hq-allies-grid" id="hq-allies-grid"></div>
        </section>

        <section class="hq-section" aria-label="Escenarios de la base">
          <h3 class="hq-section-title">🏙️ Escenarios de La Alianza</h3>
          <div class="hq-bases-grid" id="hq-bases-grid"></div>
        </section>

        <section class="hq-section" aria-label="Medallas desbloqueables">
          <h3 class="hq-section-title">🎖️ Medallas de Misión</h3>
          <div class="hq-badges-grid" id="hq-badges-grid"></div>
        </section>
      </div>
    </div>
  `;

  modalRoot.hidden = true;

  const profileEl = modalRoot.querySelector<HTMLElement>('#hq-profile-card')!;
  const alliesEl = modalRoot.querySelector<HTMLElement>('#hq-allies-grid')!;
  const allyQuoteEl = modalRoot.querySelector<HTMLElement>('#hq-ally-quote')!;
  const basesEl = modalRoot.querySelector<HTMLElement>('#hq-bases-grid')!;
  const badgesEl = modalRoot.querySelector<HTMLElement>('#hq-badges-grid')!;

  const render = (): void => {
    const progress = loadProgress();
    const rank = getAllianceRank(progress.energy);
    const pct =
      rank.nextThreshold === null
        ? 100
        : Math.min(
            100,
            Math.round(
              ((progress.energy - rank.minEnergy) /
                Math.max(1, rank.nextThreshold - rank.minEnergy)) *
                100,
            ),
          );
    const nextText =
      rank.nextThreshold === null
        ? '¡Rango máximo alcanzado!'
        : `Siguiente rango: ${progress.energy}/${rank.nextThreshold} ⚡`;

    profileEl.innerHTML = `
      <div class="hq-rank-row">
        <div class="hq-rank-badge">
          <span class="hq-rank-icon" aria-hidden="true">${rank.icon}</span>
          <div>
            <div class="hq-rank-title">${rank.title}</div>
            <div class="hq-rank-next">${nextText}</div>
          </div>
        </div>
        <div class="hq-energy-pill">⚡ ${progress.energy} Energía</div>
      </div>
      <div class="hq-progress-track" aria-hidden="true">
        <div class="hq-progress-fill" style="width: ${pct}%"></div>
      </div>
      <div class="hq-stats-row">
        <span>📡 Portales: <strong>${progress.stats.portalsSent}</strong></span>
        <span>🚽 Invasores: <strong>${progress.stats.skibidisFlushed}</strong></span>
        <span>👑 Jefes: <strong>${progress.stats.bossesDefeated}</strong></span>
        <span>🏆 Récord: <strong>${progress.stats.bestWaveScore}</strong></span>
        <span>🎯 Relojes: <strong>${progress.stats.clockSolved}</strong></span>
        <span>⚡ Combos: <strong>${progress.stats.combosTriggered}</strong></span>
      </div>
    `;

    alliesEl.innerHTML = '';
    for (const ally of ALLIANCE_ALLIES) {
      const unlocked = progress.energy >= ally.minEnergy;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `hq-ally-card${unlocked ? ' is-unlocked' : ' is-locked'}`;
      btn.dataset.ally = ally.id;
      btn.disabled = !unlocked;
      btn.style.setProperty('--ally-color', ally.color);
      btn.innerHTML = `
        <span class="hq-ally-icon" aria-hidden="true">${unlocked ? ally.icon : '🔒'}</span>
        <strong class="hq-ally-name">${ally.name}</strong>
        <span class="hq-ally-meta">${unlocked ? ally.faction : `Necesita ${ally.minEnergy} ⚡`}</span>
      `;
      if (unlocked) {
        btn.addEventListener('click', () => {
          vibrateTap();
          playCameoSound(ally.id === 'astro-trophy' ? 'gman' : 'plungerman');
          allyQuoteEl.textContent = `${ally.icon} ${ally.name}: "${ally.quote}"`;
          const center = getElementCenter(btn);
          spawnShockwave(center.x, center.y, ally.color, 110, 5);
          spawnComicBurst(center.x, center.y, {
            emojis: [ally.icon, '⚡', '✨'],
            colors: [ally.color, '#ffffff', '#fbbf24'],
            count: 10,
          });
        });
      }
      alliesEl.appendChild(btn);
    }

    basesEl.innerHTML = '';
    for (const base of ALLIANCE_BACKDROPS) {
      const isSelected = progress.selectedBackdrop === base.id;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `hq-base-card${isSelected ? ' is-selected' : ''}`;
      btn.dataset.backdrop = base.id;
      btn.setAttribute('aria-pressed', isSelected ? 'true' : 'false');
      btn.innerHTML = `
        <img src="${base.url}" alt="" class="hq-base-thumb" loading="lazy" decoding="async" aria-hidden="true" />
        <div class="hq-base-info">
          <strong>${base.icon} ${base.name}</strong>
          <span>${isSelected ? '✓ Activa ahora' : 'Toca para activar'}</span>
        </div>
      `;
      btn.addEventListener('click', () => {
        vibrateTap();
        playToggleSound();
        options.onSelectBackdrop(base.id);
        render();
      });
      basesEl.appendChild(btn);
    }

    badgesEl.innerHTML = '';
    for (const badge of ACHIEVEMENTS) {
      const unlocked = progress.achievements.includes(badge.id);
      const card = document.createElement('article');
      card.className = `hq-badge-card${unlocked ? ' is-unlocked' : ' is-locked'}`;
      card.dataset.badge = badge.id;
      card.innerHTML = `
        <span class="hq-badge-icon" aria-hidden="true">${unlocked ? badge.icon : '🔒'}</span>
        <div class="hq-badge-body">
          <strong>${badge.title}</strong>
          <p>${badge.description}</p>
        </div>
      `;
      badgesEl.appendChild(card);
    }
  };

  const open = (): void => {
    modalRoot.hidden = false;
    render();
    modalRoot.querySelector<HTMLButtonElement>('#hq-close')?.focus();
  };

  const close = (): void => {
    modalRoot.hidden = true;
    triggerButton?.focus();
  };

  triggerButton?.addEventListener('click', open);
  modalRoot.querySelector('#hq-close')?.addEventListener('click', close);
  modalRoot.querySelector('#hq-backdrop')?.addEventListener('click', (event) => {
    if (event.target === event.currentTarget) close();
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !modalRoot.hidden) close();
  });

  return { open, close, render };
}
