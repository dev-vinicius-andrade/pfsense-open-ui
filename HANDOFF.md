# Handoff — pfSense Open UI

Last updated: 2026-12-20 (branch `main`, HEAD `373c1df` + handoff commit).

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

### Customization system (mostly complete)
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
- **29 panels wired** to consume their resolved config (verified by
  grep for `resolved.` usage in `src/pages/**/panels/*.tsx`).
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
- `AGENT_HANDOFF.md` (older, Dec 2) is superseded by this file.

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
editor ("Save as default"). User preferences persist as a sparse override over
`config.toml` in localStorage (`src/config/layered.ts`).

Known issues found while verifying (pre-existing, not fixed):
- `/interfaces/vlans` and `/interfaces/bridges` have no route in
  `src/router/router.tsx` (404), although `VlansPage`/`BridgesPage` exist and
  the sidebar registry links to them.
- Demo mock returns bare arrays for NAT lists (`ok([...])`) but
  `src/api/modules/nat.ts` reads `response.data.items`, so the NAT tables fail
  to load in demo mode. Check which shape the real REST API v2 returns before
  deciding which side is wrong.
- `layoutStorage.test.ts` "swallows storage errors" fails; `LayoutBuilder.tsx`
  has conditional-hook lint errors.

### 2. Global defaults UI (Priority 2)
`WidgetBuilderTab.tsx` / `configStore` wiring for persisting global
component defaults across pages is partially in place but not
verified end-to-end. Confirm a default set in Settings actually
applies to panels that have no per-instance override.

### 3. Component designer (Priority 3)
`src/designer/ComponentDesigner.tsx` exists but lacks live preview,
export/import of component configs, and copy-between-instances.
Expand before advertising it as a feature.

### 4. Build / environment
- `npm run build` = `tsc -b && vite build`. `tsc -b` passes on
  Node 18; the Vite/rolldown step requires **Node 20+**
  (`node:util` `styleText` export). Do not run the full build on
  Node 18 — it fails in the bundler, not in app code.
- No `engines` field in `package.json` yet; add `"node": ">=20"`
  when touching the manifest.
- GitHub Pages deploy uses `VITE_DEMO_MODE=true` and base path
  `/pfsense-open-ui/`. Dev server: `VITE_DEMO_MODE=true npx vite
  --port 5173`, then open `http://localhost:5173/pfsense-open-ui/`.

## Next steps (in order)

1. Fix the VLAN/Bridge routes and the NAT demo-mock shape (see above).
2. Add a Settings UI for global component defaults (the panel editor can save them; there is no central place to review them).
3. Finish the component designer preview/export (Priority 3).
4. Add `engines.node >= 20` to `package.json`; re-run
   `npm run build` and `npm test` on Node 20+ and record results
   here.
5. Re-check `AGENT_HANDOFF.md` — delete it once this file is
   confirmed canonical (it is currently still tracked).

## Commands

```bash
npm install
npm run dev          # dev server (set VITE_DEMO_MODE / proxy as needed)
npm run build        # tsc -b && vite build (Node 20+)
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
