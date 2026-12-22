import { alpha } from '@mui/material/styles';
import { blend, lightenHex, normaliseHex, readableOn } from '../sceneAccent';
import type { ScenePalette } from '../sceneTheme';

export const STAR_YELLOW = '#ffe81f';

/** Fields and spinner on the deep space card: white text, yellow focus. */
export const STARFIELD_PALETTE: ScenePalette = {
  primary: STAR_YELLOW,
  primaryContrast: '#000000',
  text: '#ffffff',
  textSecondary: '#d6d6e0',
  surface: '#05060c',
  radius: 0,
};

/** The lightest spot of the backdrop, where the nebulae overlap: the crawl is checked against it. */
export const STARFIELD_BACKDROP_LIGHTEST = '#28163a';
/** What the fields sit on: the faint white wash over the card. */
export const STARFIELD_FIELD_BG = blend('#ffffff', STARFIELD_PALETTE.surface, 0.04);

/** Colours the deep space scene takes from its main colour. */
export interface StarfieldColours {
  /** Crawl text, title, card outline, button, focused fields. */
  primary: string;
  /** Text on the button. */
  onPrimary: string;
  buttonHover: string;
  buttonDisabled: string;
  fieldBorder: string;
}

const DEFAULT_COLOURS: StarfieldColours = {
  primary: STAR_YELLOW,
  onPrimary: '#000',
  buttonHover: '#fff27a',
  buttonDisabled: 'rgba(255, 232, 31, 0.24)',
  fieldBorder: 'rgba(255, 232, 31, 0.6)',
};

/**
 * The scene's colours for `accent` (`login.accent`); undefined or invalid keeps the yellow. The
 * accent is lightened until it reads at 4.5:1 on the lightest part of space, which also keeps the
 * black button text above 4.5:1; the dimmer field outline keeps 3:1.
 */
export function starfieldColours(accent: string | undefined): StarfieldColours {
  const hex = normaliseHex(accent);
  if (!hex) return DEFAULT_COLOURS;
  const primary = readableOn(hex, STARFIELD_BACKDROP_LIGHTEST, 4.5);
  return {
    primary,
    onPrimary: '#000',
    buttonHover: lightenHex(primary, 0.4),
    buttonDisabled: alpha(primary, 0.24),
    fieldBorder: readableOn(blend(primary, STARFIELD_FIELD_BG, 0.6), STARFIELD_FIELD_BG, 3),
  };
}
