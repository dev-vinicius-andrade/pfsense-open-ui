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
  (`src/pages/custom/`, `configStore.customPages`). Each page has a
  user-chosen URL slug (`/p/<slug>`) and optional placement under VPN (extra
  tab, `/vpn/<slug>`) or Firewall (sub-page, `/firewall/<slug>`); edit/delete
  via "Edit page". No data migration: `id` stays the layout key
  (`custom:<id>`), `slug`/`parent` are optional, and a page without a slug is
  served at its id. Slug rules and path resolution:
  `src/pages/custom/customPageRoutes.ts`. NAT, Services, Monitoring, System
  and Interfaces use internal `/*` routing, so they cannot hold custom pages yet.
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
cut). Confirmed against a real pfSense CE 2.9.2 + REST API v2.11.1 (see
"Real-appliance run" below).

### 2. Component designer
Done: live preview, and export/import of templates as a JSON file
(`src/designer/templateFile.ts`; Export/Import in the designer, per-card Export
and Import in the template gallery). Imports are validated against the same
limits as `customWidgetSchema` and open in the designer for review; nothing is
saved until the user clicks Save.
Copying component config between panels lives in the panel editor: "Copy
settings from…" (`src/layout/copyComponentConfig.ts`) lists panels on any page
and copies resolved values for keys both schemas declare with the same type
(select values must be valid options, numbers are clamped). Unit-tested; not
clicked in a browser.

Saved preferences are validated as a whole but pruned per value: if one saved
value no longer validates (oversized template, older schema, hand-edited file)
only that value is discarded (`applyOverridesDetailed` in
`src/config/layered.ts`); the designer also refuses to save a template over the
widget limits (`templateLimitErrors`).

### 3. Build / environment
- Last verified 2026-12-21 on Node 22.23: `npx tsc -b` clean, `npm run build`
  succeeds (chunk-size warning only), `npx vitest run` 148/148 passing,
  `oxlint` 0 errors, 5 warnings (see section 4).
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
`data ?? []` fallbacks are now memoised; missing deps added). 5 warnings
remain, all `react` rules from the React Compiler plugin, none are bugs found
by a test:
- `incompatible-library` (`react-hook-form` `watch()`): fixed, all forms use
  `useWatch`. Behaviour test: `src/pages/firewall/__tests__/FirewallRuleForm.test.tsx`;
  the other forms were only type-checked, not exercised.
- `only-export-components`: fixed. Contexts and hooks live in `use*Context.ts`
  (nat, vpn, firewall, system), `interfacesConfig.ts`, `sidebarWidths.ts`.
- `set-state-in-effect` and `purity`: fixed (derived state, lazy initial state,
  adjust-state-during-render in `SearchPalette`). `AuthProvider` now seeds
  `hydrated` lazily and only subscribes while not hydrated; checked by reload in
  the demo browser, no test.
- 3 `static-components` (`Sidebar` icon, `ConfigWidgetRenderer`,
  `WidgetBuilderTab` preview): the component comes from a static lookup
  (icon map / display-type registry), so these are false positives; left as is.
- 2 `exhaustive-deps` on timer refs in `CanvasEditWrapper.tsx` (false positive:
  the cleanup must read the latest timer id).

## What is done vs. missing (summary)

Done: canvas layouts, all 39 panels wired to schemas, global component
defaults (+ Settings tab), layered persisted preferences with per-value
pruning, designer export/import + size limits, VLAN/Bridge routes, NAT/VLAN
demo data, docs, Docker stack (written, not run).

Missing / unverified:
1. The `docker/pfsense` VM path itself is still not run; the real-appliance
   run below used a Proxmox VM installed from the Netgate Installer instead.
   Remaining UI/API mismatches are listed under "Real-appliance run".
2. Copy-config UI is covered by unit tests only, not clicked in a browser.
3. The 5 lint warnings (all false positives) above.
4. "Save as default" in the panel editor is covered by a store test but was
   not clicked in a browser.

## Real-appliance run (pfSense CE 2.9.2, pfSense-pkg-RESTAPI 2.11.1)

Run with the non-demo dev server: `VITE_DEV_PROXY_TARGET=https://<ip> npx vite`.

Confirmed: 36 list endpoints return a bare array in `data`; singletons
(`status/system`, `system/version|hostname|dns|timezone`) return objects.

Setup traps on a fresh appliance:
- `auth_methods` defaults to `["BasicAuth"]`; the UI sends a Bearer token, so
  enable `JWTAuth` (System > REST API > Settings, or `PATCH
  /system/restapi/settings`). The value is `JWTAuth`, not `JWT`.
- The WAN blocks the GUI/API until a WAN pass rule exists (or `pfctl -d` for a
  lab); `pfctl -d` is reset by any filter reload (package install, apply).

Fixed from this run:
- `POST /auth/jwt` needs HTTP Basic credentials; a JSON body gives 401.
- axios's default `Accept: application/json, text/plain, */*` gives 406; the
  client now sends `Accept: application/json`.
- Real `status/system|gateways|interfaces|services` and `users` shapes differ
  from the mock; `api/modules/status.ts` and `system.ts` now normalize both.
  Before this, Memory/Uptime showed NaN and the Users tab crashed `/system`.

Also fixed on the second pass (UI paths checked against the package's
`openapi.json`: 14 of 160 calls did not exist; all addressed):
- Groups: `/user/groups`, `/user/group` (was `user_group[s]`); cron: `/services/cron/job[s]`;
  bridge delete: `/interface/bridge`. Mocks (`mockClient.ts`, `docker/mock-api`) renamed to match.
- Firewall rules: real `type`/`interface[]`/`source`/`destination`/`descr`/`disabled`
  mapped both ways (`normalizeFirewallRule`, `toWireFirewallRule`); create, update and
  delete were exercised against the appliance. The rules table also falls back to the
  first interface when `?iface=` is absent (it used to render empty).
- Interfaces: real `typev4`/`ipaddr`/`subnet` plus `/status/interfaces` status/IP merged
  (`normalizeInterfaceConfig`); updates also send the real field names.
- Version (`buildtime`), state table size (`currentstates`/`maximumstates`), groups.
- No real endpoint exists for the DNS forwarder settings or a firmware "check":
  `fetchDnsForwarderSettings` and `checkFirmwareUpdate` return neutral defaults on 404/405.

Write paths exercised against the appliance (create -> update -> delete with temporary
objects, restored afterwards; nothing applied):
- Works as sent: firewall rules, VLAN create/delete (plural `DELETE ?id=` deletes only the
  matching object), virtual IPs, hostname/timezone.
- Fixed (they failed or silently dropped fields): users (`name`/`descr`/`priv`, address by
  `id`; the UI's `scope: 'local'` made undeletable users, so scope is no longer sent), groups
  and tunables (`id` lookup via `api/modules/resolveId.ts`; `tunable`/`descr`), DNS host
  overrides (`ip: []`, `descr`), port forwards (`destination_port`, no `natreflection:
  'default'`), outbound NAT (`protocol: null` for any, `static_nat_port`), 1:1 NAT
  (`natreflection`), and the system DNS, DNS resolver, NTP and SSH settings objects (all
  different field names; `sshdkeyonly` is null/enabled/both).

Still open against the real API:
- Not testable on this VM: DHCP static mappings (the config's `lan` DHCP server has no `lan`
  interface; the API answers 500), cron jobs (needs `pfSense-pkg-Cron`), WireGuard (needs its
  package), certificates, interface updates (would change the network).
- VPN: IPsec phase 1/2 and OpenVPN server/client are mapped (`api/modules/vpn.ts`,
  `normalize*`/`toWire*`) and were exercised live (create, patch, delete, with a temporary CA and
  certificate): create needs `myid_type`/`peerid_type` (IPsec) and `dev_mode`/`dh_length`/
  `ecdh_curve` (OpenVPN), added as create defaults; AEAD ciphers take key length 128 (ICV), AES-CBC
  256; the real API has only `pre_shared_key`/`cert` auth, no MD5/3DES/Blowfish, no OpenVPN shared
  key mode, so the forms no longer offer them. WireGuard was mapped from the OpenAPI spec and
  confirmed live after installing `pfSense-pkg-WireGuard` through `POST /system/package`: tunnel `descr`/`listenport`/`privatekey`/
  `addresses[{address,mask}]`, peers tie to tunnels by interface name (`tun_wg0`).
- WireGuard UI: real X25519 public-key derivation (the old form showed a fake key), peer
  create/edit form, and "Add Client (QR)": generates the client key pair in the browser, creates
  the peer with only the public key (+ optional preshared key), applies, and shows the client
  config, a QR code for the mobile app and a `.conf` download. Verified live: the stored public key
  matches the private key in the generated config. The API never returns private or preshared keys
  (`hide_secrets`), so edit forms leave them blank = keep, and empty endpoint/port must be sent as
  `null`, not `''`.
- Firewall "advanced settings" in the API only has `aliasesresolveinterval` and
  `checkaliasesurlcert`; the UI form fields (max states, bogons...) have no endpoint.
- DNS forwarder settings have no write endpoint.
- Firewall aliases and schedules (incl. time ranges) are fully editable, mapped to the real API (`normalizeAlias`/`toWireAlias`, `normalizeSchedule`/`toWireSchedule` in `api/modules/firewall.ts`). Verified live on the lab VM (create/edit/delete through the UI). Quirks: ids are array indexes; `DELETE` must carry the id in the JSON body (`?id=` answers 500 on these models); a time range is either weekdays (`position`) or month/day dates, the API silently drops dates when `position` is set (the form blocks mixing); empty optional lists go out as `null`; schedule edits PATCH the whole `timerange` array (add/remove/replace all work; the per-range `time_range` endpoints are wrapped too but unused by the UI); only `host|network|port` alias types exist. Each write is followed by `POST /firewall/apply` (best effort). Demo mock and `docker/mock-api` are stateful for these endpoints.
- Dashboard Version panel: Platform is blank (`/system/version` has no platform field).
- `status/wireguard/tunnels` is 404 without the WireGuard package.

## API contract fixes (2026-12-24, branch `fix/dangerous-api-bugs`)

From a static audit of every call against the package source (2.11.1). Everything here is proven against the
demo store only; nothing in this section was run against the appliance.

Rules for new code that writes to the API:
- `id` is a list position, never `vpnid`, `ikeid`, `refid` or a row number of the UI. After a delete or a move
  the ids of other rows change: await the refetch before the next write (delete dialogs and drag rows do).
- Updates take the loaded object and send only what changed (`changedFields` in `src/api/wireDiff.ts`), so
  values the form cannot show stay as they are. An emptied field is sent as null, `''` or `any`.
- Reorder with PATCH `placement`. PUT on a list replaces every entry. A plural DELETE ignores filters it does
  not know, and then matches everything.
- The API ignores unknown fields and still answers "saved". `src/mocks/restStore.ts` therefore checks names,
  types, required fields and choices like the package does; the demo and `docker/mock-api` both use it (the
  second as a copy, compared by a test). Add a field there from the PHP model, not from the UI.

Fixed: OpenVPN/IPsec edit and delete by API id, no narrowed ciphers, CA picker, IKE mode, blank pre-shared key
kept; floating rules (interfaces kept, can be created); alias or address left blank is refused instead of `any`;
rule and port-forward reorder; every protocol, `from:to` ranges (`-` is converted); outbound mode Manual/Disabled,
`nat_port`, `target_subnet`; static IPv6, 6rd and other modes on interfaces, no spoofed MAC written; apply banners
for virtual IPs, interface deletes and static mappings; gateways down or degraded; killing states by address; SSH
login modes; DHCP leases, mappings and lease times; host overrides; certificate delete; typed numbers in VPN forms;
the firmware page no longer says "up to date" when it could not check. `bulkDeleteFirewallRules` is gone.

Left open from the audit:
- Status pages: OpenVPN, IPsec and WireGuard status are not mapped (always Unknown, or by position).
- Rules on VPN, group and `any` interfaces have no tab; the NAT dialogs offer a fixed interface list.
- Alias rename (API refuses), firewall advanced settings, cron field names, NTP `timeserver`/`type`, certificate import without a key,
  unknown user privileges, user e-mail/groups, certificate columns, tunables not applied,
  bridge STP switch without effect, NAT-T cannot be turned off.

Only the appliance can prove: turning on OpenVPN TLS on an existing server (key generation), creating OpenVPN and
IPsec entries from the forms, how a PPPoE WAN is reported, applying virtual IPs, `placement`, killing states by
address, and that an edit without a key keeps the pre-shared key.

Known risks: two administrators working at once can still shift list positions between load and save, and the
package itself rewrites an interface on PATCH, which can drop settings its model does not know (see "Interface saves
that lose settings" below).

## Live UI sweep (against the lab VM, dev server proxied to it)

Driven through the real UI, not API scripts (`VITE_DEV_PROXY_TARGET=https://<vm> npx vite`). Fixed in PRs #20 and the follow-up sweep:
new firewall rule form defaults + blank ports; blank optional NAT fields; outbound NAT default destination/target; 1:1 external-IP custom field;
blank DNS server rows; tunable/group edit payloads; DHCP save via per-interface PATCH; DNS forwarder settings 404 now a clear error;
monitoring page (gateways, traffic, syslog text logs, states) mapped to the real shapes; failed writes now toast the API message.

VLANs, bridges and virtual IPs now have add/edit/delete dialogs (`src/pages/interfaces/dialogs/`, `normalize*/toWire*` in `api/modules/interfaces.ts` and `nat.ts`, singular endpoints addressed by array index). Driven live on the lab VM: VLAN and IP-alias VIP create/edit/delete. Bridge create was not run live (single WAN; bridging it could cut the lab off), so its wire shape (`stp` = list of member interfaces) is from the API schema only. CARP VIP fields (vhid/advbase/advskew/password) are also untested live.

Works end to end: login, General Setup, users, groups, tunables, DNS host overrides, port forward, outbound + 1:1 NAT, firewall rule create, monitoring.

Parity gaps vs the stock GUI (not done):
- User privileges: simplified hardcoded tree, not pfSense's real privilege list.
- Dashboard Platform and Firmware build date/branch blank (API does not return them).
- DNS forwarder settings (API has only host overrides + apply).
- DHCP server: checked on VM 190 with v1.13.8 (interface disabled, so the daemon was not seen serving). The full
  settings form, an additional pool, a custom option and a static mapping with device options saved, applied and
  matched the stored config; the three extra entries were then deleted through the UI. A pool or static mapping
  cannot have empty lease times: the API stores 7200/86400, so the UI sends the server's times for blank ones
  (checked on the box with v1.13.9, also when an edit empties a time). DHCPv6 and relay are missing. Full gap list:
  `docs/PARITY.md`.
- Reboot button and DNS resolver domain overrides: checked on VM 190 with v1.13.10. An override was added, edited to
  use TLS, applied (seen in the unbound config) and deleted. The box rebooted from the button and served the UI again
  after about 84 s; the browser session survived the reboot.
- Certificates: checked on VM 190 with v1.13.12. Authority created and renewed, certificate generated, renewed and
  exported as PKCS#12 (opened with openssl), outside request signed, revocation list created, certificate revoked and
  restored, everything deleted. The REST API cannot generate an authority with any empty name field, so the form
  requires all five.
- Checked with v1.13.13: expiry dates and status show, and a signed outside request has no Export with Key button.
  The autofill hints on the certificate name fields did not stop one password manager extension from adding its icon
  to them.
- Checked with v1.13.14: Wake-on-LAN sends from TEST_LAN, the DHCP relay saves and reads back, and enabling it beside the
  DHCP server is refused with the reason shown. A running relay and the known-devices table (no leases) are untested.
- Backup and restore (`companion/`, our own REST API endpoints): on the box, backup works from the panel, plain,
  encrypted and by area, and a bad file is refused. A real restore has never been run.
- State kill, IPsec/OpenVPN dialogs, interface edit pages, settings pages were not exercised live.
- Disabled `uitest` user left on the lab VM (local users cannot be deleted via the API).

## On-box install (pfSense)

One command installs the UI on a pfSense box (see README "Installation on pfSense"):
`fetch -qo - https://github.com/dev-vinicius-andrade/pfsense-open-ui/releases/latest/download/install.sh | sh`.

Design: static files in `/usr/local/www/ui/`, served by pfSense's own nginx, so the UI is
same-origin with `/api/v2`. Chosen over a separate nginx port (the old `install.sh`: it edited
`/var/etc/nginx-webConfigurator.conf`, which pfSense regenerates, and a second port is not same-origin
with the API) and over a `pfSense-pkg-*` package (needs a hosted signed pkg repo). The installer never
touches nginx.
- Build knobs: `VITE_BASE_PATH` (vite `base`; release uses `./`) and `VITE_ROUTER=hash`
  (`src/router/router.tsx` uses `createHashRouter`, since nginx cannot be given an SPA fallback).
  `scripts/package-release.sh` (`npm run package`) builds both and writes `release/`.
- `.github/workflows/release.yml`: tag `v*` builds, runs tests, attaches tarball, `.sha256`, `install.sh`.
- Installer enables `JWTAuth` in the REST API settings through the package's PHP model (keeps existing
  methods), keeps a customised `config.toml` on upgrade, only deletes folders carrying its
  `.pfsense-open-ui` marker.
- **Login protection:** pfSense counts each 401 from the API as an attack and blocks the address (web page and SSH)
  after about three; on 2026-12-27 a page loaded with a dead session did that. `src/api/sessionGate.ts` now sends one
  request for a session not accepted in the last 30 s and holds the rest, and sends nothing once signed out. Checked
  with unit tests and a local stand-in box, not yet on the appliance.
- An upgrade removes the previous build's files. A tab opened before it reloads itself when a lazy file fails to
  load (`src/utils/reloadOnStaleChunk.ts`: at most once a minute, only while the server answers). Checked with two local
  builds, and on the box from v1.13.4 to v1.13.5 (2026-12-27); tabs running a build without this still need a manual reload.
- Verified on VM 190 (CE 2.9.2, API 2.11.1) with a tarball served from the dev machine: install (with
  JWTAuth turned off first), upgrade (config.toml kept), uninstall, `--dir` validation; in a browser:
  login, dashboard with live data, reload on a deep hash route. Also verified with the real
  one-liner against the published `v1.1.0` release (fresh install, JWTAuth enabled by the script,
  login in a browser). VM 190 is left with the UI installed at `https://10.50.0.70/ui/`.
- Test trick: `POST /api/v2/diagnostics/command_prompt` with `{"command": "..."}` runs a root shell
  command, so no SSH is needed for lab runs. The Browser pane refuses the self-signed cert; Playwright
  with `ignoreHTTPSErrors` (channel `msedge`) works.
- Not done: making `/` redirect to `/ui/` (would mean editing pfSense's own `index.php`), a real
  `pkg` package.

## Next steps (in order)

1. Map the VPN forms (IPsec, OpenVPN, WireGuard) to the real models and test them on an
   appliance with the needed packages; see "Real-appliance run".
2. Lint: nothing left that is a real bug; the 5 warnings are false positives.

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

## Health + layout defaults (v1.4 work)

- `src/health/` evaluates gateways, services, memory and disk into one verdict (`evaluateHealth`). CPU is intentionally not a rule: the real API reports ~100% on an idle box. The header chip (`HealthChip`) and the dashboard `health` panel both read it through `useSystemHealth` (same query keys as the panels, no extra requests).
- Saved layouts beat defaults, so new defaults never reached existing users. `src/layout/layoutDefaultsVersion.ts` holds a per-page defaults version; `LayoutBuilder` shows "Use new layout / Keep mine" when a saved layout is older. Bump the page's number when its default layout changes.
- Next (release 2, from the 2026-12-21 critique): labelled Customize entry, add-widget gallery, docked inspector with draft/undo, saved dashboards. Widget list in Settings > Dashboard still does not match the real panels (F6).

## Customisation release 2 (2026-12-21)

- CPU on the real API is derived from the 1-minute load average / `cpu_count` (the API's own `cpu_usage` reads ~100% idle). Not a health rule (spiky).
- Customize button (header), labelled edit toolbar (Arrange group, Add widget, Undo/Redo/Cancel/Done), docked inspector, edit sessions are drafts (`useEditHistory`, Ctrl+Z).
- Add-widget gallery (`AddPanelDrawer`): hidden/visible panels of the page, "Your widgets" (custom widgets) and "More panels" (every catalog panel, grouped by source page via `pageTitles.ts`); one search and category filter for all sections. Adding places a panel instance (`usePanelInstanceCommands().addInstance`, one undo step); instances show Remove in the panel chrome and "Remove this copy" in the inspector. Custom pages get Customize and an "Add your first widget" empty state; `LayoutBuilder` renders the edit toolbar and gallery on an empty page too.
- Views: named layouts per page (`layoutViews.ts`, Views menu above the canvas).
- Settings > Dashboard lists the real panels (`panelOrder.ts`); `dashboard.widgets` config key removed (old values still parse).
- VPN is route-backed tabs (/vpn/wireguard|openvpn|ipsec, page ids `vpn-<tab>`). NAT is NOT route-backed (one canvas for nat/*).
- Custom pages: user-chosen slug (/p/<slug>), optional placement under VPN or Firewall. Service tiles link to their page (`serviceRoutes.ts`).
- Sidebar rail icons centred; enterprise preset no longer offsets content twice (rail is `fixed`, content margin = collapsed width, hover overlays).

## Widget instances + persona starters (2026-12-21)

- **Instances:** `PageLayout.instances` holds extra panels on a page: custom widgets (`widget:<id>`) and copies of any built-in (`<pageId>:<panelId>`). Code: `src/layout/panelInstances.ts`, `pagePanels.ts`, `panelInstanceCommands.ts`, `PanelInstanceViews.tsx`. Add/remove are single undo steps. Gallery (`AddPanelDrawer`) has "Your widgets" and "More panels"; instances get Remove in panel chrome and inspector. Custom pages get Customize + "Add your first widget".
- **Page context:** panels that need a page-level provider (firewall rules, NAT) register it with `registerPanelContext(pageId, Provider)`; tab containers and instances wrap via `withSourceContext`. `core:tab-container` was never registered before (missing import) so tab-container pages were empty.
- **Starters:** `src/packs/starters/` (`specialist`, `homelab`, `junior`, contract in `types.ts`), Settings > Starters tab and a one-time first-login prompt (`pfsense-starter-prompt-v1`). Packs now carry `preferences` and `views`; `applyPack` returns a summary; `starterToToml` exports a starter as TOML. Replace removes ALL saved layouts and custom pages (the confirm says so); Reset does not undo a starter.
- Known: packs do not carry custom widgets (an imported `widget:` instance shows "Widget removed"); config.toml layouts drop `instances`; removing a panel leaves a gap (Auto arrange); `/system` maps to page id `settings` but registers `system`; tab-container instances cannot be edited.
- Light themes: header text now follows the theme (was white on light).

## Critique round 3 (2026-12-22)

- **Naming:** sidebar item `settings` (path /system) is labelled "System"; "UI Preferences" is this app's own settings. UI Preferences is a full-width page with a grouped section list (`?tab=<id>` still works) and a "How your settings work" help block. Navigation settings show labels with the id as caption.
- **System page:** General Setup is one form with one Save / Discard and an unsaved-changes guard (`UnsavedChangesGuard`). DNS switch labels were swapped against the API mapping: fixed.
- **Interfaces:** WAN/LAN delete disabled; cards show link state, media, in/out totals and gateway (options `showLinkDetails`, `showTraffic`, `showGateway`). A default-gateway-only interface is not protected (no data links them without a new call).
- **Dashboard:** bento default (health, `hero-stats` tiles with sparklines/thresholds, gateways + interfaces, services, details). Defaults version dashboard=3, firewall=2. Sparkline history is `src/lib/metricHistory.ts` (60 samples, ~30 min at the 30s poll). Stopped services sort first. No restart API exists.
- **Firewall rules:** one toolbar row (tabs + actions), full-width table with status text, empty state with Add Rule.
- **Shell:** keyboard shortcuts (`src/shortcuts/`: `?`, `/`, `e`, `Esc`, `g`+letter, `[`), gateways and interfaces stack on phones, drawer closed by default <900px, touch targets 40px below md, enterprise rail can be pinned open (`pfsense-sidebar-pinned`).
- **Fixed:** edit mode was ~2300px wide (percent widths counted as full width in `computeCanvasDimensions`).
- Known: panels still draw their own title bar (shared `PanelWrapper`); content-fit only grows (a table keeps its height until reload) and its rAF measuring needs a visible tab; `defaultLayout.visible:false` is ignored by `computeDefaultLayout`; per-section "reset to admin default" only exists for panel defaults.

## config.toml includes (2026-12-22)

- The admin base `config.toml` can pull in other TOML files: `include = ["config.d/pages.toml", ...]` (a string or a list; top-level, before the first table). Code: `src/config/includes.ts` (`resolveIncludes`, `mergeConfigLayers`, `resolveIncludePath`), used by `loadConfig()` in `src/config/loader.ts`. `configSchema` is unchanged; `include` is removed before validation. Demo builds still skip the fetch.
- Paths: relative to the including file, `.toml` only, segments `[A-Za-z0-9._-]`, no `..`, URL, absolute path or backslash; fetched as `${BASE_URL}<path>` (`cache: 'no-cache'`). Limits: 16 fetched includes (main not counted), 3 levels deep, 256 KiB per include; a cycle is skipped. Rejected paths are reported, never fetched.
- Merge: includes in listed order, then the including file on top (main wins). Tables deep-merge; arrays whose items all have an `id` merge by id (same id replaced whole, new ids appended); other arrays and scalars are replaced. `__proto__`/`constructor`/`prototype` keys are dropped. Generic: a new top-level section (e.g. `shortcuts`) needs no change here.
- Failures: missing (404, or an HTML body/`text/html`, i.e. an SPA or login fallback) and unreadable files are `missing`; non-TOML/oversize are `invalid`; rejected/cycle/limits are `skipped`. If the merged config fails `configSchema`, includes are dropped last-listed first until it validates, then the ones dropped along the way are given back one by one if it still validates. Children of a dropped include are `skipped`. If `config.toml` alone is invalid: defaults + `console.error` as before.
- `getConfigLoadReport()` (loader) holds the last report; UI Preferences > Config (TOML) shows it (`IncludedFilesList`, hidden when there are no includes).
- `install.sh` keeps `config.d/` across upgrades like `config.toml`; uninstall still deletes the whole folder (it now says so when `config.d/` exists). The docker nginx serves `/config.d/` with `try_files $uri =404` and no-store (the SPA fallback would otherwise answer 200 with `index.html`).
- Not verified: serving `/ui/config.d/*.toml` through the stock pfSense nginx on a real appliance (a missing file there may come back as an HTML page; the loader treats that as missing).

## Shell variants, concept layouts, widgets, keybinds (2026-12-22)

- **Concept starters** (`src/packs/starters/`): `wall`, `cockpit`, `ledger`, `pocket` (layouts only, built with `columnsLayout` for uneven columns) and `terminal`, `dock`, `paper`, `nightshift` (also change the shell: theme, font, corner radius, nav position). `StarterPersona` is a union of all ids; the first-login picker and Starters tab list them all.
- **Nav position:** `layout.navPosition` = `left | right | top | bottom` (desktop only; mobile keeps the drawer). `top` is a strip under the header (`TopNavBar`), `bottom` a floating dock (`BottomDock`), `right` mirrors the rail. Shared model in `components/layout/navModel.ts`. Control: UI Preferences > Layout.
- **Look:** `layout.fontFamily` = `sans | mono | serif | rounded` (system stacks; see Fonts below for the bundled ones); corner radius and shadow come from `layout.panelDefaults`. New schemes: `phosphor`, `paper` (light only), `synthwave`, `amber`. Packs carry `navPosition`, `fontFamily` and `panelDefaults` in `[preferences.layout]`.
- **Pack widgets:** a pack may carry `widgets` (custom widgets, max 20); `applyPack` adds them by id (same id updated, others kept) and layouts place them as `widget:<id>` instances. Shipped set: `src/packs/starters/widgets.ts` (config widgets). `ConfigWidgetRenderer` now turns a bare-array response into `value`/`count`/`items` (stat cards showed NaN).
- **Keybinds:** every shortcut is rebindable (`src/shortcuts/bindings.ts`, `shortcutDefinitions.ts`, `bindingsStore.ts`; editor in UI Preferences > Keyboard shortcuts). User changes live in `pfsense-shortcuts-bindings`; the admin base comes from `[shortcuts.bindings]` in config.toml (or an include), empty string = unbound. Order: defaults < config.toml < user.
- Known: packs/exports still do not carry shortcuts; the Ctrl+K hint in the top bar and search placeholder is hard-coded; a widget placed by a pack is not removed when another pack replaces it (widgets are only added).

## Starship starters and panel shapes (2026-12-22)

- Starters `bridge` (peach/lavender, rounded font, elbow panels, menu renamed to ship systems, Tactical page), `reactor` (cyan on navy, hex panels, three gauge widgets, Engineering deck tab page, right rail) and `hangar` (light, tab-cut panels, counter strip, top bar). New schemes `bridge`, `reactor`, `hangar`. Ship-named widgets live in `SHIP_WIDGETS` (`src/packs/starters/widgets.ts`).
- `layout.panelShape` (`rounded|chamfer|hex|tab|slant|elbow|leaf`): global panel outline. Cut shapes use `clip-path` plus a thin glow in place of the clipped border; elbow and leaf are uneven radii. Rendered in `PanelWrapper` via `src/layout/panelShape.ts`; set in UI Preferences > Theme or by a pack (`preferences.layout.panelShape`).
- Fix: `App.tsx` now passes `layout.panelDefaults` to `getTheme`, so global corner radius and shadow depth actually apply (before, starters that set them had no visible effect).
- Limits: shapes apply to every panel, no per-panel shape; the clipped edge glow uses the primary colour; applying a starter keeps menu labels from an earlier one unless it sets its own.

- Wilder shapes added to `layout.panelShape`: `arrow` (pointed right edge), `ticket` and `scoop` (round bites via an intersected radial-gradient mask), `canopy` (raised bump on the top edge), `steps` (stepped corners). Shapes that cut into an edge pad content (`topInset`, `rightInset`). Terminal uses steps, Paper ticket, Night shift scoop, Cockpit canopy. Not covered: per-panel shapes, shapes that follow the header height of custom panel titles.

## Backdrops

- `layout.backdrop` (a built-in scene id or `custom:<id>`, unset = none; see "More scenes and user-defined scenes") draws a scene behind the whole app, seen in the margins and between panels. Code: `src/scenes/backdrop/` (`AppBackdrop` plus one drawer per scene, SVG tiles in `tiles.ts`, colours in `scenePalette.ts`). Set in UI Preferences > Theme > Background scene (`BackdropControl`, tiles with previews, Reset to default) or by a pack (`preferences.layout.backdrop`).
- `AppShell` mounts it; with a backdrop set the shell root and `main` turn transparent, `body` gets `data-backdrop=<scene>` (transparent via `GlobalStyles`) and `html` keeps the theme background so overscroll never shows white. Unset, nothing changes. The floating (relaxed) sidebar goes to 0.9 alpha over a backdrop; top bar, nav strip and dock stay opaque.
- Each scene has a dark and a light variant (theme mode). `resolveScenePalette` keeps the theme's `text.primary`/`text.secondary` at 4.5:1 on every area of the scene: overlays (glow, vignette, wallpaper) fade first, then the base colour blends towards `background.default`. All built-in schemes are tested; default-teal gets every scene at full strength. Weak-text schemes (solarized-dark, one-dark-pro, catppuccin-latte) get fainter overlays.
- Motion: transform/opacity only (stars drift one tile per loop, nebulae wander, lamps and light pool breathe), all off under `prefers-reduced-motion`. No images, fonts or fetches.
- Not verified: frame rate (the browser pane throttled the tab to 1 fps during the check). Not covered: per-page backdrops; the sign-in screen art is separate (`login.scene`).

## Sign-in scenes and branding

- `[login]` (`scene`, `title`, `subtitle`, `usernameLabel`, `passwordLabel`, `buttonLabel`, `crawl`) and `[brand] name` drive the sign-in screen; `src/scenes/loginText.ts` resolves defaults (blank = unset; title falls back to the brand name, then "pfSense UI"; button stays "Sign In" on every scene). With no scene `LoginPage` renders the old card unchanged.
- Code: `src/scenes/login/`. `LoginScene` (`scene`, `crawl`, `children`) draws the screen and places the form; `LoginForm` (`variant`, `text`, `onSubmit`, `preview`) owns the state and picks a look per variant. Each scene form wraps itself in a dark MUI theme from `useSceneTheme` (fixed artwork colours, app font kept), so fields stay readable whatever the app theme.
- Scenes: `starfield` (3 drifting star layers, nebula, 45 s 3D text crawl, chamfered card with a clip-path outline), `purple-door` (door, frame strip, hinges, deadbolt, peephole, SVG gold frame, brass doorbell submit with its label underneath), `pub` (wainscot, chair rail, two pendant lamps and glow, flickering neon title sign, red leather booth card). All animation is off under `prefers-reduced-motion`; text contrast (computed from the colours) is 4.88:1 or more.
- Brand: `useBrandName` / `useBrandDocumentTitle` (`src/hooks/useBrand.ts`); sidebar and header show the name, `ThemedApp` sets `document.title`. The header keeps a trailing build tag of `VITE_APP_TITLE` (" (Dev)") after a custom name (`resolveHeaderTitle`).
- UI Preferences > Branding & login (`BrandingLoginTab`, section id `branding`): app name, scene, text, crawl (starfield only), reset to the admin value per group, full-screen preview (form does not sign in; Escape or Close).
- Not done: a pause control for the crawl (it only stops under reduced motion). Reduced motion was checked by applying the media rules by hand in the browser, not with an OS setting.

## Fonts

- `layout.fontFamily` = the four system stacks, six bundled fonts (`inter`, `atkinson-hyperlegible`, `space-grotesk`, `jetbrains-mono`, `fira-code`, `hack`) or `custom` (uploaded). Schemas: `systemFontSchema`, `bundledFontSchema`, `sharedFontSchema` (what a pack may carry), `fontFamilySchema`.
- Files: `public/fonts/<font>/` with `LICENSE.txt`, plus `SOURCES.md` (source, version, licence, SHA-256). They are plain static files, so the release tarball and stock nginx need no change. Rebuilt by `scripts/fonts/build-fonts.py` (pinned downloads, same output each run). Reading fonts are the @fontsource files unmodified; Nerd Fonts are cut to Latin, arrows and box drawing. The icons ship once (`nerd-symbols/`, two files) and are shared by the three Nerd Fonts. Font Awesome Extension icons (U+E200-E2A9) are left out: no licence file upstream.
- Loading: `src/theme/fonts/`. `useAppFont` (in `ThemedApp`) registers the chosen font with the FontFace API; the browser fetches a file only when text needs it (`unicodeRange`, `display: swap`). The picker registers all of them when its menu opens. CSS family names start with `pfui-`, so they never hide an installed font.
- Upload: `userFontStore.ts` checks size and leading bytes, lets the browser decode the file, then saves it to IndexedDB (`pfsense-ui-fonts`). One font at a time; bold is synthesised from the same file. A `custom` value in a browser without the font shows the default stack, and the picker says so.
- Checked in Edge with the packed on-box build under `/ui/` and the demo build under `/pfsense-open-ui/`: no font request by default, only the chosen font's files after choosing, icons drawn, upload survives a reload, no third-party request. Not verified: a real pfSense appliance, Firefox, Safari.
- Not covered: places that ask for `monospace` directly (MAC addresses, logs, code fields) and the terminal keep their own fonts; Cyrillic, Greek and Vietnamese use the device's fonts.

## Custom panel shapes

- Every shape, built in or custom, is data: a style and size per corner, a style, depth, width and count per edge. Schema and limits: `src/config/panelShapeSchema.ts`. `src/layout/shapeGeometry.ts` turns the data into one `clip-path: polygon()` in px-from-edge terms (round-only shapes stay plain `border-radius`, so they keep their border) and works out the insets. `BUILT_IN_SHAPES` is in `src/layout/panelShape.ts`. The old per-shape CSS and the ticket/scoop masks are gone.
- New built-ins: `pill`, `octagon`, `bevel`, `stamp`, `notch`, `bracket`, `castle`, `wave`, `shield`.
- `layout.panelShape` is a built-in name or `custom:<id>` from top-level `customShapes`. A missing id draws as rounded; any other unknown name is still refused.
- Insets: header left/right and card top, plus a margin around the body's scroll area (outside it, so scrolled content never slides under a cut). The body margin uses up the panel's own padding first. This also fixed clipping in older shapes: body text at the bottom corners and at ticket's bites, and content along slant's sides (slant panels now give up 24px on each side).
- Limits that keep this true: corners up to 30px (above the 36px header line). The outline is tested not to fold over itself down to 100x60.
- Store: `saveCustomShape`, `removeCustomShape` (panels using it go back to the admin shape). Packs: `customShapes` (max 10), added by id in merge and in replace, like widgets; `exportPack({ includeShapes })`.
- UI: `PanelShapeControl` (tile grid and list), `PanelShapeEditorDialog`, `PanelShapePreview`. Packs tab has a switch to export shapes, also without any page.
- Known: a user's `customShapes` list replaces the admin's list as a whole (as for custom themes), so shapes an admin adds later do not reach a user who has made their own. Wave, stamp and castle have a fixed count, so their parts spread out on wide panels. No per-panel shapes.

## More scenes and user-defined scenes (2026-12-22)

- Five more built-in scenes, each for the app (dark and light) and the sign-in screen: `skyline`, `neon-grid`, `rain`, `aurora`, `circuit`. Colours in `src/scenes/backdrop/artRecipes.ts`, SVG tiles in `art.ts`, drawers in `ArtBackdrops.tsx`. On the sign-in screen they use stronger colours (`SIGN_IN_ART`) with the form on a frosted card (`login/art/ArtScene.tsx`); `login.accent` recolours the lit parts.
- User-defined scenes are data: top-level `scenes` (`[[scenes]]` with `[[scenes.layers]]`), schema and limits in `src/config/sceneSchema.ts` (`solid | gradient | pattern | particles | image`, hex colours, bounded numbers, 8 layers, 24 scenes, one picture per scene of 300,000 characters, 1,200,000 for all pictures). They are referenced as `custom:<id>` in `layout.backdrop` and `login.scene`. `resolveScene` / `useScene` turn a reference into a scene; an unknown one is none (opaque shell, plain sign-in page).
- Drawing: `src/scenes/custom/`. `paintForApp` flips the lightness of a scene made for the other theme mode, then fades it: it tracks the darkest and lightest colour any spot can have, channel by channel, and keeps `text.primary`/`text.secondary` at 4.5:1 on both. Thin patterns and particles count for 35% of their opacity; a picture counts as anything from black to white, so pictures end up faint behind the app. `paintForSignIn` draws as authored; `guardedCardAlpha` makes the card solid enough for its text over black and over white.
- UI: `ScenesTab` (UI Preferences > Scenes: create from a starting point, edit, duplicate, delete, download, use as background / sign-in) and `SceneEditorDialog` (live preview of both surfaces). `ScenePicker` is the shared tile grid (native radio buttons) for Theme and Branding & login. `trySaveScene` puts the config back when the browser has no room left.
- Packs: `[[scenes]]`. Merge and Replace both add scenes and update the same id, and never remove yours (as for widgets); a scene over the limits is left out. Export includes the scenes its preferences use. The import preview names the site a picture is loaded from.
- Motion: tiles slide by one tile (`DriftLayer`), transform/opacity only, off under `prefers-reduced-motion` (checked in Chrome with reduced motion emulated).
- Known limits: editing one scene from `config.toml` saves the whole list as a user override, so later changes to that list in the file no longer show for that user; versions before this one refuse a pack that uses the new scene ids. Frame rate was not measured.

## Starters live in Gallery

UI Preferences > Gallery shows the built-in starters (`StartersTab`, works offline) above the community packs; a failed download only affects the community part. The Starters section is gone; `?tab=starters` still opens Gallery (`LEGACY_SETTINGS_SECTIONS`). Older notes that mention a Starters tab mean this.

## Gateways, gateway groups and static routes (2026-12-25)

`/system/routing` (System > Routing, page id `routing`) creates, edits and deletes gateways, gateway groups and
static routes and offers to apply them. Code: `src/api/modules/routing.ts`, `src/pages/system/routing/`, `src/pages/system/panels/RoutingGatewaysPanel.tsx`,
`StaticRoutesPanel.tsx` and `GatewayGroupsPanel.tsx`. Field names, limits and refusals come from the package source (2.11.1: `RoutingGateway`,
`RoutingGatewayGroup`, `RoutingGatewayGroupPriority`, `StaticRoute`, `RoutingApply`). Tested against the demo store only; not run on the appliance yet.

- `/routing/gateways` lists only gateways saved in the configuration. The dynamic ones (`WAN_DHCP`) are in `/status/gateways`
  only, cannot be edited, and the API refuses them for a static route.
- A gateway needs an interface that has an address of its family, and its name cannot change. It cannot be disabled while an
  enabled route or a group uses it, and not be deleted (409) while a route or firewall rule names it. A route through a
  disabled gateway has to be disabled too.
- `POST /routing/apply` answers before the work is done, and the background job then clears the pending mark, also for a
  change saved meanwhile. `applyRoutingChanges` therefore waits until `GET /routing/apply` says `applied: true`.
- The API accepts two routes to the same network; so does the UI.
- Gateway groups: `trigger` is one of `down`, `downloss`, `downlatency`, `downlosslatency`; `priorities` (at least one)
  holds `gateway`, `tier` 1-5 and `virtual_ip`, and an update replaces the whole list. The API accepts mixed address
  families in a new group but not in an update; the form refuses both. It deletes a gateway that is still in a group
  without a word; the group form then shows that member as gone.
- A member's virtual IP cannot be chosen: read from the source (not tried on a box), `RoutingGatewayGroupPriority::to_internal()`
  runs twice per save and stores `_vip_vip<uniqid>`, which pfSense does not find. The form warns when a group uses one.
  pfSense's "Keep Failover States" of a group is not in the API.
- Not done: choosing the default gateway (`/routing/gateway/default`).
- Live test: `e2e-live/suites/routing.mjs` makes a disabled gateway `uitest_gw` (192.0.2.1), a disabled route
  `uitest_route` (198.51.100.0/24) and a group `uitest_group` with only that gateway. The box needs a build with this page.

## Live test sweep (2026-12-25) — state at hand-off

Status: `main` (at or after `698ff33`) holds everything below and is pushed. A full `npm run test:live` on that code against the lab box (pfSense CE 2.9.2, WAN only, no LAN) gave 114 passed, 0 failed, 9 not in the UI, 12 skipped, and the box was clean afterwards (0 `uitest_` entries in `config.xml`). The slowest step was 17.3 s. An earlier full run (before the fixes) gave 105 passed, 5 failed, with steps up to 75 s.

### What was fixed (all on `main`)

- `01b2a03` The rule form and rule table took `?iface=` from the URL unchecked, so `?iface=lan` on a WAN-only box posted an interface the API refuses (400). `resolveActiveInterfaceTab` (`src/pages/firewall/activeInterfaceTab.ts`) now falls back to the first real interface. #50 (`3abcb40`) fixed the same thing in the dialog only; the resolver also covers the table.
- `9dc4c20` Create/edit dialogs stayed open and said nothing when the API refused a save, because the only error path was a toast outside the dialog. `MutationErrorAlert` and `describeMutationError` (`src/components/shared/`) now show the API's reason inside the dialog, and a "Package not installed" notice for `requires the '<pkg>' package` answers. Wired into cron, IPsec, firewall rule, OpenVPN, WireGuard, tunables, users/groups and certificate import. A failed save now shows the toast and the inline alert; dropping the toast for dialogs is an open UX choice.
- `8c49d54` `usePolling` used `setInterval` with no first call, so monitoring panels showed "Loading..." for the whole first interval, and slow answers let polls pile up (about 10 requests in flight after one stall). It now calls on mount and schedules the next call only after the previous one finishes. The state table asks for its size in parallel with the page.
- `4be761f` Services queries no longer retry 4xx answers (`retryUnlessClientError`), and the DHCP, DNS resolver and DNS forwarder tabs skip fetching hidden tables.
- `6151a04` (floating and plain rule steps use the interfaces the box has; the stored check is built from what was chosen) and `e708245` (IPsec lifetime step sets 86400, because the form never sends `rekey_time` and the API keeps the one chosen at create time, which is above 3600) are test-side fixes in `e2e-live/`.
- Also fixed independently on `main` by #50 and not duplicated here: skipping cron steps when `pfSense-pkg-Cron` is missing, and not expecting an apply prompt after a virtual IP delete (the REST API brings the VIP down at once; read from the API source, now confirmed by the passing run).

### Not verified, and why

- `test:live` drives the UI deployed on the box (`https://<box>/ui/`), not the working tree. The `src/` changes above (`01b2a03`, `9dc4c20`, `8c49d54`, `4be761f`) are covered by unit tests only. To test them live, build this branch and deploy it to the box (see "On-box install"), then rerun. Deploying changes the firewall's `/ui/`, so it needs the owner's OK.
- Run 4 only exercised the build that was on the box at the time, so a clean result there says nothing about the new `src/` code.

### Things to know when running the live test

- The lab box stops answering API requests for about 10 s roughly once a minute (60 to 75 s apart). It made GRE page, certificate delete and DNS host override steps look slow in the first run. The cause on the box is unknown; `top` on the box during a stall would show it.
- If the box's `/ui/` build is replaced while a run is going, lazy chunks return 404 (`Failed to fetch dynamically imported module ...`) and steps fail. That is a redeploy, not an app bug; rerun.
- Tooling on this machine: the live test needs Node 20 or newer; vitest and `npm run test:live:unit` need Node 22 (vitest crashes on Node 20, and the `node --test` glob is not expanded there); `oxlint` crashes on this CPU ("Illegal instruction"), so lint was not run. Run tools through `npx --yes -p node@22 -- <cmd>`.
- The live test needs an interactive terminal. Under automation it ran as `(sleep 5; echo y; sleep 5400) | script -qec "npx --yes -p node@20 -- npm run test:live -- --headless" /dev/null`. Sign-in comes from `e2e-live/.env.local`; SSH access as `admin` must already trust the box's host key.
- A full run takes about 30 minutes. `--only firewall,interfaces,services,vpn` runs a subset.

### Open items

- Deploy this `main` to the lab box and rerun `test:live` to cover the `src/` changes.
- The demo mock (`src/mocks/restStore.ts`) and `docker/mock-api` still mark a virtual IP delete as pending apply, which does not match the real box (tests in `src/mocks/__tests__/restStore.test.ts` and `src/pages/interfaces/__tests__/pendingChanges.test.tsx` assert that behaviour).
- Decide whether dialogs should drop the global error toast now that they show the reason inline.
- Run lint on a machine where `oxlint` works; `npm audit` reported 3 vulnerabilities (1 critical) after `npm install` that nobody has looked at.
- Two old agent branches, `worktree-agent-a008c53dede0296be` (panel catalog) and `worktree-agent-a993c8b83c6e48f41` (Tab Container), are unmerged and conflict with `main`; most of the Tab Container work is already there. Their worktree folders are gone, so `git worktree prune` clears the stale entries.
- The 3 vitest timeouts seen under load in an earlier full run (`customPageWidgets`, `scenesTab`, and one new test since fixed) were not investigated; the last full run passed (1446 tests).

## IPsec phase 2 create and edit (2026-12-25)

- VPN > IPsec has "Add Phase 2" and an edit button (`src/pages/vpn/IpsecPhase2Form.tsx`; option lists shared with phase 1 in `ipsecOptions.ts`). Changes go live through the existing apply banner (`POST /vpn/ipsec/apply`). Field rules were read from the REST API package source 2.11.1 (`IPsecPhase2`, `IPsecPhase2Encryption`) and pfSense's `ipsec.inc`.
- Rules worth knowing: `ikeid` is the phase 1's `ikeid`, not its `id`; there is no IPv6 transport mode; local and remote fields do not exist in transport mode, ciphers do not exist for AH; the hash is `hmac_<name>` except `aesxcbc`, and is required even with GCM (the stock GUI stores none, so an edit adds one); `keylen` does not exist for ChaCha20.
- `rekey_time` (default 3240) must be below `lifetime` (default 3600), like in phase 1. `fitTimers` lowers it with the lifetime. The API checks it on every PATCH, so an entry the stock GUI saved with a short lifetime and no rekey time gets one on its first edit.
- The form edits the first cipher and hash of each list and keeps the others. Not in the form, and left as stored: NAT/BINAT, ping host, keepalive, key lengths, rekey and random time.
- A PATCH of an entry without NAT/BINAT makes the API store `natlocalid_type` as `''` (`SpecialNetworkField::_to_internal` turns null into `''`, and `Model::merge_config` writes it; a POST leaves null out), and the next PATCH then fails with "cannot be empty". `updateIpsecPhase2` reads the entry first and sends null for a stored `''`, which leaves NAT off; NAT that is set is never sent. The same happens to the network types of a transport entry, which only the form has to ignore. The mock stores do the same (`nullAsBlank: 'patch'`).
- `e2e-live` creates, edits and deletes a disabled phase 2 under its disabled test phase 1; the guard refuses any other parent. The first run on the appliance found the NAT problem above; the fix has not been run there yet.
- The API has no reference check from phase 1 to phase 2, so deleting a phase 1 leaves its phase 2 entries behind (the UI does not warn).

## OpenVPN clients: create and edit (2026-12-25)

`OpenVpnClientForm` next to the server form (choices shared in `openVpnOptions.ts`). Rules from the package source (`Models/OpenVPNClient.inc`, 2.11.1), not run against the appliance:
- Every write takes effect at once (`always_apply`); there is no apply endpoint. `mode` can only be `p2p_tls`, so the form does not ask. There is no shared key mode.
- The API does not hide a client's `tls` key (it does hide `auth_pass` and `proxy_passwd`). `normalizeOpenVpnClient` drops it, also from the answers to POST and PATCH. Clients have no `use_tls`: a key means on, `tls: null` means off, and the API makes no key itself.
- A PATCH checks the whole stored object again. pfSense stores `''` for "not set" (and the API does for a missing `tls`), which the API then refuses with "cannot be empty". `updateOpenVpnClient` sends null for those fields (`blank_fields`). An empty stored password with a user name set is hidden, so null is never sent for it (it could erase a real one): when the API refuses, the dialog asks for the password.
- Not in the form, and left alone by an edit: proxy, remote networks, IPv6 tunnel network, local port, compression, topology, custom options, tap mode.
- The demo store now has the client's real fields and refuses unknown CAs, certificates and interfaces, for clients only.

Live test: the OpenVPN server steps were skipped because their first step found no certificate authority (or certificate) to choose; with nothing failed, that is the only way the suite gets there. A new box has no authority, and the UI cannot make one. The VPN suite now creates `uitest_ca` through the API (no private key, not trusted by the box, past the write guard) and deletes it after the server and client steps. Not run against the box yet.

## Objects saved by the pfSense web interface (2026-12-25)

A PATCH checks the whole stored object, and the stock GUI stores `''` where the API wants null. `api/blankStored.ts` has the two answers; read from the package and pfSense sources, not run against the appliance.
- Correct it (`clearBlanks`), for fields that take null: outbound NAT `source_port`, `poolopts`, `destination_port`, and the OpenVPN client fields above.
- Say what to do (`adviseOnBlank`), for fields that need a value the UI does not have: OpenVPN client `auth_pass`, OpenVPN server `serverbridge_dhcp_start`/`_end`, IPsec phase 1 `myid_data`/`peerid_data` (ASN.1 or automatic identifier left blank). No filler value keeps the generated configuration the same.
- Still refused with the API's own text: an outbound mapping with pool option `source-hash` and no hash key.

## Signing requests and packages (2026-12-25)

Read from the package source (2.11.1: `CertificateSigningRequest`, `Certificate`, `Package`, `AvailablePackage`) and pfSense's `pkg-utils.inc`; not run against the appliance.

- System > Certificates > "Create CSR" (`CsrDialogs.tsx`, `csrForm.ts`) sends `POST /system/certificate/signing_request` and shows the request to copy. The entry lands in `/system/certificates` with a `csr` and no `crt` ("Not Signed", with "View Request"). The firewall makes the key and keeps it. The API returns `prv` when "expose sensitive fields" is on, so `api/modules/system.ts` drops it before it reaches the query cache.
- The API does not add the common name to the DNS names (the stock GUI does; the form says so) and refuses wildcards there. Not done: uploading the signed certificate (`PATCH /system/certificate` with `crt`), e-mail and URI names. Unsigned entries can be picked in the VPN forms.
- System > Packages has the tabs Installed and Available (`PackagesTab.tsx`, `PackageActionDialog.tsx`). The API has no category or maintainer, so those columns and the "Show Category Column" setting are gone; the installed version was never shown before.
- `POST /system/package` and `DELETE /system/packages?name=` answer when the package manager is done, and answer "ok" when it failed. `installPackage` and `removePackage` therefore look at the installed list afterwards. A 502/503/504 or a broken connection (`docker/pfsense` gives up after 60 s) is reported as "may still be running".
- The API would remove `pfSense-pkg-RESTAPI` without a question. The button is disabled and `removePackage` refuses. The stock `get_pkg_info` skips packages from other repositories, so a box may not list it at all.
- Live test: makes and deletes `uitest_csr`, and opens and cancels the install question. The write guard refuses every write below `/system/package`, whatever the name.

## LAGGs, GRE tunnels and interface groups (2026-12-25)

All three can be listed, created, edited and deleted (`src/pages/interfaces/dialogs/`, checks in `interfaceForms.ts`). Rules come from the REST API package source, tag v2.11.1 (`InterfaceLAGG`, `InterfaceGRE`, `InterfaceGroup`), and the stock GUI pages. Not run on the appliance.

- The endpoints are `/interface/lagg(s)`, `/interface/gre(s)` and `/interface/group(s)`. Every write is live at once; there is nothing to apply. Ids are list positions.
- **The API takes any existing port for a LAGG, also WAN's.** The form offers only physical ports that are not assigned and not in another LAGG.
- `/interface/available_interfaces` names the port `if`. The UI read `port`, so unassigned ports never showed; the VLAN parent list has them now too.
- **GRE:** the stock GUI stores `''` for an address family that is not used. The API then refuses every change until it is sent as `null`, so an edit always sends it. A parent without an address of the remote's family gives a tunnel that is saved but has no device; the form refuses it.
- **Groups:** the name cannot be changed. The API does not check for a digit at the start or end or for an alias with the same name; the form does, like the stock GUI. By the pfSense master source, a group named all in capitals can be created but then never edited through the API; not confirmed on 2.9.2.
- **Live test:** the group step uses no members, so it runs on a WAN-only box. The LAGG step needs a port that carries nothing and the GRE step an interface with an address besides WAN and LAN; without one they skip. The guard refuses the same things.

## Interface assignment (2026-12-25)

`/interfaces/new` assigns a free port or VLAN (`createInterface`, `POST /interface`); delete uses `DELETE /interface?id=`. Read from the package source on the box (2.11.1) and `filter.inc`.

**Run on VM 190 (2026-12-26, v1.13.2):** a second, disconnected NIC (`net1`, Proxmox snapshot `pre_assign_test` taken first) was assigned as `lan` "TEST_LAN", switched off, with static IPv4 and IPv6. After Apply the anti-lockout rule left WAN and the existing `lab allow all` rule kept access.

- The firewall names the new interface: `lan` when there is none, else `optN`. It starts switched off.
- **Lockout hazard:** pfSense counts every assigned interface, switched off ones too. With a second one it no longer puts the anti-lockout rule on WAN. On a WAN-only box the form warns and asks first, and the live suite skips the step there.
- "Track Interface" is not offered for a new interface (see the open point below).
- Live test: needs a box with two or more interfaces and a spare port.
- **Leftover DHCP settings:** VM 190 had `dhcpd/lan` and `dhcpdv6/lan` enabled with no LAN assigned (origin unknown), and the API then refuses a new `lan` unless IPv4 and IPv6 are static. Deleting LAN on the stock assignment page removes both (seen 2026-12-27), so the refusal notice has unit tests only. It has no DHCPv6 server model, so the UI cannot switch them off; the form explains the refusal and links to the stock assignment page. The live assign step creates an interface with no address and would fail on such a box.
- Applying runs in the background on pfSense. `useApplyChanges` waits for `applied` (`api/applyStatus.ts`) before it refreshes, else the pending banner stayed until a reload.

## Interface saves that lose settings (2026-12-25)

Read from the package source, tag v2.11.1 (`NetworkInterface.inc`, `Core/Model.inc`, `Core/Field.inc`), and the pfSense master source; not run on the appliance. Any `PATCH /interface`, whatever it holds, writes the whole interface again:

- `update_strategy = 'replace'`: settings that are not in the model are gone. `typev4` and `typev6` are worked out after all fields are read, so on/off fields that depend on them load as null, are written as "off", and the options behind them are dropped. GET shows null for these switches too, so the UI cannot send them back.
- **Certain loss, save refused** (`settingsLostOnSave` in `api/modules/interfaces.ts`, message and disabled Save on the page): advanced DHCP client options (their values are in GET, their switch is not), the IPv6 prefix ID of a "Track Interface" (pfSense uses `track6-prefix-id`, the package `track6-prefix-id--hex`; without the first the interface gets no prefix), wireless settings, PPP links (no form at all, as before).
- **Cannot be seen, asks first:** DHCP6 ("Request only an IPv6 prefix", prefix hint, no wait for RA, VLAN priority, advanced and override options) and the DHCP VLAN priority on a VLAN.
- Changing the address type is not refused: the stock GUI drops the old type's settings too.
- **Not covered:** the advanced DHCP switch turned on with every option blank. The API shows no trace of it.
- **Open:** choosing "Track Interface" in the UI writes only `track6-prefix-id--hex`, so pfSense gives that interface no prefix until it is saved in the stock GUI.
- Not affected: spoofed MAC, MTU, MSS, media, static addresses and gateways, DHCP hostname, alias and rejected servers, 6rd, the DHCPv6 prefix size. The package takes an MTU from 1280 to 8192 only, so an interface with jumbo frames of 9000 cannot be saved at all (400, nothing is lost).
- `src/mocks/restStore.ts` and its copy do the same (`replaces`, `unreadable`); `stored()` shows what the API hides.

## Parity wave one (2026-12-28, PRs #86 to #99)

Built in parallel: diagnostics tools, NAT and firewall rule fields, DNS forwarder and users fixes, DHCPv6 and router
advertisements, System > Advanced, traffic shaper, limiters, NPt and certificate editing, system recovery (history,
Auto Config Backup, factory reset), SNMP, UPnP, IGMP, PPPoE server and NTP, dynamic DNS, VPN and status pages,
routing, DNS, ARP and pf tables. Open items are in `docs/PARITY.md`.

- **Nothing new has run on a firewall.** All companion classes construct on the lab box from a temporary folder (79,
  every endpoint `page-all`, which GraphQL also uses), but no endpoint was installed or called. Not released.
- A field with a reserved name (`reverse`) passed `php -l` and would have made the installer remove every endpoint
  (fixed in #99). Run the class-load check after adding PHP; `companionFiles.test.ts` guards names.
- Every `companion/Models/*.inc` must be a class named after the file: the package instantiates them all. Shared code
  goes in a `.php` file.
- The full test suite can hit 5 s timeouts when the machine is loaded; rerun the file alone.
- Check on the box after installing, in this order: the installer builds all endpoints and the REST API still answers;
  every new page loads without writing; then writes, each compared with the stock page and the configuration history.
  Factory reset only on a disposable VM with a snapshot. Also: whether the REST API drops `ldap_caref`, and whether
  deleting one history revision deletes only that one.

## Parity wave two (2026-12-28, PRs #101 to #107)

Built in parallel: BIND, FreeRADIUS, ACME and HAProxy package pages (#101, #102), PPPs, QinQ, GIF and wireless (#103),
captive portal (#104), system update, patches, setup wizard, monitoring history and status pages (#105), OpenVPN, IPsec
and the IPsec mobile tunnel (#106), interface client options, General Setup extras and user manager settings (#107).
Open items are in `docs/PARITY.md`.

- **None of it ran on a firewall.** All companion classes construct on the lab box from a temporary folder (115,
  `problems=0`), but no endpoint was installed or called; the package pages were not tried with the packages installed.
  #105 alone had the read paths and the graph fetch of its models run there. Not released.
- Fixed while merging: ACME and HAProxy secrets are dropped from responses; saving interface options removed stored
  on/off settings (kept as empty values); the wireless status model is now `PfOpenUIWirelessStatus` (two PRs had used
  `PfOpenUIWireless`).
- The typed `UPGRADE` confirmation exists in the UI only. The upgrade goes through the REST API's `POST /system/update`,
  which asks for nothing.

Check on the box, after the wave one checks (installer builds all endpoints, pages load without writing), then writes,
each compared with the stock page and the configuration history:

- Packages: install BIND, FreeRADIUS, ACME and HAProxy and use each page; confirm no password, key or token comes back,
  and that editing with a secret left empty keeps it.
- Interfaces: save one PPP, QinQ, GIF and wireless clone; wireless settings stay pending until Apply.
- Captive portal: on a disposable zone, pages, files, vouchers and CSV export, disconnect a session, HA sync.
- System: update check, a patch, the setup wizard and an upgrade on a disposable VM with a snapshot; save a graph view.
- VPN: save an OpenVPN server and client and an IPsec phase 1 and 2, then a mobile tunnel and connect a client.
- Interfaces and users: save a DHCP and a DHCPv6 interface that has switches set and compare `config.xml`; 6rd, General
  Setup DNS, User Manager settings and the LDAP test.

### v1.14.0 on the box (2026-12-29)

v1.14.0 installs the UI but **none of our endpoints**: five models used `PfOpenUIIfTypesTrait` without requiring its
`.php` file, so the installer removed them all. Fixed in #109 and verified on the lab box with a local build
(`v1.14.1-rc1`, 58 endpoints, `config.xml` unchanged). Check new companion files by loading each class in its own PHP
process with only `*.inc` autoloaded; preloading the `.php` files hides this. Pages are still unchecked.

### Write checks on the box (2026-12-29, v1.14.2)

Saved and compared with `config.xml`: GIF (create, edit, delete), QinQ (create, delete), captive portal zone and MAC
entry, custom patch (not applied), General Setup, User Manager settings, IPsec advanced settings, TEST_LAN interface
unchanged. All behaved.

**Found: saving a graph view wrote an invalid `config.xml`** (pfSense restored the previous one; the request answered
200). Fixed in #113, verified on the box with the patched class, not released yet. Rule: a numbered list may only be
written under a tag in `listtags()` (`/etc/inc/xmlparse.inc`); check new writes against it. All our writes now go through `PfOpenUIConfigWrite.php`, which refuses a config that would not parse and fails when the new revision is not on disk. Use it for every new write.

Not checked: PPPs and anything needing a password or key, wireless (no hardware), OpenVPN, IPsec phase 1/2 and mobile,
the package pages (packages not installed), captive portal vouchers/files/HA, setup wizard, upgrade, restore, factory
reset.
