import type { PanelShape } from '@/config/schema';

export const PANEL_SHAPE_OPTIONS: { value: PanelShape; label: string; hint: string }[] = [
  { value: 'rounded', label: 'Rounded', hint: 'Plain rectangle with the corner radius' },
  { value: 'chamfer', label: 'Chamfer', hint: 'Two opposite corners cut at an angle' },
  { value: 'hex', label: 'Hex', hint: 'All four corners cut, like a hex nut' },
  { value: 'tab', label: 'Tab', hint: 'One cut corner, top right' },
  { value: 'slant', label: 'Slant', hint: 'Leaning sides, like a parallelogram' },
  { value: 'elbow', label: 'Elbow', hint: 'One big round corner, top left' },
  { value: 'leaf', label: 'Leaf', hint: 'Big round corners on one diagonal, small on the other' },
];

export interface PanelShapeStyle {
  /** Applied to the panel card; undefined keeps the normal rounded rectangle. */
  clipPath?: string;
  borderRadius?: string;
  /** True when the outline is cut away by `clipPath`, so the wrapper adds a glow edge in its place. */
  clipped: boolean;
  /** Extra left padding (px) for the panel header, so its title clears a leaning or rounded corner. */
  headerInset: number;
}

/** The CSS for a panel shape. Cut sizes are fixed px so a short panel and a tall one get the same corner. */
/**
 * Corner sizes stay under the 36px header height, so no curve or cut reaches the body below the header
 * and only the header title needs the extra inset.
 */
export function panelShapeStyle(shape: PanelShape | undefined): PanelShapeStyle {
  switch (shape) {
    case 'chamfer':
      return {
        clipped: true,
        clipPath: 'polygon(0 0, calc(100% - 24px) 0, 100% 24px, 100% 100%, 24px 100%, 0 calc(100% - 24px))',
        borderRadius: '0',
        headerInset: 0,
      };
    case 'hex':
      return {
        clipped: true,
        clipPath:
          'polygon(18px 0, calc(100% - 18px) 0, 100% 18px, 100% calc(100% - 18px), calc(100% - 18px) 100%, 18px 100%, 0 calc(100% - 18px), 0 18px)',
        borderRadius: '0',
        headerInset: 6,
      };
    case 'tab':
      return { clipped: true, clipPath: 'polygon(0 0, calc(100% - 30px) 0, 100% 30px, 100% 100%, 0 100%)', borderRadius: '0', headerInset: 0 };
    case 'slant':
      return { clipped: true, clipPath: 'polygon(22px 0, 100% 0, calc(100% - 22px) 100%, 0 100%)', borderRadius: '0', headerInset: 14 };
    case 'elbow':
      return { clipped: false, borderRadius: '30px 6px 6px 6px', headerInset: 6 };
    case 'leaf':
      return { clipped: false, borderRadius: '28px 4px 28px 4px', headerInset: 6 };
    default:
      return { clipped: false, headerInset: 0 };
  }
}
