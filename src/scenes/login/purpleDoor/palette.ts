import { darkEnoughForWhiteText, darkenHex, lightenHex, normaliseHex } from '../sceneAccent';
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

/** The door's paint: the gold frame, brass and glass stay as they are. */
export interface DoorColours {
  door: string;
  /** The raised panel, a touch lighter than the door. */
  panel: string;
  /** The frame strip on the hinge side, much darker. */
  frame: string;
  /** The frame strip's shaded left and right edges. */
  frameEdgeLeft: string;
  frameEdgeRight: string;
}

const DEFAULT_COLOURS: DoorColours = {
  door: DOOR_PURPLE,
  panel: DOOR_PANEL,
  frame: DOOR_FRAME,
  frameEdgeLeft: '#36264f',
  frameEdgeRight: '#3b2a56',
};

/**
 * The door colours for `accent` (`login.accent`); undefined or invalid keeps the purple. The door
 * and the panel are darkened as far as needed for the white doorbell label (and its white focus
 * ring) to keep 4.5:1 on them; the frame is darker still.
 */
export function doorColours(accent: string | undefined): DoorColours {
  const hex = normaliseHex(accent);
  if (!hex) return DEFAULT_COLOURS;
  const door = darkEnoughForWhiteText(hex, 4.5);
  return {
    door,
    panel: darkEnoughForWhiteText(lightenHex(door, 0.06), 4.5),
    frame: darkenHex(door, 0.39),
    frameEdgeLeft: darkenHex(door, 0.56),
    frameEdgeRight: darkenHex(door, 0.52),
  };
}
