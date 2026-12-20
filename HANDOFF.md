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

### 1. Unwired panels (Priority 1)
10 panels do **not** call `resolveComponentConfig` / do not use
`resolved.*`. Their schemas exist in some cases but are not applied:

| Page | Panels |
|---|---|
| NAT | `PortForwardsPanel`, `OutboundNatPanel`, `OneToOneNatPanel` — no `componentConfigSchema` in `src/pages/nat/panels.ts` at all |
| Interfaces | `VlansPanel`, `BridgesPanel`, `GreTunnelsPanel`, `LaggPanel`, `InterfaceGroupsPanel`, `VirtualIpsPanel` — only `InterfaceListPanel` has a schema |
| System | `ArpTablePanel` — no schema in `src/pages/system/panels.ts` |

Work pattern (see `src/pages/dashboard/panels/SystemStatsPanel.tsx`
for the reference implementation):
1. Add `componentConfigSchema` to the panel definition in the page's
   `panels.ts` (boolean toggles for columns/features, `select` for
   layout style, `number` for limits).
2. In the panel component, call `resolveComponentConfig(panelId,
   layout, definition)` and map each key with a sensible default.
3. Conditionally render columns/features from the resolved values.
4. Verify the editor shows the new fields in edit mode.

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

1. Wire the 10 unwired panels listed above (start with NAT — it has
   no schemas at all, so it needs schema + wiring together).
2. Verify global component defaults end-to-end (Priority 2).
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
