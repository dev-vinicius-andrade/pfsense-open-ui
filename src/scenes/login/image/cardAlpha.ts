import type { Palette } from '@mui/material/styles';
import { TARGET_CONTRAST, css, over, parse, textContrast } from '../../backdrop/scenePalette';

/**
 * The least card opacity, from `least` up, at which the theme's text reads at 4.5:1 with pure black or pure
 * white behind the card. A theme whose text is weaker than that on its own card gets a solid one.
 */
export function guardedCardAlpha(palette: Pick<Palette, 'background' | 'text'>, least: number): number {
  const paper = parse(palette.background.paper);
  const texts = [palette.text.primary, palette.text.secondary];
  for (let a = least; a < 1; a += 0.02) {
    const card = [0, 255].map((v) => css(over([paper[0], paper[1], paper[2], a], [v, v, v, 1])));
    if (card.every((surface) => texts.every((text) => textContrast(text, surface) >= TARGET_CONTRAST))) return a;
  }
  return 1;
}
