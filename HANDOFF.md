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

List endpoint shape: pfSense REST API v2 returns a bare array in `data` for
plural endpoints (per `pfSense-pkg-RESTAPI`); the API modules, demo mocks and
`docker/mock-api` all use that shape (changed on `main` after this branch was
cut). Only a run against a real appliance (`docker/pfsense`) would confirm it.

### 2. Component designer
Done: live preview, and export/import of templates as a JSON file
(`src/designer/templateFile.ts`; Export/Import in the designer, per-card Export
and Import in the template gallery). Imports are validated against the same
limits as `customWidgetSchema` and open in the designer for review; nothing is
saved until the user clicks Save.
Copying component config between panels: done in the panel editor
("Copy settings from" in the Component section, `src/layout/copyComponentConfig.ts`).
Only same-key, same-type, valid values are copied (numbers clamped, select
options checked). Sources are panels on registered pages; pages not yet
visited in the session are only registered once their `panels.ts` is imported.
Covered by unit tests; not clicked in a browser.

Saved preferences are validated as a whole but pruned per value: if one saved
value no longer validates (oversized template, older schema, hand-edited file)
only that value is discarded (`applyOverridesDetailed` in
`src/config/layered.ts`); the designer also refuses to save a template over the
widget limits (`templateLimitErrors`).

### 3. Build / environment
- Last verified 2026-12-21 on Node 22.23: `npx tsc -b` clean, `npm run build`
  succeeds (chunk-size warning only), `npx vitest run` 151/151 passing,
  `oxlint` 0 errors, 30 warnings (see section 4).
- `npm run build` = `tsc -b && vite build`. Requires Node
  `^20.19.0 || >=22.12.0` (Vite 8 / rolldown); this is now declared in
  `package.json` `engines`. CI uses Node 22.
- GitHub Pages deploy uses `VITE_DEMO_MODE=true` and base path
  `/pfsense-open-ui/`. Dev server: `VITE_DEMO_MODE=true npx vite
  --port 5173`, then open `http://localhost:5173/pfsense-open-ui/`.
- Real-appliance testing: `docker/pfsense/` (see its README). Needs a
  non-demo build; the pfSense VM path is untested.

### 4. Lint
All `react-hooks/exhaustive-deps` warnings that were real are fixed (unstable
`data ?? []` fallbacks are now memoised; missing deps added). 30 warnings
remain, all `react` rules from the React Compiler plugin, none are bugs found
by a test:
- 11 `incompatible-library`: `react-hook-form` `watch()` in forms (VPN, NAT,
  firewall, interfaces, DHCP, system, widget builder). Fix = switch to
  `useWatch`; behaviour-sensitive, needs form tests first.
- 7 `only-export-components`: contexts/helpers exported next to components
  (`VpnContext`, `Sidebar`, `FirewallRuleContext`, `SystemContext`,
  `NatContext`, `InterfacesSection`). Fix = move hooks/constants to own files.
- 7 `set-state-in-effect` (`AuthProvider`, `Terminal`, `TerminalFloatingPanel`,
  `SearchPalette` x2, `InterfaceTabsPanel`, `GalleryTab`) and 2
  `static-components` (`Sidebar`, `ConfigWidgetRenderer`): need real
  refactors; `AuthProvider` is the hydration gate, change with care.
- 1 `purity` (`Date.now()` in `usePagePanels.ts`) and 2 `exhaustive-deps` on
  timer refs in `CanvasEditWrapper.tsx` (false positive: the cleanup must read
  the latest timer id).

## What is done vs. missing (summary)

Done: canvas layouts, all 39 panels wired to schemas, global component
defaults (+ Settings tab), layered persisted preferences with per-value
pruning, designer export/import + size limits, VLAN/Bridge routes, NAT/VLAN
demo data, docs, Docker stack (written, not run).

Missing / unverified:
1. API contract (bare-array lists) and the `docker/pfsense` VM path are
   unconfirmed against a real appliance (needs Docker + KVM + Netgate ISO).
2. Copy-between-panels UI is unit-tested only, not clicked in a browser.
3. The 30 lint warnings above.
4. "Save as default" in the panel editor is covered by a store test but was
   not clicked in a browser.

## Next steps (in order)

1. Confirm the API contract against a real pfSense (`docker/pfsense`).
2. Lint: `useWatch` migration, then move non-component exports.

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
