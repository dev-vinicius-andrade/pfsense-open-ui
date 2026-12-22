/**
 * Resize handle direction for canvas panels.
 */
export type ResizeHandleAxis = 'se' | 'e' | 's' | 'n' | 'w' | 'ne' | 'nw' | 'sw';

/**
 * Pixel-based panel layout for canvas positioning.
 * Replaces the old grid-unit {x, y, w, h} with continuous pixel coordinates.
 */
export interface PanelLayout {
  id: string;
  x: number; // pixels from left edge of canvas
  xPct?: number; // default placement as % of canvas width (resolved to px by LayoutBuilder, dropped on save)
  y: number; // pixels from top edge of canvas
  width: number | string; // pixels or percentage string (e.g. '100%') for responsive
  height: number; // pixels
  minWidth?: number; // minimum width in pixels
  minHeight?: number; // minimum height in pixels
  maxWidth?: number; // maximum width in pixels
  maxHeight?: number; // maximum height in pixels
  visible: boolean; // false = hidden from view
  zIndex?: number; // layering order for overlapping panels
  runtimeLocked?: boolean; // user-toggled lock (separate from definition.locked)
  snapToGrid?: boolean; // per-panel snap toggle (default true)
  resizeHandles?: ResizeHandleAxis[]; // allowed resize directions
  // Style overrides — user-configurable visual appearance
  bgColor?: string; // custom background color override
  borderColor?: string; // custom border color override
  borderRadius?: number; // custom border radius in px
  headerBgColor?: string; // custom header background color
  textColor?: string; // custom text color override
  tabOrientation?: 'top' | 'bottom' | 'left' | 'right'; // per-panel tab orientation override
  padding?: number; // content padding in px (0-64)
  fontSize?: number; // base font size in px (10-32)
  letterSpacing?: number; // letter spacing in em (-0.1 to 1.0)
  shadowDepth?: number; // MUI elevation / shadow depth (0-24)
  opacity?: number; // panel opacity (0.1-1.0)
  componentConfig?: Record<string, unknown>; // per-instance component configuration overrides
}

/**
 * Page-level canvas layout configuration.
 */
export interface PageLayout {
  pageId: string;
  version: number; // schema version (2 for canvas)
  canvasWidth: number; // virtual canvas width in px
  canvasHeight: number; // virtual canvas height in px (auto-grow or fixed)
  snapGridSize: number; // global snap grid size in px (default 16)
  panels: PanelLayout[];
  updatedAt: number; // epoch ms for debugging
  /** Version of the built-in default layout this was derived from (see layoutDefaultsVersion.ts). */
  defaultsVersion?: number;
}

/**
 * Supported field types for component configuration.
 */
export type ComponentConfigFieldType = 'boolean' | 'select' | 'number' | 'text';

/**
 * Schema descriptor for a single component configuration field.
 * Panels declare an array of these so the editor can render controls dynamically.
 */
export interface ComponentConfigField {
  key: string;
  label: string;
  type: ComponentConfigFieldType;
  defaultValue: unknown;
  options?: { label: string; value: unknown }[]; // for 'select' type
  min?: number;
  max?: number;
  step?: number; // for 'number' type
  section?: string; // grouping label (e.g., 'Display', 'Data')
}

/**
 * Panel definition registered by each page.
 */
export interface PanelDefinition {
  id: string;
  title: string;
  description: string;
  component: React.LazyExoticComponent<React.ComponentType<{ panelId: string }>>;
  defaultLayout: {
    x: number;
    y: number;
    width: number | string;
    height: number;
    visible?: boolean; // initial visibility (default true if omitted)
  };
  category: string;
  minWidth?: number;
  minHeight?: number;
  maxWidth?: number;
  maxHeight?: number;
  locked?: boolean; // cannot be hidden or moved
  defaultStyle?: {
    bgColor?: string;
    borderColor?: string;
    borderRadius?: number;
    headerBgColor?: string;
    textColor?: string;
    padding?: number;
    fontSize?: number;
    letterSpacing?: number;
    shadowDepth?: number;
    opacity?: number;
  };
  componentConfigSchema?: ComponentConfigField[]; // dynamic per-component config fields
}