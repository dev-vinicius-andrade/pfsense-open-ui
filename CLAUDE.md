# CLAUDE.md — pfSense UI Modernization

This file provides guidance to Claude Code when working with code in this repository. Read it before starting any task.

## Project Overview

- **Repo**: `/root/repos/github/dev-vinicius-andrade/pfsense-ui`
- **Stack**: React 19 + TypeScript + MUI 9 + Vite 8 + TanStack Query v5 + Zustand + React Router v7 + Recharts
- **Goal**: Modern web UI for pfSense firewalls with full per-panel customization and persistent user preferences.
- **Parity**: everything pfSense's own web interface can do must be possible here. `docs/PARITY.md` lists what is missing; keep it current.
- **Demo site**: https://dev-vinicius-andrade/pfsense-open-ui (GitHub Pages, `VITE_DEMO_MODE=true`)
- **Login credentials (demo)**: `admin` / `pfsense`

## Architecture

### Canvas LayoutBuilder System
All pages use the canvas-based `LayoutBuilder` system (not tab-based layouts). Panels are draggable, resizable, and support per-instance style/config overrides.

- `src/layout/LayoutBuilder.tsx` — Orchestrates canvas layout per page
- `src/layout/CanvasLayoutRenderer.tsx` — Renders panels with overlap detection (`resolveOverlaps()`)
- `src/layout/CanvasEditWrapper.tsx` — Edit mode with drag/resize/select
- `src/layout/PanelWrapper.tsx` — Wraps each panel; passes `panelId` and `layout` props to panel components
- `src/layout/usePagePanels.ts` — Resolves panels against stored layout
- `src/layout/panelRegistry.ts` — `registerPanels(pageId, panels)` called as side-effect import
- `src/layout/layoutStorage.ts` — Persists `PageLayout` to localStorage
- `src/layout/types.ts` — `PanelLayout`, `PanelDefinition`, `ComponentConfigField`, `PageLayout`

### Per-Component Configuration System
Every panel declares a `componentConfigSchema` array in its page's `panels.ts`. The right-side `PanelStyleEditor` renders controls dynamically.

- `src/layout/ComponentConfigEditor.tsx` — Dynamic MUI form renderer (boolean/select/number/text)
- `src/layout/resolveComponentConfig.ts` — Fallback chain: `layout.componentConfig` → global defaults → schema defaults
- `src/layout/PanelStyleEditor.tsx` — Right-side fixed sidebar with Spacing/Typography/Effects/Component sections
- `src/config/schema.ts` — `componentConfigs` in `layoutSchema` for global defaults

### Auth System
- `src/auth/authTokenRef.ts` — `window.__pfsenseAuthToken` shared mutable ref (survives ESM boundaries)
- `src/auth/useAuth.ts` — Login sets token via `setAuthToken()` + Zustand store
- `src/api/client.ts` — Axios interceptor reads from `getAuthToken()` with fallback chain
- `src/auth/AuthProvider.tsx` — Hydration gate prevents dashboard queries before auth store is ready

### Mock API
- `docker/mock-api/` — Express server mimicking pfSense REST API v2
- `src/mocks/mockClient.ts` — Client-side mock for demo mode; returns `ApiResponse<T>` shape via `ok()` helper
- All API modules in `src/api/modules/` unwrap `.data` from responses identically in live and demo modes

## Key Conventions

- **Never add `Co-Authored-By: Claude` lines to git commits** — commits are authored solely by the human user
- **Linting**: Uses oxlint (not ESLint)
- **Build**: `npm run build` runs `tsc -b && vite build`; base path is `/pfsense-open-ui/` in demo mode
- **Dev server**: `VITE_DEMO_MODE=true npx vite --port 5173` (uses `/pfsense-open-ui/` base)
- **Preview server**: Known SPA routing issues; use dev server for testing
- **MUI selectors**: Components don't render standard `name` attributes; use `getByLabel()` or `autoComplete` for Playwright
- **Panel registration**: `registerPanels()` happens as side-effect of importing each page's `panels.ts`

## Component Config Wiring Pattern

Each panel component should consume its schema like this:

```typescript
import { resolveComponentConfig } from '@/layout/resolveComponentConfig';
import { PAGE_PANELS } from '../panels';

export function MyPanel({ panelId, layout }: { panelId: string; layout?: PanelLayout }) {
  const definition = PAGE_PANELS.find((p) => p.id === panelId);
  const resolved = definition && layout
    ? resolveComponentConfig(panelId, layout, definition)
    : {};

  const config = {
    showFoo: (resolved.showFoo as boolean) ?? true,
    layoutStyle: (resolved.layoutStyle as string) ?? 'default',
    // ... map each schema key with type cast and default
  };

  return <MySection config={config} />;
}
```

## Visual Testing Infrastructure

- **Playwright**: Installed with Chromium at `~/.cache/ms-playwright/chromium-1255`
- **Test scripts** (project root):
  - `test-demo-screenshots.mjs` — Screenshots all pages in demo mode
  - `test-with-trace.mjs` — Generates Playwright trace zip files
  - `debug-hydration.mjs` — Debugs hydration/console issues
- **Trace workspace**: `/root/playwright-tests/`
- **Trace viewer**: https://playwright.ghostcli.homel4b.dev (Docker stack behind Traefik)
- **Upload traces**: https://trace.playwright.dev

## Config Layers & Global Defaults

- **Layered config** (`src/config/layered.ts`, `src/stores/configStore.ts`): `config.toml` (or built-in defaults) is the admin-owned *base*. Only the user's changes are saved, as a sparse override object in `localStorage` (`pfsense-ui-overrides`), and merged over the base at startup by `initConfig()` in `main.tsx`. Untouched keys keep following `config.toml`. A saved value that no longer validates is discarded on its own (logged as `Discarded invalid saved preferences: <path>`); every other preference is kept. `layouts` are excluded (they have their own `pfsense-layout-*` keys).
- **Global component defaults**: stored in `config.layout.componentConfigs`, keyed `pageId:panelId` (panel ids repeat across pages, e.g. `gateways`). `PanelWrapper` layers them under per-panel overrides before handing `layout` to a panel (`src/layout/globalComponentDefaults.ts`), so panels need no extra code. Edit them in Settings → Component Defaults, or via "Save as default" in the panel editor. Resolution order: schema default → global default → per-panel override.

## Current Status

### Completed
- ✅ Canvas LayoutBuilder for all pages; overlap detection; `PanelWrapper` passes `panelId` + `layout`
- ✅ Per-component config: schemas and `resolveComponentConfig` wiring for **all** page panels (`src/pages/*/panels/*.tsx`)
- ✅ Global component defaults applied at render, editable in Settings → Component Defaults
- ✅ User preferences persist across reloads (layered over `config.toml`)
- ✅ Custom pages, themes, layout packs, tab container panel
- ✅ Docker stack for a real pfSense VM + mounted `dist/` (`docker/pfsense/`, VM path untested)

### Open
- Component Designer (`src/designer/`): live preview and template export/import (JSON, `templateFile.ts`) are done. Not done: copying panel component configs between panel instances.
- List endpoints are bare arrays in `data` (pfSense REST API v2); modules, demo mocks and `docker/mock-api` agree. Confirmed against a real pfSense CE 2.9.2 + REST API 2.11.1; other UI/API shape mismatches remain (`HANDOFF.md`, "Real-appliance run").
- 30 `oxlint` warnings remain (React Compiler rules: `watch()` incompatible-library, only-export-components, set-state-in-effect). No errors; details in `HANDOFF.md` §4.

Start with `AGENT_HANDOFF.md` (done and left to do). `HANDOFF.md` is the detailed status document; keep both current instead of adding status here.

## Testing Notes

- `npm test` (Vitest + jsdom) and `npx tsc -b` must pass; `npm run lint` is oxlint.
- Node `^20.19.0 || >=22.12.0` is required (Vite 8 / rolldown); see `engines` in `package.json`.
- In jsdom, `localStorage.setItem = fn` does **not** override the method. Stub with `vi.spyOn(Storage.prototype, 'setItem')`.
- Hooks must run before any early return in a component (`LayoutBuilder` crashed on this).
- Demo-mode checks: log in at `/pfsense-open-ui/login`, navigate in-app (a full reload re-reads `config.toml`/defaults and re-applies saved overrides).

## File Reference

| File | Purpose |
|------|---------|
| `src/layout/types.ts` | PanelLayout, ComponentConfigField, PanelDefinition types |
| `src/layout/PanelStyleEditor.tsx` | Right-side editor (style + component config) |
| `src/layout/ComponentConfigEditor.tsx` | Dynamic form renderer for config fields |
| `src/layout/resolveComponentConfig.ts` | Config resolution chain |
| `src/layout/CanvasLayoutRenderer.tsx` | Renders panels with overlap detection |
| `src/layout/PanelWrapper.tsx` | Wraps panels; passes panelId + layout |
| `src/layout/LayoutBuilder.tsx` | Orchestrates canvas layout per page |
| `src/pages/*/panels.ts` | Panel definitions with schemas |
| `src/pages/*/panels/*.tsx` | Individual panel components |
| `src/stores/configStore.ts` | Zustand store for app config (base + user overrides) |
| `src/config/layered.ts` | Diff/merge of user overrides over `config.toml` |
| `src/layout/globalComponentDefaults.ts` | `pageId:panelId` keys; layers global defaults under per-panel config |
| `src/pages/settings/ComponentDefaultsTab.tsx` | Settings tab for global component defaults |
| `docker/pfsense/` | Compose stack: pfSense CE VM or mock API + nginx serving mounted `dist/` |
| `src/mocks/mockClient.ts` | Mock API for demo mode |