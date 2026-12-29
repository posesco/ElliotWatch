import allianceHqUrl from './assets/images/alliance_hq_backdrop_1798024475755.webp';
import skibidiBattleCityUrl from './assets/images/skibidi_city_battleground_1798029277362.webp';
import skibidiOutpostUrl from './assets/images/skibidi_city_outpost_1798027786664.webp';
import { playRocketBoostSound } from './audio';
import { vibrateTap } from './haptics';
import type {
  BackdropId,
  ClockPrefix,
  PortalDirection,
  PortalPayloadKind,
  TogetherStatus,
  ZonedTime,
} from './types';

export interface PortalPayloadItem {
  id: PortalPayloadKind;
  emoji: string;
  label: string;
  buttonText: string;
  toast: string;
  replyToEs: string;
  replyToCo: string;
  dreamText: string;
}

export const PORTAL_PAYLOADS: ReadonlyArray<PortalPayloadItem> = [
  {
    id: 'hug',
    emoji: '❤️',
    label: 'Abrazo',
    buttonText: 'Enviar abrazo por portal',
    toast: '📺⚡🔊 ¡Teletransportando onda de cariño!',
    replyToEs: '¡Onda de cariño recibida, campeón! ❤️',
    replyToCo: '¡Abrazo teletransportado, Papá! ❤️',
    dreamText: '💤 Soñando con tu abrazo... ❤️',
  },
  {
    id: 'sonic-beat',
    emoji: '🔊',
    label: 'Beat Sónico',
    buttonText: 'Enviar Beat Sónico 🔊',
    toast: '🔊⚡ ¡Subiendo el volumen por el portal!',
    replyToEs: '¡Qué beat tan épico, Speakerman! 🔊',
    replyToCo: '¡Subiendo el bajo en Bogotá! 🔊',
    dreamText: '💤 Soñando con ritmos sónicos... 🔊',
  },
  {
    id: 'tv-signal',
    emoji: '📺',
    label: 'Señal TV',
    buttonText: 'Enviar Señal TV 📺',
    toast: '📺💜 ¡Transmitiendo señal secreta de La Alianza!',
    replyToEs: '¡Señal TV recibida en Madrid! 📺',
    replyToCo: '¡Mensaje de Papá TV Man en pantalla! 📺',
    dreamText: '💤 Señal TV guardada en sueños... 📺',
  },
  {
    id: 'plunger',
    emoji: '🪠',
    label: 'Saludo Plunger',
    buttonText: 'Enviar Saludo Plunger 🪠',
    toast: '🪠⚡ ¡Choca esos destapadores por el portal!',
    replyToEs: '¡Por La Alianza, Elliot! 🪠',
    replyToCo: '¡Choca esos destapadores, Papá! 🪠',
    dreamText: '💤 Plungerman cuidando tus sueños... 🪠',
  },
  {
    id: 'titan-charge',
    emoji: '⚡',
    label: 'Recarga Titán',
    buttonText: 'Enviar Recarga Titán ⚡',
    toast: '⚡🔥 ¡Enviando núcleo de energía Titán!',
    replyToEs: '¡Núcleo Titán al 100%! ⚡',
    replyToCo: '¡Energía Titán recargada! ⚡',
    dreamText: '💤 Recargando núcleo Titán... ⚡',
  },
];

export const PORTAL_PAYLOAD_BY_ID: Readonly<Record<PortalPayloadKind, PortalPayloadItem>> = {
  hug: PORTAL_PAYLOADS[0]!,
  'sonic-beat': PORTAL_PAYLOADS[1]!,
  'tv-signal': PORTAL_PAYLOADS[2]!,
  plunger: PORTAL_PAYLOADS[3]!,
  'titan-charge': PORTAL_PAYLOADS[4]!,
};

export interface PortalDeliveryPayload {
  kind: PortalPayloadKind;
  from: ClockPrefix;
  to: ClockPrefix;
}

export interface RocketBridgeOptions {
  onPortalLaunch?: (payload: PortalDeliveryPayload) => void;
  onPortalDelivered?: (payload: PortalDeliveryPayload) => void;
}

export interface AllianceBackdropMeta {
  id: BackdropId;
  icon: string;
  name: string;
  description: string;
  url: string;
}

export const ALLIANCE_BACKDROPS: ReadonlyArray<AllianceBackdropMeta> = [
  {
    id: 'battleground',
    icon: '🏙️',
    name: 'Ciudad en Batalla',
    description: 'Zona urbana con Titan Cameraman y reflectores aéreos.',
    url: skibidiBattleCityUrl,
  },
  {
    id: 'hq',
    icon: '🏛️',
    name: 'Cuartel de La Alianza',
    description: 'Base central de operaciones de Speakerman y TV Man.',
    url: allianceHqUrl,
  },
  {
    id: 'outpost',
    icon: '🗼',
    name: 'Puesto de Avanzada',
    description: 'Torre táctica de vigilancia en las afueras de la ciudad.',
    url: skibidiOutpostUrl,
  },
];

export const ALLIANCE_BACKDROP_BY_ID: Readonly<Record<BackdropId, AllianceBackdropMeta>> = {
  battleground: ALLIANCE_BACKDROPS[0]!,
  hq: ALLIANCE_BACKDROPS[1]!,
  outpost: ALLIANCE_BACKDROPS[2]!,
};

/**
 * Cambia la imagen de fondo de la escena de La Alianza sin alterar el DOM del backdrop.
 */
export function setSceneBackdrop(
  sceneContainer: HTMLElement | null,
  backdropId: BackdropId,
): void {
  if (!sceneContainer) return;
  const img = sceneContainer.querySelector<HTMLImageElement>('.alliance-hq-bg');
  const meta = ALLIANCE_BACKDROP_BY_ID[backdropId] ?? ALLIANCE_BACKDROP_BY_ID.battleground;
  if (img && img.getAttribute('src') !== meta.url) {
    img.setAttribute('src', meta.url);
    img.dataset.backdrop = meta.id;
  }
}

let activeBoostTimer: ReturnType<typeof setTimeout> | null = null;
let activeDeliveryTimer: ReturnType<typeof setTimeout> | null = null;
let selectedPayloadKind: PortalPayloadKind = 'hug';
let currentPortalDirection: PortalDirection = 'co-to-es';

function isReducedMotionPreferred(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

/**
 * Calcula la diferencia horaria en horas enteras entre Colombia y España
 * (soportando cambios de horario de invierno/verano y cruce de medianoche).
 */
export function getHoursDifference(coZoned: ZonedTime, esZoned: ZonedTime): number {
  const coTotalMinutes = coZoned.hours24 * 60 + coZoned.minutes;
  const esTotalMinutes = esZoned.hours24 * 60 + esZoned.minutes;
  const diffMinutes = (((esTotalMinutes - coTotalMinutes) % 1440) + 1440) % 1440;
  return Math.round(diffMinutes / 60);
}

/**
 * Formatea la diferencia horaria corta para el puente de La Alianza (ej. "+6 h" o "+7 h").
 */
export function formatHoursDifference(coZoned: ZonedTime, esZoned: ZonedTime): string {
  const diffHours = getHoursDifference(coZoned, esZoned);
  if (diffHours === 0) {
    return '0 h';
  }
  return `+${diffHours} h`;
}

/**
 * Formatea la etiqueta descriptiva de diferencia horaria en español (ej. "6 horas de diferencia").
 */
export function formatHoursDifferenceLabel(coZoned: ZonedTime, esZoned: ZonedTime): string {
  const diffHours = getHoursDifference(coZoned, esZoned);
  return diffHours === 1 ? '1 hora de diferencia' : `${diffHours} horas de diferencia`;
}

/**
 * Inicializa la escena ambiental inspirada en la serie Skibidi Toilet:
 * campo de batalla urbano con edificios, Titan Cameraman al fondo, helicóptero Speakerman,
 * dron cámara de La Alianza y cameos de Plungerman (Cameraman) y G-Man Skibidi Toilet.
 */
export function initSpaceParallax(sceneContainer: HTMLElement | null): () => void {
  if (!sceneContainer) {
    return () => {};
  }

  let backdropLayer = sceneContainer.querySelector<HTMLElement>('.space-backdrop-layer');
  if (!backdropLayer) {
    backdropLayer = document.createElement('div');
    backdropLayer.className = 'space-backdrop-layer alliance-base-layer';
    backdropLayer.setAttribute('aria-hidden', 'true');

    backdropLayer.innerHTML = `
      <div class="alliance-hq-photo-wrap">
        <img
          src="${skibidiBattleCityUrl}"
          alt=""
          class="alliance-hq-bg"
          decoding="async"
          referrerpolicy="no-referrer"
        />
        <div class="alliance-hq-scrim"></div>
      </div>

      <!-- Reflectores aéreos barriendo el cielo urbano -->
      <div class="city-searchlight beam-left"></div>
      <div class="city-searchlight beam-right"></div>

      <!-- Helicóptero Speakerman patrullando la ciudad -->
      <div class="skibidi-helicopter" aria-hidden="true">
        <svg viewBox="0 0 180 76" class="heli-svg">
          <!-- Rotor principal -->
          <rect class="heli-rotor" x="28" y="8" width="112" height="5" rx="2.5" fill="#cbd5e1" stroke="#07080c" stroke-width="2.5" />
          <rect x="80" y="12" width="8" height="12" fill="#64748b" stroke="#07080c" stroke-width="2.5" />
          <!-- Cola y estabilizador -->
          <path d="M 106 30 L 166 26 L 172 16 L 176 34 L 106 40 Z" fill="#1e222e" stroke="#07080c" stroke-width="3.5" />
          <circle cx="170" cy="24" r="6" fill="none" stroke="#ef4444" stroke-width="2.5" stroke-dasharray="4 3" />
          <!-- Fuselaje blindado -->
          <path d="M 42 24 L 110 24 Q 124 32 114 48 L 46 48 Q 30 42 42 24 Z" fill="#1e222e" stroke="#07080c" stroke-width="4" />
          <path d="M 46 28 H 76 L 68 42 H 44 Z" fill="#38bdf8" stroke="#07080c" stroke-width="2.5" opacity="0.85" />
          <!-- Parlante gigante montado bajo el helicóptero -->
          <rect x="58" y="46" width="46" height="24" rx="5" fill="#11131b" stroke="#07080c" stroke-width="3.5" />
          <circle cx="81" cy="58" r="8" fill="#1e222e" stroke="#ef4444" stroke-width="2.5" />
          <circle cx="81" cy="58" r="2.5" fill="#ef4444" />
        </svg>
      </div>

      <!-- Dron Cámara de La Alianza escaneando los edificios -->
      <div class="skibidi-cameo bg-cameo-camera-drone" aria-hidden="true">
        <svg viewBox="0 0 130 90" class="cameo-svg">
          <!-- Haz escáner azul -->
          <polygon points="24,44 0,84 48,84" fill="#38bdf8" opacity="0.22" />
          <!-- Turbinas laterales -->
          <rect class="heli-rotor" x="18" y="14" width="38" height="4" rx="2" fill="#e2e8f0" stroke="#07080c" stroke-width="2" />
          <rect class="heli-rotor" x="74" y="14" width="38" height="4" rx="2" fill="#e2e8f0" stroke="#07080c" stroke-width="2" />
          <line x1="37" y1="18" x2="46" y2="30" stroke="#475569" stroke-width="4" />
          <line x1="93" y1="18" x2="84" y2="30" stroke="#475569" stroke-width="4" />
          <!-- Cuerpo CCTV del dron -->
          <rect x="34" y="26" width="66" height="32" rx="7" fill="#cbd5e1" stroke="#07080c" stroke-width="4" />
          <rect x="22" y="30" width="16" height="24" rx="4" fill="#181c28" stroke="#07080c" stroke-width="3.5" />
          <circle cx="28" cy="42" r="6" fill="#38bdf8" stroke="#07080c" stroke-width="2" />
          <circle cx="26" cy="40" r="2" fill="#ffffff" />
          <circle cx="86" cy="36" r="3.5" fill="#ef4444" />
        </svg>
      </div>

      <!-- Cámara CCTV Cameraman vigilando la base (Superior Izquierda) -->
      <div class="alliance-cctv-cam" data-depth="0.025">
        <svg viewBox="0 0 110 74" class="cctv-svg">
          <rect x="0" y="14" width="16" height="40" rx="3" fill="#262c3d" stroke="#07080c" stroke-width="4" />
          <path d="M 14 34 L 38 34 L 46 44" fill="none" stroke="#475569" stroke-width="7" stroke-linecap="round" />
          <g class="cctv-head">
            <rect x="34" y="20" width="60" height="32" rx="6" fill="#cbd5e1" stroke="#07080c" stroke-width="4" />
            <rect x="38" y="24" width="42" height="10" rx="2" fill="#94a3b8" />
            <rect x="88" y="24" width="14" height="24" rx="4" fill="#1e222e" stroke="#07080c" stroke-width="3.5" />
            <circle cx="96" cy="36" r="5" fill="#38bdf8" />
            <circle cx="46" cy="43" r="3.5" fill="#ef4444" />
          </g>
        </svg>
      </div>

      <!-- Torre de Parlantes Speakerman con franjas de precaución (Izquierda media) -->
      <div class="alliance-rig rig-speaker-tower" data-depth="0.035">
        <svg viewBox="0 0 156 232" class="rig-svg" aria-hidden="true">
          <rect x="18" y="12" width="120" height="206" rx="12" fill="#141824" stroke="#07080c" stroke-width="5.5" />
          <!-- Franja industrial de precaución amarilla/negra -->
          <rect x="24" y="18" width="108" height="12" rx="3" fill="#eab308" stroke="#07080c" stroke-width="2.5" />
          <path d="M 32 18 L 42 30 M 52 18 L 62 30 M 72 18 L 82 30 M 92 18 L 102 30 M 112 18 L 122 30" stroke="#07080c" stroke-width="5" />
          <!-- Barras ecualizador rojo Speakerman -->
          <rect x="30" y="38" width="96" height="20" rx="4" fill="#0b0e17" stroke="#07080c" stroke-width="3" />
          <rect x="36" y="44" width="18" height="8" rx="1.5" fill="#ef4444" />
          <rect x="59" y="44" width="26" height="8" rx="1.5" fill="#ef4444" opacity="0.75" />
          <rect x="90" y="44" width="14" height="8" rx="1.5" fill="#ef4444" opacity="0.5" />
          <rect x="108" y="44" width="12" height="8" rx="1.5" fill="#38bdf8" />
          <!-- Upper Woofer -->
          <circle cx="78" cy="102" r="34" fill="#0b0e17" stroke="#07080c" stroke-width="4.5" />
          <circle cx="78" cy="102" r="26" fill="#1e2436" stroke="#ef4444" stroke-width="3" />
          <circle cx="78" cy="102" r="10" fill="#111520" stroke="#07080c" stroke-width="3" />
          <!-- Lower Woofer -->
          <circle cx="78" cy="174" r="30" fill="#0b0e17" stroke="#07080c" stroke-width="4.5" />
          <circle cx="78" cy="174" r="22" fill="#1e2436" stroke="#ef4444" stroke-width="3" />
          <circle cx="78" cy="174" r="8" fill="#111520" stroke="#07080c" stroke-width="3" />
        </svg>
      </div>

      <!-- Muro de Pantallas CRT TV Man con Radar Skibidi (Superior Derecha) -->
      <div class="alliance-rig rig-crt-bank" data-depth="0.03">
        <svg viewBox="0 0 176 220" class="rig-svg" aria-hidden="true">
          <!-- Top CRT Monitor (TV Man smiling feed) -->
          <rect x="20" y="14" width="136" height="86" rx="12" fill="#181c2b" stroke="#07080c" stroke-width="5.5" />
          <rect x="32" y="26" width="90" height="62" rx="8" fill="#231242" stroke="#07080c" stroke-width="4" />
          <path d="M 46 60 Q 77 78 108 60" fill="none" stroke="#d8b4fe" stroke-width="4" stroke-linecap="round" />
          <circle cx="62" cy="48" r="4.5" fill="#f3e8ff" />
          <circle cx="92" cy="48" r="4.5" fill="#f3e8ff" />
          <circle cx="138" cy="44" r="6" fill="#334155" stroke="#07080c" stroke-width="3" />
          <circle cx="138" cy="64" r="6" fill="#334155" stroke="#07080c" stroke-width="3" />
          <!-- Bottom Left Monitor: Radar con silueta Skibidi Toilet -->
          <rect x="12" y="114" width="76" height="82" rx="10" fill="#181c2b" stroke="#07080c" stroke-width="5" />
          <rect x="22" y="124" width="56" height="62" rx="6" fill="#17102a" stroke="#a855f7" stroke-width="2.5" />
          <rect x="34" y="156" width="32" height="18" rx="4" fill="#cbd5e1" stroke="#07080c" stroke-width="2" />
          <rect x="52" y="142" width="12" height="16" rx="2" fill="#cbd5e1" stroke="#07080c" stroke-width="2" />
          <circle cx="46" cy="144" r="9" fill="#fde68a" stroke="#07080c" stroke-width="2" />
          <circle cx="43" cy="142" r="1.5" fill="#07080c" />
          <circle cx="49" cy="142" r="1.5" fill="#07080c" />
          <path d="M 42 148 Q 46 151 50 148" fill="none" stroke="#07080c" stroke-width="1.8" />
          <!-- Bottom Right Monitor: Onda de frecuencia de La Alianza -->
          <rect x="96" y="114" width="68" height="82" rx="10" fill="#181c2b" stroke="#07080c" stroke-width="5" />
          <rect x="106" y="124" width="48" height="62" rx="6" fill="#101a2e" stroke="#38bdf8" stroke-width="2.5" />
          <path d="M 112 156 L 120 144 L 128 166 L 136 142 L 144 158 L 150 156" fill="none" stroke="#38bdf8" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" />
        </svg>
      </div>

      <!-- Cameo Personaje Alianza: Plungerman (Cameraman Élite) en la esquina inferior izquierda -->
      <div class="skibidi-cameo bg-cameo-cameraman" data-depth="0.04">
        <svg viewBox="0 0 180 210" class="cameo-svg" aria-hidden="true">
          <!-- Traje negro y camisa blanca con corbata azul Cameraman -->
          <path d="M 46 118 L 134 118 L 146 206 L 34 206 Z" fill="#181c28" stroke="#07080c" stroke-width="5.5" />
          <polygon points="68,118 112,118 98,190 82,190" fill="#e2e8f0" stroke="#07080c" stroke-width="4" />
          <polygon points="84,126 96,126 101,178 90,192 79,178" fill="#0284c7" stroke="#07080c" stroke-width="3.5" />
          <!-- Destapacaños (Plunger) derecho levantado en pose heroica -->
          <g transform="translate(148 112) rotate(18)">
            <rect x="-4" y="0" width="8" height="72" rx="3" fill="#475569" stroke="#07080c" stroke-width="3.5" />
            <path d="M -20 4 Q 0 -24 20 4 Z" fill="#dc2626" stroke="#07080c" stroke-width="4" />
            <ellipse cx="0" cy="4" rx="20" ry="5" fill="#991b1b" stroke="#07080c" stroke-width="3" />
          </g>
          <!-- Destapacaños izquierdo -->
          <g transform="translate(32 122) rotate(-22)">
            <rect x="-4" y="0" width="8" height="68" rx="3" fill="#475569" stroke="#07080c" stroke-width="3.5" />
            <path d="M -18 4 Q 0 -22 18 4 Z" fill="#dc2626" stroke="#07080c" stroke-width="4" />
          </g>
          <!-- Guantes negros -->
          <circle cx="38" cy="164" r="12" fill="#0f1119" stroke="#07080c" stroke-width="4" />
          <circle cx="144" cy="158" r="12" fill="#0f1119" stroke="#07080c" stroke-width="4" />
          <!-- Cabeza CCTV Clásica de Cameraman -->
          <rect x="78" y="96" width="24" height="24" rx="4" fill="#1e222e" stroke="#07080c" stroke-width="4" />
          <rect x="44" y="42" width="96" height="58" rx="10" fill="#e2e8f0" stroke="#07080c" stroke-width="5.5" />
          <rect x="52" y="50" width="66" height="14" rx="4" fill="#94a3b8" />
          <!-- Lente azul brillante -->
          <rect x="128" y="48" width="22" height="44" rx="6" fill="#181c28" stroke="#07080c" stroke-width="4.5" />
          <circle cx="144" cy="70" r="13" fill="#0ea5e9" stroke="#07080c" stroke-width="4" />
          <circle cx="146" cy="67" r="4.5" fill="#e0f2fe" />
          <!-- Indicador rojo de grabación -->
          <circle cx="62" cy="82" r="5" fill="#ef4444" stroke="#07080c" stroke-width="2" />
        </svg>
      </div>

      <!-- Cameo Personaje Skibidi: G-Man Skibidi Toilet blindado con láseres (Inferior Derecha) -->
      <div class="skibidi-cameo bg-cameo-skibidi" data-depth="0.045">
        <svg viewBox="0 0 210 210" class="cameo-svg" aria-hidden="true">
          <!-- Cañones láser laterales dorados -->
          <rect x="10" y="114" width="38" height="22" rx="6" fill="#272c3c" stroke="#07080c" stroke-width="4.5" />
          <circle cx="14" cy="125" r="7" fill="#fde047" stroke="#07080c" stroke-width="2.5" />
          <rect x="162" y="114" width="38" height="22" rx="6" fill="#272c3c" stroke="#07080c" stroke-width="4.5" />
          <circle cx="196" cy="125" r="7" fill="#fde047" stroke="#07080c" stroke-width="2.5" />
          <!-- Rayos láser cómicos de energía -->
          <line class="skibidi-laser-beam" x1="8" y1="125" x2="-36" y2="108" stroke="#fde047" stroke-width="5" stroke-linecap="round" opacity="0.85" />
          <!-- Tanque trasero blindado del inodoro -->
          <rect x="116" y="68" width="52" height="72" rx="8" fill="#cbd5e1" stroke="#07080c" stroke-width="5.5" />
          <rect x="112" y="62" width="60" height="14" rx="4" fill="#475569" stroke="#07080c" stroke-width="4" />
          <rect x="158" y="84" width="14" height="6" rx="2" fill="#eab308" stroke="#07080c" stroke-width="2.5" />
          <!-- Base de porcelana blindada -->
          <path d="M 40 124 H 164 L 152 178 Q 102 194 52 178 Z" fill="#f1f5f9" stroke="#07080c" stroke-width="5.5" />
          <rect x="64" y="176" width="76" height="24" rx="8" fill="#cbd5e1" stroke="#07080c" stroke-width="5" />
          <ellipse cx="96" cy="124" rx="56" ry="14" fill="#94a3b8" stroke="#07080c" stroke-width="5" />
          <!-- Cuello y cabeza graciosa tipo cómic con gafas oscuras (G-Toilet) -->
          <rect x="80" y="88" width="32" height="36" rx="8" fill="#fcd34d" stroke="#07080c" stroke-width="4.5" />
          <ellipse cx="96" cy="64" rx="32" ry="34" fill="#fde68a" stroke="#07080c" stroke-width="5.5" />
          <!-- Cabello peinado estilo cómic -->
          <path d="M 64 56 Q 74 24 102 28 Q 124 30 128 54 Q 112 42 96 44 Q 78 44 64 56 Z" fill="#334155" stroke="#07080c" stroke-width="4" />
          <!-- Gafas oscuras tácticas con destello amarillo -->
          <rect x="68" y="52" width="24" height="15" rx="4" fill="#0f172a" stroke="#07080c" stroke-width="3.5" />
          <rect x="100" y="52" width="24" height="15" rx="4" fill="#0f172a" stroke="#07080c" stroke-width="3.5" />
          <line x1="92" y1="58" x2="100" y2="58" stroke="#07080c" stroke-width="4" />
          <circle cx="80" cy="59" r="3.5" fill="#fde047" />
          <circle cx="112" cy="59" r="3.5" fill="#fde047" />
          <!-- Sonrisa exagerada divertida de Skibidi -->
          <path d="M 76 78 Q 96 96 116 78 Z" fill="#ffffff" stroke="#07080c" stroke-width="3.5" />
          <line x1="84" y1="84" x2="108" y2="84" stroke="#07080c" stroke-width="2" />
        </svg>
      </div>
    `;

    sceneContainer.prepend(backdropLayer);
  }

  const isTouchTablet =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(pointer: coarse)').matches;

  const handlePointerMove = (event: PointerEvent): void => {
    if (isReducedMotionPreferred()) {
      return;
    }
    const width = window.innerWidth || 1;
    const height = window.innerHeight || 1;
    const normX = Math.max(-1, Math.min(1, (event.clientX / width - 0.5) * 2));
    const normY = Math.max(-1, Math.min(1, (event.clientY / height - 0.5) * 2));

    document.documentElement.style.setProperty('--parallax-x', normX.toFixed(3));
    document.documentElement.style.setProperty('--parallax-y', normY.toFixed(3));
  };

  if (typeof window !== 'undefined' && !isReducedMotionPreferred() && !isTouchTablet) {
    window.addEventListener('pointermove', handlePointerMove, { passive: true });
  }

  return () => {
    if (typeof window !== 'undefined') {
      window.removeEventListener('pointermove', handlePointerMove);
    }
  };
}

function getDirectionEndpoints(direction: PortalDirection): { from: ClockPrefix; to: ClockPrefix } {
  return direction === 'co-to-es' ? { from: 'co', to: 'es' } : { from: 'es', to: 'co' };
}

function syncPortalDirectionUI(bridgeContainer: HTMLElement): void {
  const dirBtn = bridgeContainer.querySelector<HTMLButtonElement>('#bridge-direction-btn');
  const isEsToCo = currentPortalDirection === 'es-to-co';
  bridgeContainer.classList.toggle('direction-es-to-co', isEsToCo);
  if (dirBtn) {
    dirBtn.textContent = isEsToCo ? '🇪🇸 Papá → Elliot 🇨🇴' : '🇨🇴 Elliot → Papá 🇪🇸';
    dirBtn.setAttribute(
      'aria-label',
      isEsToCo
        ? 'Dirección actual: de Papá a Elliot. Toca para cambiar'
        : 'Dirección actual: de Elliot a Papá. Toca para cambiar',
    );
  }
}

function syncPortalPayloadUI(bridgeContainer: HTMLElement): void {
  const buttons = bridgeContainer.querySelectorAll<HTMLButtonElement>('.portal-payload-btn');
  for (const btn of buttons) {
    const isSelected = btn.dataset.payload === selectedPayloadKind;
    btn.classList.toggle('active', isSelected);
    btn.setAttribute('aria-pressed', isSelected ? 'true' : 'false');
  }
  const boostText = bridgeContainer.querySelector<HTMLElement>('.rocket-boost-btn-text');
  const item = PORTAL_PAYLOAD_BY_ID[selectedPayloadKind];
  if (boostText) {
    boostText.textContent = item.buttonText;
  }
}

function triggerPortalPulse(
  bridgeContainer: HTMLElement,
  options?: RocketBridgeOptions,
): void {
  const portal = bridgeContainer.querySelector<SVGElement | HTMLElement>('.bridge-rocket');
  const toast = bridgeContainer.querySelector<HTMLElement>('.rocket-trail-toast');
  const cargo = bridgeContainer.querySelector<HTMLElement>('.portal-cargo-badge');
  const item = PORTAL_PAYLOAD_BY_ID[selectedPayloadKind];
  const { from, to } = getDirectionEndpoints(currentPortalDirection);

  if (activeBoostTimer !== null) {
    clearTimeout(activeBoostTimer);
    activeBoostTimer = null;
  }
  if (activeDeliveryTimer !== null) {
    clearTimeout(activeDeliveryTimer);
    activeDeliveryTimer = null;
  }

  bridgeContainer.classList.remove('is-boosting');
  portal?.classList.remove('rocket-boost');
  void bridgeContainer.offsetWidth;

  bridgeContainer.classList.add('is-boosting');
  portal?.classList.add('rocket-boost');
  if (cargo) {
    cargo.textContent = item.emoji;
  }
  if (toast) {
    toast.textContent = item.toast;
  }

  playRocketBoostSound();
  vibrateTap();
  options?.onPortalLaunch?.({ kind: item.id, from, to });

  const deliveryDelay = isReducedMotionPreferred() ? 0 : 620;
  activeDeliveryTimer = setTimeout(() => {
    options?.onPortalDelivered?.({ kind: item.id, from, to });
    activeDeliveryTimer = null;
  }, deliveryDelay);

  activeBoostTimer = setTimeout(() => {
    bridgeContainer.classList.remove('is-boosting');
    portal?.classList.remove('rocket-boost');
    if (toast) {
      toast.textContent = 'Toca el portal para enviar una onda de cariño';
    }
    activeBoostTimer = null;
  }, 1400);
}

/**
 * Inicializa el Portal Morado de TV Man con ondas sonoras de Speakerman
 * conectando Colombia (Elliot) y España (Papá) con transmisiones direccionales y estado de coincidencia.
 */
export function initRocketBridge(
  bridgeContainer: HTMLElement | null,
  options?: RocketBridgeOptions,
): void {
  if (!bridgeContainer) return;

  selectedPayloadKind = 'hug';
  currentPortalDirection = 'co-to-es';

  const payloadButtonsHtml = PORTAL_PAYLOADS.map((item) => {
    const active = item.id === selectedPayloadKind;
    return `<button type="button" class="portal-payload-btn${active ? ' active' : ''}" data-payload="${item.id}" aria-pressed="${active ? 'true' : 'false'}" aria-label="Elegir ${item.label}" title="${item.label}">${item.emoji}</button>`;
  }).join('');

  bridgeContainer.innerHTML = `
    <div class="bridge-card alliance-portal-card">
      <div class="bridge-endpoints" aria-hidden="true">
        <span class="bridge-endpoint bridge-endpoint-co">🇨🇴 Bogotá</span>
        <span class="bridge-meta-sep">·</span>
        <span class="bridge-diff-badge" id="bridge-diff-badge">+6 h</span>
        <span class="bridge-meta-sep">·</span>
        <span class="bridge-endpoint bridge-endpoint-es">🇪🇸 Madrid</span>
      </div>

      <div class="together-status-box" aria-live="polite">
        <div class="together-status-pill is-together" id="together-status-badge">⚡ ¡Alianza Activa!</div>
        <div class="together-status-detail" id="together-status-detail">Calculando sincronía...</div>
      </div>

      <div class="bridge-stage" role="presentation">
        <span class="portal-cargo-badge" aria-hidden="true">❤️</span>
        <svg class="bridge-trajectory-svg" viewBox="0 0 240 124" aria-hidden="true">
          <defs>
            <linearGradient id="allianceSignalGrad" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stop-color="#ef4444" />
              <stop offset="50%" stop-color="#a855f7" />
              <stop offset="100%" stop-color="#c084fc" />
            </linearGradient>
            <radialGradient id="portalVortexGrad" cx="50%" cy="50%" r="52%">
              <stop offset="0%" stop-color="#f3e8ff" />
              <stop offset="32%" stop-color="#a855f7" />
              <stop offset="72%" stop-color="#581c87" />
              <stop offset="100%" stop-color="#0b0e17" stop-opacity="0" />
            </radialGradient>
          </defs>

          <!-- Línea de transmisión base -->
          <path
            class="bridge-arc-glow"
            d="M 32 70 Q 120 26 208 70"
            fill="none"
            stroke="url(#allianceSignalGrad)"
            stroke-width="8"
            stroke-linecap="round"
            opacity="0.22"
          />

          <!-- Onda de energía discontinua -->
          <path
            class="bridge-arc-path"
            d="M 32 70 Q 120 26 208 70"
            fill="none"
            stroke="url(#allianceSignalGrad)"
            stroke-width="3.5"
            stroke-dasharray="8 6"
            stroke-linecap="round"
          />

          <!-- Ondas sonoras emitidas desde Speakerman (Izquierda) -->
          <g class="portal-sonic-rings" fill="none" stroke="#ef4444" stroke-linecap="round">
            <path class="sonic-wave-1" d="M 52 54 Q 62 70 52 86" stroke-width="3.5" opacity="0.9" />
            <path class="sonic-wave-2" d="M 64 46 Q 78 70 64 94" stroke-width="2.5" opacity="0.6" />
          </g>

          <!-- Ondas de señal recibidas por TV Man (Derecha) -->
          <g class="portal-tv-rings" fill="none" stroke="#c084fc" stroke-linecap="round">
            <path class="sonic-wave-1" d="M 188 54 Q 178 70 188 86" stroke-width="3.5" opacity="0.9" />
            <path class="sonic-wave-2" d="M 176 46 Q 162 70 176 94" stroke-width="2.5" opacity="0.6" />
          </g>

          <!-- Nodo Speakerman Bogotá (Izquierda) -->
          <g class="bridge-node bridge-node-co" transform="translate(28, 70)">
            <rect x="-16" y="-18" width="32" height="36" rx="7" fill="#181c2b" stroke="#07080c" stroke-width="3.5" />
            <circle cx="0" cy="4" r="9" fill="#0b0e17" stroke="#ef4444" stroke-width="2.5" />
            <circle cx="0" cy="4" r="3" fill="#ef4444" />
            <rect x="-9" y="-12" width="18" height="4" rx="2" fill="#38bdf8" />
          </g>

          <!-- Nodo TV Man Madrid (Derecha) -->
          <g class="bridge-node bridge-node-es" transform="translate(212, 70)">
            <line x1="-6" y1="-16" x2="-12" y2="-24" stroke="#c084fc" stroke-width="2.5" stroke-linecap="round" />
            <line x1="6" y1="-16" x2="12" y2="-24" stroke="#c084fc" stroke-width="2.5" stroke-linecap="round" />
            <rect x="-18" y="-16" width="36" height="32" rx="7" fill="#181c2b" stroke="#07080c" stroke-width="3.5" />
            <rect x="-13" y="-11" width="26" height="22" rx="4" fill="#2e1065" stroke="#a855f7" stroke-width="2" />
            <path d="M -7 2 Q 0 8 7 2" fill="none" stroke="#f3e8ff" stroke-width="2.5" stroke-linecap="round" />
          </g>

          <!-- Portal Morado de Teletransporte TV Man (Centro) -->
          <g class="bridge-rocket portal-vortex" transform="translate(120, 56)">
            <g class="bridge-rocket-inner portal-vortex-inner">
              <!-- Halo Violeta -->
              <circle r="34" fill="url(#portalVortexGrad)" opacity="0.88" />
              <!-- Anillos cómic de vórtice -->
              <circle class="portal-ring-outer" r="28" fill="none" stroke="#c084fc" stroke-width="3.5" stroke-dasharray="14 8" />
              <circle class="portal-ring-inner" r="19" fill="none" stroke="#ef4444" stroke-width="3" stroke-dasharray="9 6" />
              <!-- Núcleo energético -->
              <circle r="11" fill="#1b122e" stroke="#07080c" stroke-width="3" />
              <path d="M -5 0 L 0 -6 L 5 0 L 0 6 Z" fill="#f3e8ff" />
              <!-- Chispas cómic -->
              <circle class="bridge-waypoint-star" cx="-24" cy="-22" r="2.8" fill="#fde047" />
              <circle class="bridge-waypoint-star" cx="26" cy="-16" r="2.5" fill="#c084fc" />
              <circle class="bridge-waypoint-star" cx="22" cy="24" r="2.8" fill="#ef4444" />
            </g>
          </g>
        </svg>
      </div>

      <div class="bridge-diff-label" id="bridge-diff-label">6 horas de diferencia</div>

      <button type="button" class="bridge-direction-btn" id="bridge-direction-btn">
        🇨🇴 Elliot → Papá 🇪🇸
      </button>

      <div class="portal-payload-picker" role="group" aria-label="Elegir transmisión del portal">
        ${payloadButtonsHtml}
      </div>

      <button
        type="button"
        class="rocket-boost-btn"
        id="rocket-boost-btn"
        aria-label="Enviar abrazo por el portal de La Alianza"
      >
        <span class="rocket-boost-btn-text">Enviar abrazo por portal</span>
      </button>

      <div class="rocket-trail-toast" id="rocket-trail-toast" aria-live="polite">
        Toca el portal para enviar una onda de cariño
      </div>
    </div>
  `;

  syncPortalDirectionUI(bridgeContainer);
  syncPortalPayloadUI(bridgeContainer);

  const dirBtn = bridgeContainer.querySelector<HTMLButtonElement>('#bridge-direction-btn');
  const payloadButtons = bridgeContainer.querySelectorAll<HTMLButtonElement>('.portal-payload-btn');
  const boostButton = bridgeContainer.querySelector<HTMLButtonElement>('#rocket-boost-btn');
  const stage = bridgeContainer.querySelector<HTMLElement>('.bridge-stage');

  dirBtn?.addEventListener('click', () => {
    currentPortalDirection = currentPortalDirection === 'co-to-es' ? 'es-to-co' : 'co-to-es';
    syncPortalDirectionUI(bridgeContainer);
  });

  for (const btn of payloadButtons) {
    btn.addEventListener('click', () => {
      const id = btn.dataset.payload as PortalPayloadKind | undefined;
      if (id && PORTAL_PAYLOAD_BY_ID[id]) {
        selectedPayloadKind = id;
        syncPortalPayloadUI(bridgeContainer);
      }
    });
  }

  boostButton?.addEventListener('click', () => {
    triggerPortalPulse(bridgeContainer, options);
  });

  stage?.addEventListener('click', () => {
    triggerPortalPulse(bridgeContainer, options);
  });
}

/**
 * Actualiza el indicador de sincronía despierto/dormido dentro del portal de La Alianza.
 */
export function updateTogetherBadgeUI(status: TogetherStatus): void {
  const badge = document.getElementById('together-status-badge');
  const detail = document.getElementById('together-status-detail');
  if (badge) {
    if (badge.textContent !== status.badgeText) {
      badge.textContent = status.badgeText;
    }
    badge.classList.toggle('is-together', status.bothAwake);
    badge.classList.toggle('is-apart', !status.bothAwake);
  }
  if (detail && detail.textContent !== status.detailText) {
    detail.textContent = status.detailText;
  }
}

/**
 * Actualiza dinámicamente la insignia y el texto de diferencia horaria entre Colombia y España.
 */
export function updateRocketBridgeTimeDiff(coZoned: ZonedTime, esZoned: ZonedTime): void {
  const badge = document.getElementById('bridge-diff-badge');
  const label = document.getElementById('bridge-diff-label');

  const shortDiff = formatHoursDifference(coZoned, esZoned);
  const fullLabel = formatHoursDifferenceLabel(coZoned, esZoned);

  if (badge && badge.textContent !== shortDiff) {
    badge.textContent = shortDiff;
  }
  if (label && label.textContent !== fullLabel) {
    label.textContent = fullLabel;
  }
}
