# Agent Handoff: pfsense-ui Full Component Customization System

## Project Overview

**Repo:** `/root/repos/github/dev-vinicius-andrade/pfsense-ui`
**Stack:** React 19 + TypeScript + MUI 9 + Vite 8 + TanStack Query v5 + Zustand + React Router v7 + Recharts
**Goal:** Make every UI panel fully customizable by the end user — not just testing, but persistent user preferences that survive across sessions.

## What Has Been Done

### 1. Component Config Schema Architecture (COMPLETE)

The architecture for per-component configuration is in place:

- **`src/layout/types.ts`** — `ComponentConfigField` and `ComponentConfigFieldType` types define the schema DSL
- **`src/layout/ComponentConfigEditor.tsx`** — Dynamically renders controls (boolean switches, selects, numbers, text inputs) based on schema fields, grouped by `section`
- **`src/layout/PanelStyleEditor.tsx`** — Right-side panel that shows both CSS style controls (spacing, typography, effects) AND component-specific config when `definition.componentConfigSchema` exists
- **`src/layout/resolveComponentConfig.ts`** — Resolves config values through the fallback chain: `layout.componentConfig` (per-instance) → `globalComponentDefaults` → `definition.componentConfigSchema` defaults

### 2. Schemas Added to ALL Panels (COMPLETE — schemas defined, consumption NOT wired)

Every panel across all pages now has a `componentConfigSchema`:

| Page | Panels with schema |
|------|---------------------|
| Dashboard | `system-stats`, `version-states`, `gateways`, `interfaces`, `services` (5 panels) |
| Firewall | `interface-tabs`, `rule-actions`, `rule-table` (3 panels) |
| Services | `dhcp-server`, `dns-resolver`, `dns-forwarder`, `ntp`, `ssh`, `cron-jobs` (6 panels) |
| System | `general-setup`, `users`, `certificates`, `firmware`, `packages`, `tunables`, `diagnostics` (7 panels) |
| VPN | `openvpn`, `wireguard`, `ipsec` (3 panels) |
| Interfaces | `interface-list` (1 panel) |
| Monitoring | `gateways`, `traffic-graphs`, `live-logs`, `state-table` (4 panels) |

### 3. Overlapping Panel Fix (COMPLETE)

`src/layout/CanvasLayoutRenderer.tsx` now has `resolveOverlaps()` that auto-stacks visible panels vertically when they share the same `(x, y)` origin outside edit mode. This prevents the stacking bug on pages where all panels default to `{x: 0, y: 0}` (Services, System, VPN, Monitoring).

### 4. Visual Testing Infrastructure (COMPLETE)

- **Playwright** is installed with Chromium at `~/.cache/ms-playwright/chromium-1255`
- **Test scripts** in project root:
  - `test-demo-screenshots.mjs` — Screenshots all pages in demo mode
  - `test-with-trace.mjs` — Generates Playwright trace zip files
  - `debug-hydration.mjs` — Debugs hydration/console issues
- **Centralized trace workspace:** `/root/playwright-tests/`
- **Trace viewer (Docker):** `dev-vinicius-andrade/playwright-remote-view` — self-contained Docker stack with nginx reverse proxy, served behind Traefik at `https://playwright.ghostcli.homel4b.dev`
- **Demo mode:** Build with `VITE_DEMO_MODE=true npx vite build` or run `VITE_DEMO_MODE=true npx vite --port 5173`
- **Login credentials:** `admin` / `pfsense`
- **Important:** Dev server uses `base: '/pfsense-open-ui/'` in demo mode. Tests must navigate to `/pfsense-open-ui/login`.

## What Still Needs to Be Done

### PRIORITY 1: Wire Panel Components to Read and Apply Their Config Schemas

**This is the main remaining work.** The schemas are defined in each page's `panels.ts` but the actual panel components don't consume them yet (except Dashboard's `SystemStatsPanel` which uses `resolveComponentConfig()`).

For each panel component, you need to:

1. **Import `resolveComponentConfig`** and the panel definition array
2. **Call `resolveComponentConfig(panelId, layout, definition)`** to get resolved config values
3. **Conditionally render** based on the resolved config (show/hide columns, switch layouts, toggle features)
4. **Pass `panelId` and `layout`** as props (the `PanelWrapper` in `CanvasLayoutRenderer` should pass these — verify and add if missing)

**Example — `SystemStatsPanel` already does this:**
```tsx
import { resolveComponentConfig } from '@/layout/resolveComponentConfig';
import { DASHBOARD_PANELS } from '../panels';

export function SystemStatsPanel({ panelId, layout }: SystemStatsPanelProps) {
 const definition = DASHBOARD_PANELS.find((p) => p.id === panelId);
 const resolved = definition && layout
 ? resolveComponentConfig(panelId, layout, definition)
 : {};

 const config: SystemStatsConfig = {
 chartType: resolved.chartType === 'linear' ? 'linear' : 'gauge',
 showCpu: (resolved.showCpu as boolean) ?? true,
 showMemory: (resolved.showMemory as boolean) ?? true,
 // ... etc
 };

 return <SystemStatsSection config={config} />;
}
```

**Apply this same pattern to ALL remaining ~26 panels.** For each one:
- Read the schema in `panels.ts` to understand what options exist
- Add conditional rendering in the panel component for each config key
- Test visually using the Playwright trace infrastructure

### PRIORITY 2: Verify PanelWrapper Passes panelId and layout Props

Check `src/layout/PanelWrapper.tsx` — it needs to pass `panelId` and `layout` to the rendered component. If it doesn't, every panel component won't be able to read its config. Fix this first before wiring individual panels.

### PRIORITY 3: Global Component Defaults UI

The `PanelStyleEditor` accepts `globalComponentDefaults` and `onComponentConfigChange` props, but the wiring from the settings page (`WidgetBuilderTab.tsx`) to persist global defaults needs verification. Users should be able to set defaults that apply to all instances of a panel type.

### PRIORITY 4: Storybook-like Component Preview

Consider adding a component designer/preview mode where users can:
- See a live preview of a panel with different config combinations
- Export/import panel configurations
- Copy config from one panel instance to another

The `src/designer/ComponentDesigner.tsx` file exists but may need expansion.

## Testing Workflow

### Running Tests

```bash
cd /root/repos/github/dev-vinicius-andrade/pfsense-ui

# Start dev server in demo mode
VITE_DEMO_MODE=true npx vite --port 5173

# Run screenshot test (captures all pages)
node test-demo-screenshots.mjs

# Run trace-enabled test (generates trace zip for detailed inspection)
node test-with-trace.mjs
```

### Viewing Traces

Traces are saved to `/root/playwright-tests/traces/` and viewable at:
- **Web UI:** `https://playwright.ghostcli.homel4b.dev` (Traefik-proxied Docker stack)
- **Upload:** Drop any `.zip` at https://trace.playwright.dev

### What to Verify After Each Change

1. Open the page in Playwright
2. Enter edit mode (the edit button activates `EditModeToolbar`)
3. Select a panel — the right-side `PanelStyleEditor` should appear
4. Verify the "Component" accordion section shows all expected controls from the schema
5. Toggle each control and verify the panel content updates in real-time
6. Take a screenshot or trace to confirm visual correctness

## Key Files Reference

| File | Purpose |
|------|---------|
| `src/layout/types.ts` | Type definitions for `PanelLayout`, `ComponentConfigField`, `PanelDefinition` |
| `src/layout/PanelStyleEditor.tsx` | Right-side editor panel (style + component config) |
| `src/layout/ComponentConfigEditor.tsx` | Dynamic form renderer for component config fields |
| `src/layout/resolveComponentConfig.ts` | Config resolution chain |
| `src/layout/CanvasLayoutRenderer.tsx` | Renders panels with overlap detection |
| `src/layout/PanelWrapper.tsx` | Wraps each panel — must pass `panelId` and `layout` |
| `src/layout/LayoutBuilder.tsx` | Orchestrates canvas layout for each page |
| `src/layout/usePagePanels.ts` | Hook that resolves panels against stored layout |
| `src/pages/*/panels.ts` | Panel definitions with schemas for each page |
| `src/pages/*/panels/*.tsx` | Individual panel components (need config wiring) |
| `src/pages/settings/WidgetBuilderTab.tsx` | Global widget/component config editor |
| `src/stores/configStore.ts` | Zustand store for app config including layout defaults |
| `src/mocks/mockClient.ts` | Mock API for demo mode |

## Architecture Decisions Already Made

1. **Config fallback chain:** Definition defaults → Global defaults → Per-instance overrides (in `resolveComponentConfig`)
2. **Schema-driven UI:** Panels declare `componentConfigSchema` arrays; the editor renders controls dynamically
3. **No code-splitting needed for schemas:** Schemas are small static arrays, not lazy-loaded
4. **Canvas layout with overlap detection:** Panels that share `(x, y)` auto-stack vertically outside edit mode
5. **Tab-like behavior:** Pages with all panels at `(0,0)` are meant to show one at a time; overlap detection is a safety net

## Important Notes

- **Never add `Co-Authored-By: Claude` lines to git commits** — commits are authored solely by the human user
- The project uses `oxlint` (not ESLint) for linting
- Build output uses `base: '/pfsense-open-ui/'` for GitHub Pages deployment; local dev server also uses this in demo mode
- The preview server (`vite preview`) has known issues with SPA routing; use the dev server (`vite`) for testing
- MUI components don't render standard `name` attributes — use `getByLabel()` or `autoComplete` attributes for Playwright selectors
- The `LayoutBuilder` requires panels to be registered via `registerPanels()` which happens as a side-effect of importing each page's `panels.ts`