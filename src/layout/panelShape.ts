import type { PanelShape } from '@/config/schema';

export const PANEL_SHAPE_OPTIONS: { value: PanelShape; label: string; hint: string }[] = [
  { value: 'rounded', label: 'Rounded', hint: 'Plain rectangle with the corner radius' },
  { value: 'chamfer', label: 'Chamfer', hint: 'Two opposite corners cut at an angle' },
  { value: 'hex', label: 'Hex', hint: 'All four corners cut, like a hex nut' },
  { value: 'tab', label: 'Tab', hint: 'One cut corner, top right' },
  { value: 'slant', label: 'Slant', hint: 'Leaning sides, like a parallelogram' },
  { value: 'elbow', label: 'Elbow', hint: 'One big round corner, top left' },
  { value: 'leaf', label: 'Leaf', hint: 'Big round corners on one diagonal, small on the other' },
  { value: 'arrow', label: 'Arrow', hint: 'The right edge comes to a point' },
  { value: 'ticket', label: 'Ticket', hint: 'Round bites out of the left and right edges' },
  { value: 'scoop', label: 'Scoop', hint: 'Inverted round corners, like a bracket' },
  { value: 'canopy', label: 'Canopy', hint: 'A raised, angled bump along the top edge' },
  { value: 'steps', label: 'Steps', hint: 'Stepped, pixel-style corners' },
];

export interface PanelShapeStyle {
  /** Applied to the panel card; undefined keeps the normal rounded rectangle. */
  clipPath?: string;
  /** Alpha mask for shapes a polygon cannot draw (round bites). Layers are intersected. */
  maskImage?: string;
  borderRadius?: string;
  /** True when the outline is cut away, so the wrapper adds a glow edge in its place. */
  clipped: boolean;
  /** Extra left padding (px) for the panel header, so its title clears a leaning or rounded corner. */
  headerInset: number;
  /** Padding (px) that pushes all content clear of a part of the edge that is cut away. */
  topInset: number;
  rightInset: number;
}

const NONE = { headerInset: 0, topInset: 0, rightInset: 0 };

/**
 * The CSS for a panel shape. Sizes are fixed px so a short panel and a tall one get the same corner;
 * `unit` scales them down for the small swatches in settings. Corner sizes stay under the 36px header
 * height, so no curve or cut reaches the body below the header: only the title needs an inset, and
 * shapes that cut into an edge pad the content instead.
 */
export function panelShapeStyle(shape: PanelShape | undefined, unit = 1): PanelShapeStyle {
  const px = (n: number) => `${Math.round(n * unit * 10) / 10}px`;
  const bite = (at: string, r: number) => `radial-gradient(circle ${px(r)} at ${at}, #0000 ${px(r - 1)}, #000 ${px(r)})`;
  switch (shape) {
    case 'chamfer':
      return {
        ...NONE,
        clipped: true,
        borderRadius: '0',
        clipPath: `polygon(0 0, calc(100% - ${px(24)}) 0, 100% ${px(24)}, 100% 100%, ${px(24)} 100%, 0 calc(100% - ${px(24)}))`,
      };
    case 'hex': {
      const c = px(18);
      return {
        ...NONE,
        headerInset: 6,
        clipped: true,
        borderRadius: '0',
        clipPath: `polygon(${c} 0, calc(100% - ${c}) 0, 100% ${c}, 100% calc(100% - ${c}), calc(100% - ${c}) 100%, ${c} 100%, 0 calc(100% - ${c}), 0 ${c})`,
      };
    }
    case 'tab':
      return {
        ...NONE,
        clipped: true,
        borderRadius: '0',
        clipPath: `polygon(0 0, calc(100% - ${px(30)}) 0, 100% ${px(30)}, 100% 100%, 0 100%)`,
      };
    case 'slant':
      return {
        ...NONE,
        headerInset: 14,
        clipped: true,
        borderRadius: '0',
        clipPath: `polygon(${px(22)} 0, 100% 0, calc(100% - ${px(22)}) 100%, 0 100%)`,
      };
    case 'elbow':
      return { ...NONE, headerInset: 6, clipped: false, borderRadius: '30px 6px 6px 6px' };
    case 'leaf':
      return { ...NONE, headerInset: 6, clipped: false, borderRadius: '28px 4px 28px 4px' };
    case 'arrow':
      return {
        ...NONE,
        rightInset: 18,
        clipped: true,
        borderRadius: '0',
        clipPath: `polygon(0 0, calc(100% - ${px(22)}) 0, 100% 50%, calc(100% - ${px(22)}) 100%, 0 100%)`,
      };
    case 'ticket':
      return {
        ...NONE,
        clipped: true,
        borderRadius: '6px',
        maskImage: [bite('0 50%', 14), bite('100% 50%', 14)].join(', '),
      };
    case 'scoop':
      return {
        ...NONE,
        headerInset: 8,
        clipped: true,
        borderRadius: '0',
        maskImage: [bite('0 0', 20), bite('100% 0', 20), bite('0 100%', 20), bite('100% 100%', 20)].join(', '),
      };
    case 'canopy': {
      const h = px(16);
      return {
        ...NONE,
        topInset: 16,
        clipped: true,
        borderRadius: '0',
        clipPath: `polygon(0 ${h}, calc(50% - ${px(64)}) ${h}, calc(50% - ${px(40)}) 0, calc(50% + ${px(40)}) 0, calc(50% + ${px(64)}) ${h}, 100% ${h}, 100% 100%, 0 100%)`,
      };
    }
    case 'steps': {
      const s = px(12);
      return {
        ...NONE,
        headerInset: 6,
        clipped: true,
        borderRadius: '0',
        clipPath: `polygon(0 ${s}, ${s} ${s}, ${s} 0, calc(100% - ${s}) 0, calc(100% - ${s}) ${s}, 100% ${s}, 100% calc(100% - ${s}), calc(100% - ${s}) calc(100% - ${s}), calc(100% - ${s}) 100%, ${s} 100%, ${s} calc(100% - ${s}), 0 calc(100% - ${s}))`,
      };
    }
    default:
      return { ...NONE, clipped: false };
  }
}
