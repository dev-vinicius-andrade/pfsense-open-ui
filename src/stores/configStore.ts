import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import type { AppConfig, BrandConfig, CustomPage, CustomPanelShape, CustomScene, CustomTheme, CustomWidget, LoginConfig, TemplateWidget } from '@/config/schema';
import { defaultConfig } from '@/config/defaults';
import type { CustomPanelTemplate } from '@/designer/types';
import { withoutCustomShape, withCustomShape } from '@/layout/customShapes';
import { customPageId } from '@/layout/contracts';
import { applyOverrides, diffConfig, type ConfigOverrides } from '@/config/layered';

const LAYOUT_STORAGE_PREFIX = 'pfsense-layout-';

function removeCustomPageLayout(id: string): void {
  try {
    localStorage.removeItem(`${LAYOUT_STORAGE_PREFIX}${customPageId(id)}`);
  } catch {
    // Storage may be unavailable (private mode); the page entry is still removed.
  }
}

interface ConfigState {
  /** Effective config: `baseConfig` with the user's overrides applied. */
  config: AppConfig;
  /** Admin-owned base (config.toml or built-in defaults); null until `initConfig` runs. */
  baseConfig: AppConfig | null;
  /**
   * Overrides read from localStorage at startup. Only used until `initConfig`
   * runs; afterwards what gets saved is always `diff(baseConfig, config)`.
   */
  storedOverrides: ConfigOverrides;
  /** Replaces the effective config directly, without touching the base. */
  setConfig: (config: AppConfig) => void;
  /** Startup entry point: sets the base and layers the saved user overrides over it. */
  initConfig: (base: AppConfig) => void;
  updateTheme: (theme: Partial<AppConfig['theme']>) => void;
  updateLayout: (layout: Partial<AppConfig['layout']>) => void;
  updateMenu: (menu: Partial<AppConfig['menu']>) => void;
  /** Merges into the sign-in screen settings; a key set to undefined goes back to the default. */
  updateLogin: (login: Partial<LoginConfig>) => void;
  updateBrand: (brand: Partial<BrandConfig>) => void;
  /** Replaces the global component defaults for one panel (key = `pageId:panelId`). An empty object clears them. */
  setComponentDefaults: (key: string, values: Record<string, unknown>) => void;
  addCustomWidget: (widget: CustomWidget) => void;
  updateCustomWidget: (id: string, updates: Partial<CustomWidget>) => void;
  removeCustomWidget: (id: string) => void;
  reorderCustomWidgets: (ids: string[]) => void;
  saveTemplateAsWidget: (template: CustomPanelTemplate) => void;
  /** Appends a page; ignored when a page with the same id already exists. */
  addCustomPage: (page: CustomPage) => void;
  /**
   * Updates title, icon, URL slug or placement of a page. The id (and so its stored layout key)
   * is immutable; pass `parent: undefined` to move a page back to top level.
   */
  updateCustomPage: (id: string, updates: Partial<Omit<CustomPage, 'id'>>) => void;
  /** Removes a page and its stored layout. */
  removeCustomPage: (id: string) => void;
  /** Adds or updates a custom theme. If a theme with the same id exists, it is replaced. */
  saveCustomTheme: (theme: CustomTheme) => void;
  /** Removes a custom theme by id. */
  removeCustomTheme: (id: string) => void;
  /** Adds a panel shape, or replaces the one with the same id. */
  saveCustomShape: (shape: CustomPanelShape) => void;
  /** Removes a panel shape; when it is in use, panels go back to the admin's shape. */
  removeCustomShape: (id: string) => void;
  /** Adds or updates a user-defined scene. Throws when the browser has no room to save it. */
  saveScene: (scene: CustomScene) => void;
  /** Removes a user-defined scene, and switches off the background or sign-in screen that used it. */
  removeScene: (id: string) => void;
  resetToDefaults: () => void;
}

export const useConfigStore = create<ConfigState>()(
  persist(
    (set) => ({
      config: defaultConfig,
      baseConfig: null,
      storedOverrides: {},
      setConfig: (config) => set({ config }),
      initConfig: (base) =>
        set((state) => ({ baseConfig: base, config: applyOverrides(base, state.storedOverrides) })),
      updateTheme: (theme) =>
        set((state) => ({
          config: { ...state.config, theme: { ...state.config.theme, ...theme } },
        })),
      updateLayout: (layout) =>
        set((state) => ({
          config: { ...state.config, layout: { ...state.config.layout, ...layout } },
        })),
      setComponentDefaults: (key, values) =>
        set((state) => {
          const next = { ...(state.config.layout.componentConfigs ?? {}) };
          if (Object.keys(values).length === 0) delete next[key];
          else next[key] = values;
          return { config: { ...state.config, layout: { ...state.config.layout, componentConfigs: next } } };
        }),
      updateMenu: (menu) =>
        set((state) => ({
          config: { ...state.config, menu: { ...state.config.menu, ...menu } },
        })),
      updateLogin: (login) =>
        set((state) => ({ config: { ...state.config, login: { ...state.config.login, ...login } } })),
      updateBrand: (brand) =>
        set((state) => ({ config: { ...state.config, brand: { ...state.config.brand, ...brand } } })),
      addCustomWidget: (widget) =>
        set((state) => ({
          config: {
            ...state.config,
            dashboard: {
              ...state.config.dashboard,
              customWidgets: [...(state.config.dashboard.customWidgets ?? []), widget],
            },
          },
        })),
      updateCustomWidget: (id, updates) =>
        set((state) => ({
          config: {
            ...state.config,
            dashboard: {
              ...state.config.dashboard,
              customWidgets: (state.config.dashboard.customWidgets ?? []).map(
                (w): CustomWidget =>
                  w.id === id ? ({ ...w, ...updates } as CustomWidget) : w,
              ),
            },
          },
        })),
      removeCustomWidget: (id) =>
        set((state) => ({
          config: {
            ...state.config,
            dashboard: {
              ...state.config.dashboard,
              customWidgets: (state.config.dashboard.customWidgets ?? []).filter(
                (w) => w.id !== id,
              ),
            },
          },
        })),
      reorderCustomWidgets: (ids) =>
        set((state) => {
          const current = state.config.dashboard.customWidgets ?? [];
          const widgetMap = new Map(current.map((w) => [w.id, w]));
          const reordered: typeof current = [];
          for (const id of ids) {
            const widget = widgetMap.get(id);
            if (widget) {
              reordered.push(widget);
            }
          }
          // Append any widgets not in the provided id list (safety net)
          for (const widget of current) {
            if (!ids.includes(widget.id)) {
              reordered.push(widget);
            }
          }
          return {
            config: {
              ...state.config,
              dashboard: { ...state.config.dashboard, customWidgets: reordered },
            },
          };
        }),
      saveTemplateAsWidget: (template) =>
        set((state) => {
          const widget: TemplateWidget = {
            id: template.id,
            type: 'template',
            title: template.title,
            description: template.description,
            template: template.html,
            css: template.css || undefined,
            refreshInterval: template.refreshInterval,
            accentColor: template.accentColor,
            apiEndpoints:
              template.designerMeta.dataSources.length > 0
                ? template.designerMeta.dataSources
                : undefined,
            bindings:
              Object.keys(template.bindings).length > 0
                ? template.bindings
                : undefined,
            designerMeta: template.designerMeta,
          };
          const existing = state.config.dashboard.customWidgets ?? [];
          const existingIndex = existing.findIndex((w) => w.id === template.id);
          let updated: CustomWidget[];
          if (existingIndex >= 0) {
            updated = existing.map((w, i) => (i === existingIndex ? widget : w));
          } else {
            updated = [...existing, widget];
          }
          return {
            config: {
              ...state.config,
              dashboard: { ...state.config.dashboard, customWidgets: updated },
            },
          };
        }),
      addCustomPage: (page) =>
        set((state) => {
          const pages = state.config.customPages ?? [];
          if (pages.some((p) => p.id === page.id)) return state;
          return { config: { ...state.config, customPages: [...pages, page] } };
        }),
      updateCustomPage: (id, updates) =>
        set((state) => ({
          config: {
            ...state.config,
            customPages: (state.config.customPages ?? []).map((p) => {
              if (p.id !== id) return p;
              const next: CustomPage = { ...p, ...updates, id: p.id };
              // An explicit `parent: undefined` moves the page back to top level.
              if (next.parent === undefined) delete next.parent;
              if (next.slug === undefined) delete next.slug;
              return next;
            }),
          },
        })),
      removeCustomPage: (id) => {
        removeCustomPageLayout(id);
        set((state) => ({
          config: {
            ...state.config,
            customPages: (state.config.customPages ?? []).filter((p) => p.id !== id),
          },
        }));
      },
      saveCustomTheme: (theme) =>
        set((state) => {
          const existing = state.config.customThemes ?? [];
          const idx = existing.findIndex((t) => t.id === theme.id);
          const updated = idx >= 0
            ? existing.map((t, i) => (i === idx ? theme : t))
            : [...existing, theme];
          return { config: { ...state.config, customThemes: updated } };
        }),
      removeCustomTheme: (id) =>
        set((state) => ({
          config: {
            ...state.config,
            customThemes: (state.config.customThemes ?? []).filter((t) => t.id !== id),
          },
        })),
      saveCustomShape: (shape) => set((state) => ({ config: withCustomShape(state.config, shape) })),
      removeCustomShape: (id) =>
        set((state) => ({ config: withoutCustomShape(state.config, id, state.baseConfig?.layout.panelShape) })),
      saveScene: (scene) =>
        set((state) => {
          const scenes = state.config.scenes ?? [];
          const known = scenes.some((s) => s.id === scene.id);
          const next = known ? scenes.map((s) => (s.id === scene.id ? scene : s)) : [...scenes, scene];
          return { config: { ...state.config, scenes: next } };
        }),
      removeScene: (id) =>
        set(({ config }) => {
          const ref = `custom:${id}`;
          const next: AppConfig = { ...config, scenes: (config.scenes ?? []).filter((s) => s.id !== id) };
          if (config.layout.backdrop === ref) next.layout = { ...config.layout, backdrop: undefined };
          if (config.login?.scene === ref) next.login = { ...config.login, scene: undefined };
          return { config: next };
        }),
      resetToDefaults: () => set((state) => ({ config: state.baseConfig ?? defaultConfig })),
    }),
    {
      // Only the user's changes are stored; config.toml stays the base layer.
      name: 'pfsense-ui-overrides',
      version: 1,
      storage: createJSONStorage(() => localStorage),
      // Before initConfig runs there is no base to diff against, so pass the
      // stored overrides through untouched instead of overwriting them with {}.
      partialize: (state) => ({
        storedOverrides: state.baseConfig ? diffConfig(state.baseConfig, state.config) : state.storedOverrides,
      }),
    },
  ),
);