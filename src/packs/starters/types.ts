/**
 * Contract for starter setups (persona packs). Owned by the orchestrator:
 * workers implement against it and must not change it without review.
 *
 * A starter is a layout pack (src/layout/contracts.ts LayoutPack) plus
 * optional preferences and saved views, and display metadata for the gallery.
 */
import type { LayoutPack } from '@/layout/contracts';
import type { BrandConfig, CustomPanelShape, CustomScene, CustomWidget, LoginConfig, PanelDefaults, PanelShape, SceneRef, SharedFont } from '@/config/schema';
import type { PageLayout } from '@/layout/types';

/** Subset of AppConfig a starter may set. Mirrors src/config/schema.ts layoutSchema / menuSchema. */
export interface PackPreferences {
  layout?: {
    preset?: 'enterprise' | 'relaxed' | 'custom';
    density?: 'compact' | 'comfortable';
    fontScale?: number;
    tabOrientation?: 'top' | 'bottom' | 'left' | 'right';
    /** Where the main navigation sits (desktop). Default 'left'. */
    navPosition?: 'left' | 'right' | 'top' | 'bottom';
    /** A system stack or a bundled font; an uploaded font cannot travel in a pack. */
    fontFamily?: SharedFont;
    /** Outline of every panel card. */
    /** A scene drawn behind the whole app. */
    backdrop?: SceneRef;
    panelShape?: PanelShape;
    /** Global panel look; `borderRadius` also sets the corner radius of the whole theme. */
    panelDefaults?: PanelDefaults;
    /** Global component defaults, keyed `<pageId>:<panelId>` (see src/layout/globalComponentDefaults.ts). */
    componentConfigs?: Record<string, Record<string, unknown>>;
  };
  /** The sign-in screen: scene and wording. */
  login?: LoginConfig;
  brand?: BrandConfig;
  menu?: {
    order?: string[];
    hidden?: string[];
    favorites?: string[];
    customLabels?: Record<string, string>;
  };
}

/** A named layout for a page (see src/layout/layoutViews.ts). */
export interface PackView {
  name: string;
  layout: PageLayout;
}

export type StarterPersona = 'specialist' | 'homelab' | 'junior' | 'wall' | 'cockpit' | 'ledger' | 'pocket' | 'terminal' | 'dock' | 'paper' | 'nightshift' | 'bridge' | 'reactor' | 'hangar' | 'saga' | 'door' | 'booth';

export interface StarterPack extends LayoutPack {
  /** Custom widgets that `layouts` place as `widget:<id>` panel instances. Added by id on apply. */
  widgets?: CustomWidget[];
  /** Panel shapes `preferences.layout.panelShape` can use as `custom:<id>`. Added by id on apply. */
  customShapes?: CustomPanelShape[];
  /** User-defined scenes, used as `custom:<id>`. Added by id on apply, like widgets. */
  scenes?: CustomScene[];
  preferences?: PackPreferences;
  /** pageId -> views. The first view is NOT auto-activated; `layouts[pageId]` is the active layout. */
  views?: Record<string, PackView[]>;
}

export interface StarterDefinition {
  id: StarterPersona;
  name: string; // e.g. 'Firewall specialist'
  tagline: string; // one line
  audience: string; // 2-3 sentences: who it is for
  highlights: string[]; // 4-6 short bullets describing what Apply changes
  note?: string; // e.g. the 'hiding pages is focus, not security' caveat
  pack: StarterPack;
}
