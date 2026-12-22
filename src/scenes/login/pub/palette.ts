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
