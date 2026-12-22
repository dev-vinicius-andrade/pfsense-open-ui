/**
 * Sections of UI Preferences, grouped for the section list. The ids are the `?tab=` values other
 * screens link to (e.g. `/ui-preferences?tab=gallery`), so they must not change.
 */
export const SETTINGS_SECTION_GROUPS = [
  {
    id: 'appearance',
    label: 'Appearance',
    sections: [
      { id: 'appearance', label: 'Theme' },
      { id: 'layout', label: 'Layout' },
      { id: 'branding', label: 'Branding & login' },
      { id: 'scenes', label: 'Scenes' },
    ],
  },
  {
    id: 'layout-pages',
    label: 'Layout & pages',
    sections: [
      { id: 'dashboard', label: 'Dashboard' },
      { id: 'navigation', label: 'Navigation' },
      { id: 'component-defaults', label: 'Component Defaults' },
      { id: 'custom-widgets', label: 'Custom Widgets' },
    ],
  },
  {
    id: 'setups',
    label: 'Setups',
    sections: [
      { id: 'packs', label: 'Layout Packs' },
      { id: 'gallery', label: 'Gallery' },
    ],
  },
  {
    id: 'advanced',
    label: 'Advanced',
    sections: [
      { id: 'keyboard', label: 'Keyboard shortcuts' },
      { id: 'toml', label: 'Config (TOML)' },
    ],
  },
] as const;

export type SettingsSectionId = (typeof SETTINGS_SECTION_GROUPS)[number]['sections'][number]['id'];

export interface SettingsSection {
  id: SettingsSectionId;
  label: string;
}

/** Every section in list order. */
export const SETTINGS_SECTIONS: readonly SettingsSection[] = SETTINGS_SECTION_GROUPS.flatMap(
  (group) => group.sections as readonly SettingsSection[],
);

export const DEFAULT_SETTINGS_SECTION: SettingsSectionId = 'appearance';

/** Ids that were once sections of their own, so old links keep working. */
export const LEGACY_SETTINGS_SECTIONS: Partial<Record<string, SettingsSectionId>> = { starters: 'gallery' };

export const isSettingsSectionId = (value: string | null): value is SettingsSectionId =>
  SETTINGS_SECTIONS.some((section) => section.id === value);
