/**
 * Contract for starter setups (persona packs). Owned by the orchestrator:
 * workers implement against it and must not change it without review.
 *
 * A starter is a layout pack (src/layout/contracts.ts LayoutPack) plus
 * optional preferences and saved views, and display metadata for the gallery.
 */
import type { LayoutPack } from '@/layout/contracts';
import type { PageLayout } from '@/layout/types';

/** Subset of AppConfig a starter may set. Mirrors src/config/schema.ts layoutSchema / menuSchema. */
export interface PackPreferences {
  layout?: {
    preset?: 'enterprise' | 'relaxed' | 'custom';
    density?: 'compact' | 'comfortable';
    fontScale?: number;
    tabOrientation?: 'top' | 'bottom' | 'left' | 'right';
    /** Global component defaults, keyed `<pageId>:<panelId>` (see src/layout/globalComponentDefaults.ts). */
    componentConfigs?: Record<string, Record<string, unknown>>;
  };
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

export type StarterPersona = 'specialist' | 'homelab' | 'junior' | 'wall' | 'cockpit' | 'ledger' | 'pocket';

export interface StarterPack extends LayoutPack {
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
