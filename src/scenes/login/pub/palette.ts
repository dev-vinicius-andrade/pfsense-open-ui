import { alpha } from '@mui/material/styles';
import { blend, darkenHex, lightenHex, normaliseHex, readableOn } from '../sceneAccent';
import type { ScenePalette } from '../sceneTheme';

export const NEON_BLUE = '#5fdcff';
/** The bright core of the tube; the blue glow comes from text-shadow. */
export const NEON_CORE = '#d2f7ff';
export const BRASS = '#c9a24a';
export const LEATHER = '#5b1716';

/** Fields on the red leather booth: white text, neon blue focus. */
export const PUB_PALETTE: ScenePalette = {
  primary: NEON_BLUE,
  primaryContrast: '#00141c',
  text: '#ffffff',
  textSecondary: '#f6dccb',
  surface: '#2a0b0a',
  radius: 10,
};

/** The lightest spot of the booth card (top, under the lamp sheen): neon text and outlines are checked against it. */
export const PUB_LEATHER_LIGHTEST = '#803630';
/** The lightest spot behind the sign's dark glass, where the lamp glow reaches it. */
export const PUB_SIGN_LIGHTEST = '#3a2c20';

/** Colours the corner pub takes from its neon colour. */
export interface NeonColours {
  /** Focused fields, button outline, the tube's inner glow. */
  neon: string;
  /** The tube itself: sign text and border, button text. A very light tint of the neon. */
  core: string;
  signTextShadow: string;
  signShadow: string;
  buttonTextShadow: string;
  buttonShadow: string;
  buttonHoverBg: string;
  buttonHoverShadow: string;
  buttonDisabledText: string;
  buttonDisabledBorder: string;
}

const DEFAULT_COLOURS: NeonColours = {
  neon: NEON_BLUE,
  core: NEON_CORE,
  signTextShadow: ['0 0 2px #ffffff', `0 0 6px ${NEON_BLUE}`, '0 0 14px #2fc8ff', '0 0 28px #0aa6ff', '0 0 52px #0080ff'].join(', '),
  signShadow: `0 0 4px ${NEON_BLUE}, 0 0 14px rgba(47, 200, 255, 0.65), 0 0 34px rgba(10, 140, 255, 0.35), inset 0 0 10px rgba(47, 200, 255, 0.45)`,
  buttonTextShadow: `0 0 6px ${NEON_BLUE}`,
  buttonShadow: '0 0 8px rgba(47, 200, 255, 0.65), inset 0 0 8px rgba(47, 200, 255, 0.4)',
  buttonHoverBg: 'rgba(47, 200, 255, 0.16)',
  buttonHoverShadow: '0 0 14px rgba(47, 200, 255, 0.85), inset 0 0 10px rgba(47, 200, 255, 0.5)',
  buttonDisabledText: 'rgba(232, 251, 255, 0.6)',
  buttonDisabledBorder: 'rgba(95, 220, 255, 0.4)',
};

/**
 * The neon colours for `accent` (`login.accent`); undefined or invalid keeps the blue. The neon is
 * lightened until it reads at 4.5:1 on the lightest leather; the core is a pale tint of it that keeps
 * 4.5:1 on the sign glass, the leather and the hovered button. Glows are deeper shades of the neon.
 */
export function neonColours(accent: string | undefined): NeonColours {
  const hex = normaliseHex(accent);
  if (!hex) return DEFAULT_COLOURS;
  const neon = readableOn(hex, PUB_LEATHER_LIGHTEST, 4.5);
  const glow = darkenHex(neon, 0.12);
  const deep = darkenHex(neon, 0.3);
  const deeper = darkenHex(neon, 0.45);
  const hoverBg = alpha(glow, 0.16);
  let core = lightenHex(neon, 0.72);
  for (const surface of [PUB_SIGN_LIGHTEST, PUB_LEATHER_LIGHTEST, blend(glow, PUB_LEATHER_LIGHTEST, 0.16)]) {
    // Each step only lightens, so a surface already passed stays passed.
    core = readableOn(core, surface, 4.5);
  }
  return {
    neon,
    core,
    signTextShadow: ['0 0 2px #ffffff', `0 0 6px ${neon}`, `0 0 14px ${glow}`, `0 0 28px ${deep}`, `0 0 52px ${deeper}`].join(', '),
    signShadow: `0 0 4px ${neon}, 0 0 14px ${alpha(glow, 0.65)}, 0 0 34px ${alpha(deep, 0.35)}, inset 0 0 10px ${alpha(glow, 0.45)}`,
    buttonTextShadow: `0 0 6px ${neon}`,
    buttonShadow: `0 0 8px ${alpha(glow, 0.65)}, inset 0 0 8px ${alpha(glow, 0.4)}`,
    buttonHoverBg: hoverBg,
    buttonHoverShadow: `0 0 14px ${alpha(glow, 0.85)}, inset 0 0 10px ${alpha(glow, 0.5)}`,
    buttonDisabledText: alpha(core, 0.6),
    buttonDisabledBorder: alpha(neon, 0.4),
  };
}
