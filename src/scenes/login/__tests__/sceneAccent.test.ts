import { describe, it, expect } from 'vitest';
import { getContrastRatio } from '@mui/material/styles';
import { blend, bestTextOn, darkEnoughForWhiteText, normaliseHex, readableOn, toHex } from '../sceneAccent';
import {
  STARFIELD_BACKDROP_LIGHTEST,
  STARFIELD_FIELD_BG,
  STARFIELD_PALETTE,
  STAR_YELLOW,
  starfieldColours,
} from '../starfield/palette';
import { DOOR_FRAME, DOOR_PANEL, DOOR_PURPLE, doorColours } from '../purpleDoor/palette';
import { NEON_BLUE, NEON_CORE, PUB_LEATHER_LIGHTEST, PUB_SIGN_LIGHTEST, neonColours } from '../pub/palette';

/** Extremes a user may pick, plus a few ordinary colours. */
const ACCENTS = ['#ffffff', '#000000', '#ffff00', '#0000ff', '#ff0000', '#00ff00', '#808080', '#7a5aa6'];
const HEX6 = /^#[0-9a-f]{6}$/;

describe('normaliseHex', () => {
  it('accepts #rgb and #rrggbb, with or without #, in any case', () => {
    expect(normaliseHex('#FFE81F')).toBe('#ffe81f');
    expect(normaliseHex('ffe81f')).toBe('#ffe81f');
    expect(normaliseHex(' #abc ')).toBe('#aabbcc');
  });

  it('gives undefined for anything else', () => {
    for (const bad of [undefined, null, '', '#', '#ab', '#abcd', '#ggg000', 'red', 'rgb(0, 0, 0)', '#1234567']) {
      expect(normaliseHex(bad)).toBeUndefined();
    }
  });
});

describe('colour helpers', () => {
  it('converts MUI colour strings to #rrggbb', () => {
    expect(toHex('rgb(255, 0, 128)')).toBe('#ff0080');
    expect(toHex('hsl(0, 100%, 50%)')).toBe('#ff0000');
  });

  it('blends a colour over a background', () => {
    expect(blend('#ffffff', '#000000', 0.5)).toBe('#808080');
    expect(blend('#ff0000', '#0000ff', 1)).toBe('#ff0000');
  });

  it('picks black or white text', () => {
    expect(bestTextOn('#ffe81f')).toBe('#000000');
    expect(bestTextOn('#1c1229')).toBe('#ffffff');
  });
});

describe('readableOn', () => {
  it('keeps a colour that already reads', () => {
    expect(readableOn('#ffe81f', '#000000')).toBe('#ffe81f');
  });

  it('lightens on dark backgrounds and darkens on light ones, just enough', () => {
    for (const accent of ACCENTS) {
      for (const background of ['#000000', '#05060c', '#ffffff', '#fff8e1']) {
        for (const ratio of [3, 4.5, 7]) {
          const result = readableOn(accent, background, ratio);
          expect(result).toMatch(HEX6);
          expect(getContrastRatio(result, background)).toBeGreaterThanOrEqual(ratio);
        }
      }
    }
    const lighter = readableOn('#0000ff', '#000000');
    expect(getContrastRatio(lighter, '#000000')).toBeLessThan(5);
    const darker = readableOn('#ffff00', '#ffffff');
    expect(getContrastRatio(darker, '#ffffff')).toBeLessThan(5);
  });

  it('falls back to the better of black and white when no shade gets there', () => {
    const result = readableOn('#ff0000', '#777777', 7);
    expect(result).toBe(bestTextOn('#777777'));
  });
});

describe('darkEnoughForWhiteText', () => {
  it('darkens until white text reaches the ratio', () => {
    for (const accent of ACCENTS) {
      const result = darkEnoughForWhiteText(accent, 4.5);
      expect(result).toMatch(HEX6);
      expect(getContrastRatio('#ffffff', result)).toBeGreaterThanOrEqual(4.5);
    }
    expect(darkEnoughForWhiteText('#2f4f8c')).toBe('#2f4f8c');
  });
});

describe('scene colours', () => {
  it('keep the built-in look when no accent (or an invalid one) is set', () => {
    for (const accent of [undefined, '', 'not-a-colour']) {
      expect(starfieldColours(accent).primary).toBe(STAR_YELLOW);
      expect(doorColours(accent)).toMatchObject({ door: DOOR_PURPLE, panel: DOOR_PANEL, frame: DOOR_FRAME });
      expect(neonColours(accent)).toMatchObject({ neon: NEON_BLUE, core: NEON_CORE });
    }
  });

  it('deep space: crawl, title and button read on the scene whatever the accent', () => {
    for (const accent of ACCENTS) {
      const c = starfieldColours(accent);
      expect(getContrastRatio(c.primary, STARFIELD_BACKDROP_LIGHTEST)).toBeGreaterThanOrEqual(4.5);
      expect(getContrastRatio(c.primary, STARFIELD_PALETTE.surface)).toBeGreaterThanOrEqual(4.5);
      expect(getContrastRatio(c.onPrimary, c.primary)).toBeGreaterThanOrEqual(4.5);
      expect(getContrastRatio(c.onPrimary, c.buttonHover)).toBeGreaterThanOrEqual(4.5);
      expect(getContrastRatio(c.fieldBorder, STARFIELD_FIELD_BG)).toBeGreaterThanOrEqual(3);
    }
  });

  it('purple door: the door is the accent, dark enough for the white doorbell label', () => {
    expect(doorColours('#2f4f8c').door).toBe('#2f4f8c');
    for (const accent of ACCENTS) {
      const c = doorColours(accent);
      expect(getContrastRatio('#ffffff', c.door)).toBeGreaterThanOrEqual(4.5);
      expect(getContrastRatio('#ffffff', c.panel)).toBeGreaterThanOrEqual(4.5);
      // Darker than the door (equal only for black).
      expect(getContrastRatio('#ffffff', c.frame)).toBeGreaterThanOrEqual(getContrastRatio('#ffffff', c.door));
    }
  });

  it('corner pub: neon and its core read on the booth and the sign whatever the accent', () => {
    for (const accent of ACCENTS) {
      const c = neonColours(accent);
      expect(getContrastRatio(c.neon, PUB_LEATHER_LIGHTEST)).toBeGreaterThanOrEqual(4.5);
      expect(getContrastRatio(c.core, PUB_LEATHER_LIGHTEST)).toBeGreaterThanOrEqual(4.5);
      expect(getContrastRatio(c.core, PUB_SIGN_LIGHTEST)).toBeGreaterThanOrEqual(4.5);
      expect(c.signShadow).not.toContain('47, 200, 255');
      expect(c.buttonShadow).not.toContain('47, 200, 255');
    }
  });
});
