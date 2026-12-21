import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import type { AppConfig, CustomPage, CustomTheme, CustomWidget, TemplateWidget } from '@/config/schema';
import { defaultConfig } from '@/config/defaults';
import type { CustomPanelTemplate } from '@/designer/types';
import { customPageId } from '@/layout/contracts';

const LAYOUT_STORAGE_PREFIX = 'pfsense-layout-';

function removeCustomPageLayout(id: string): void {
  try {
    localStorage.removeItem(`${LAYOUT_STORAGE_PREFIX}${customPageId(id)}`);
  } catch {
    // Storage may be unavailable (private mode); the page entry is still removed.
  }
}

interface ConfigState {
  config: AppConfig;
  setConfig: (config: AppConfig) => void;
  updateTheme: (theme: Partial<AppConfig['theme']>) => void;
  updateLayout: (layout: Partial<AppConfig['layout']>) => void;
  updateMenu: (menu: Partial<AppConfig['menu']>) => void;
  /** Replaces the global component defaults for one panel (key = `pageId:panelId`). An empty object clears them. */
  setComponentDefaults: (key: string, values: Record<string, unknown>) => void;
  addCustomWidget: (widget: CustomWidget) => void;
  updateCustomWidget: (id: string, updates: Partial<CustomWidget>) => void;
  removeCustomWidget: (id: string) => void;
  reorderCustomWidgets: (ids: string[]) => void;
  saveTemplateAsWidget: (template: CustomPanelTemplate) => void;
  /** Appends a page; ignored when a page with the same id already exists. */
  addCustomPage: (page: CustomPage) => void;
  /** Updates title/icon of a page. The id is immutable. */
  updateCustomPage: (id: string, updates: Partial<Omit<CustomPage, 'id'>>) => void;
  /** Removes a page and its stored layout. */
  removeCustomPage: (id: string) => void;
  /** Adds or updates a custom theme. If a theme with the same id exists, it is replaced. */
  saveCustomTheme: (theme: CustomTheme) => void;
  /** Removes a custom theme by id. */
  removeCustomTheme: (id: string) => void;
  resetToDefaults: () => void;
}

export const useConfigStore = create<ConfigState>()(
  persist(
    (set) => ({
      config: defaultConfig,
      setConfig: (config) => set({ config }),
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
            customPages: (state.config.customPages ?? []).map((p) =>
              p.id === id ? { ...p, ...updates, id: p.id } : p,
            ),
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
      resetToDefaults: () => set({ config: defaultConfig }),
    }),
    {
      name: 'pfsense-ui-config',
      storage: createJSONStorage(() => sessionStorage),
      partialize: (state) => ({ config: state.config }),
    },
  ),
);