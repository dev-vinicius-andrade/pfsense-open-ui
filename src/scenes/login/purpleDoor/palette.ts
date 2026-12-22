import type { ScenePalette } from '../sceneTheme';

export const DOOR_PURPLE = '#7a5aa6';
/** The raised panel. White text on it stays above 4.5:1. */
export const DOOR_PANEL = '#8262ad';
export const DOOR_FRAME = '#4a3569';
export const GOLD_LIGHT = '#f1d44a';
export const GOLD_DARK = '#b98f17';

/** Fields on the dark glass inside the golden frame: white text, gold focus. */
export const PURPLE_DOOR_PALETTE: ScenePalette = {
  primary: GOLD_LIGHT,
  primaryContrast: '#2a1d02',
  text: '#ffffff',
  textSecondary: '#e4dbf2',
  surface: '#1c1229',
  radius: 10,
};
