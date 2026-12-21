# Handoff — pfSense Open UI

Last updated: 2026-12-21 (branch `claude/jolly-hawking-vglap2`).

This file is the single source of truth for "where the project stands".
`README.md` is the public-facing overview; this file is for the next
developer/agent picking up the work.

## What this is

React 19 + TypeScript + MUI 9 + Vite 8 replacement UI for the pfSense CE
webConfigurator. Consumes the pfSense REST API v2
(`pfSense-pkg-RESTAPI`). Deployed as static files on pfSense nginx
(port 8443) or GitHub Pages in demo mode (`VITE_DEMO_MODE=true`,
`admin` / `pfsense`).

## What is done

### Core app (complete, shipped)
- All pages migrated to the canvas `LayoutBuilder` system: Dashboard,
  Firewall, Interfaces, NAT, VPN, Services, System, Monitoring.
- Auth: login, guards, TanStack Query v5, Zustand stores.
- CRUD for firewall rules (drag-to-reorder, optimistic toggles),
  interfaces/VLANs/bridges, NAT, VPN (OpenVPN/WireGuard/IPsec),
  services (DHCP, DNS resolver/forwarder, NTP, SSH, cron), system
  (users, certificates, firmware, packages, tunables, diagnostics).
- Mock API (`src/mocks/mockClient.ts`, `docker/mock-api/`) for demo mode.

### Customization system (complete)
- Canvas layout: draggable/resizable panels, overlap detection
  (`resolveOverlaps()` in `CanvasLayoutRenderer`), per-page
  `panels.ts` definitions, localStorage persistence.
- Per-panel style editor (spacing, typography, effects) via
  `PanelStyleEditor` / `ComponentConfigEditor`.
- Per-component config schemas (`componentConfigSchema` in each
  page's `panels.ts`) with fallback chain:
  `layout.componentConfig` → global defaults → schema defaults.
  Resolved via `resolveComponentConfig()` in
  `src/layout/resolveComponentConfig.ts`.
- **All page panels wired** to consume their resolved config (every file in
  `src/pages/*/panels/*.tsx` calls `resolveComponentConfig`).
- Custom pages: user-created pages with sidebar integration
  (`src/pages/custom/`, `configStore.customPages`).
- Layout packs: export/import + community gallery UI
  (`src/packs/`, `src/pages/settings/PacksTab.tsx`, `GalleryTab.tsx`).
- Custom themes: guided palette overrides
  (`src/pages/settings/CustomThemeEditor.tsx`).
- Tab container panel with configurable orientation and child-panel
  rendering (`src/layout/core/`).

### Infrastructure
- Tests: Vitest + Testing Library. Suites exist for layout storage,
  panel registry, `usePagePanels`, config store custom pages, packs,
  dashboard data-source registry.
- Playwright scripts in repo root (`test-*.mjs`) for demo screenshots
  and traces; Chromium at `~/.cache/ms-playwright/chromium-1255`.

## What is missing / known gaps

### 1. Panel wiring — done
All 39 panels (every file in `src/pages/*/panels/*.tsx`) now read their
`componentConfigSchema` through `resolveComponentConfig`. The last 10 (NAT x3,
Interfaces sub-panels x6, ARP table) were wired with defaults that reproduce
the previous rendering. NAT has component tests
(`src/pages/nat/__tests__/natPanels.test.tsx`); the Interfaces/ARP panels were
checked in the demo browser by hiding a column via global defaults.

Global component defaults are now applied (`PanelWrapper` layers them under
per-panel overrides, keyed `pageId:panelId`) and can be saved from the panel
editor ("Save as default") or reviewed/edited centrally in Settings → Component Defaults. User preferences persist as a sparse override over
`config.toml` in localStorage (`src/config/layered.ts`).

Known issues found while verifying (pre-existing, not fixed):
- NAT list shape: the demo mock now returns `{ items }` like the other list
  endpoints and `docker/mock-api`. Still unverified against a real pfSense: all
  14 `response.data.items` call sites in `src/api/modules` assume that shape;
  if the real REST API v2 returns bare arrays, every list module is wrong, not
  just NAT. Test this with the `docker/pfsense` VM stack.

### 2. Component designer
Done: live preview, and export/import of templates as a JSON file
(`src/designer/templateFile.ts`; Export/Import in the designer, per-card Export
and Import in the template gallery). Imports are validated against the same
limits as `customWidgetSchema` and open in the designer for review; nothing is
saved until the user clicks Save.
Not done: copying a panel's component config between panel instances (that is
the panel editor, not the designer).

Known weak spot: the layered config validates the whole merged config, so one
invalid saved value (e.g. a template over the 10 KB `template` limit saved from
the designer, which does not enforce limits) makes startup drop **all** saved
preferences. Consider validating per key or enforcing the limits in the designer.

### 3. Build / environment
- Last verified 2026-12-21 on Node 22.23: `npx tsc -b` clean, `npm run build`
  succeeds (chunk-size warning only), `npx vitest run` 111/111 passing,
  `oxlint` 0 errors.
- `npm run build` = `tsc -b && vite build`. Requires Node
  `^20.19.0 || >=22.12.0` (Vite 8 / rolldown); this is now declared in
  `package.json` `engines`. CI uses Node 22.
- GitHub Pages deploy uses `VITE_DEMO_MODE=true` and base path
  `/pfsense-open-ui/`. Dev server: `VITE_DEMO_MODE=true npx vite
  --port 5173`, then open `http://localhost:5173/pfsense-open-ui/`.
- Real-appliance testing: `docker/pfsense/` (see its README). Needs a
  non-demo build; the pfSense VM path is untested.

## Next steps (in order)

1. Verify the `response.data.items` list shape against a real pfSense
   (`docker/pfsense` VM stack); fix every list module if the API returns
   bare arrays.
2. Make the layered config resilient to one invalid saved value, and enforce
   widget size limits in the designer save path.
3. Clean up remaining `oxlint` warnings.

## Commands

```bash
npm install
npm run dev          # dev server (set VITE_DEMO_MODE / proxy as needed)
npm run build        # tsc -b && vite build (Node ^20.19 or >=22.12)
npm test             # vitest run
npm run lint         # oxlint
```

## Conventions

- Commits: no `Co-Authored-By: Claude` lines — human-authored only.
- Linting: oxlint (not ESLint). TypeScript strict via `tsc -b`.
- Panel registration happens as a side-effect import of each page's
  `panels.ts` (`registerPanels(pageId, panels)`).
- Never commit `.env*` files or sandbox placeholder files; `.gitignore`
  already guards the common ones.
