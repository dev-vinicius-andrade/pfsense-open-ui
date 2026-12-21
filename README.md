<div align="center">

If you support my work and want to keep me motivated to continue developing useful open source tools, consider leaving a GitHub star. ⭐ And if you really think it is worth it, support me by [buying me a coffee](https://buymeacoffee.com/andradev.io). ☕

<a href="https://buymeacoffee.com/andradev.io"><img src="https://cdn.buymeacoffee.com/buttons/v2/default-yellow.png" alt="Buy Me A Coffee" height="48"></a>

</div>

# pfSense Open UI

A modern React + Material UI web interface for [pfSense](https://www.pfsense.org/) CE 2.9.0+, built as a replacement for the stock webConfigurator. Consumes the [pfSense REST API v2](https://github.com/pfrest/pfSense-pkg-RESTAPI).

**🔗 Live Demo:** [https://dev-vinicius-andrade.github.io/pfsense-open-ui/](https://dev-vinicius-andrade.github.io/pfsense-open-ui/)

> **Status / handoff:** See [HANDOFF.md](HANDOFF.md) for current state, what is done, what is missing, and next steps. Requires Node ^20.19 or >=22.12 to build.

## Features

- **Dashboard** — System stats (CPU/memory/disk gauges), gateway status, interface overview, service status
- **Firewall Rules** — Full CRUD with drag-to-reorder, optimistic enable/disable toggle, alias support
- **Interfaces** — WAN/LAN/OPT configuration, VLANs, bridges, with connectivity-loss warnings
- **NAT** — Port forwarding, outbound NAT, 1:1 NAT with tabbed interface
- **VPN** — OpenVPN, WireGuard, IPsec management with live status indicators
- **Services** — DHCP server, DNS resolver, NTP, SSH, cron jobs
- **System** — User/group management, certificates, firmware updates, diagnostics, reboot/shutdown with double-confirmation
- **Monitoring** — Live traffic graphs, real-time log viewer, state table browser, gateway latency sparklines
- **Customization** — Canvas-based per-page layout (drag/resize panels), per-panel style & component config, custom pages, custom themes, and layout-pack export/import with a community gallery

## Tech Stack

| Technology | Purpose |
|---|---|
| React 19 | UI framework with Compiler, Actions, `useOptimistic` |
| TypeScript 7 | Type safety across 200+ API endpoints |
| MUI 9 | Component library (teal/slate/amber theme, dark mode) |
| Vite 8 | Build tool with HMR and dev proxy |
| TanStack Query v5 | Server state management with caching and optimistic updates |
| Zustand 5 | Lightweight client state (auth, UI preferences) |
| React Router v7 | Routing with nested layouts and auth guards |
| @dnd-kit | Drag-and-drop for firewall rule reordering |
| Recharts | Traffic graphs and monitoring charts |
| notistack | Toast notifications for mutation feedback |

## Prerequisites

- **pfSense CE 2.7.0+** or **pfSense Plus 23.01+**
- **pfSense-pkg-RESTAPI** package installed ([GitHub](https://github.com/pfrest/pfSense-pkg-RESTAPI))
- REST API enabled in pfSense (System > REST API > Settings)

## Installation on pfSense

One command, run as root in the pfSense shell (SSH, console menu 8, or Diagnostics > Command Prompt):

```sh
fetch -qo - https://github.com/dev-vinicius-andrade/pfsense-open-ui/releases/latest/download/install.sh | sh
```

Then open `https://<firewall>/ui/` and sign in with your normal pfSense admin account.

What it does:
1. Downloads `pfsense-open-ui.tar.gz` from the latest GitHub Release and verifies its SHA-256.
2. Unpacks it to `/usr/local/www/ui/`. pfSense's own nginx already serves that folder, so the UI is on
   the **same origin as the REST API** (`/api/v2`): no extra port, no proxy, no CORS, no firewall rule,
   and the stock GUI is untouched. (pfSense regenerates its nginx config constantly, so the installer
   never edits it.)
3. Adds `JWTAuth` to the REST API's allowed auth methods (the UI signs in with a JWT; the package only
   enables Basic auth by default). Existing methods are kept.

Routing uses the URL hash (`/ui/#/dashboard`), so deep links and reloads work without nginx rewrites.

| Task | Command |
|---|---|
| Upgrade | run the install command again (your `config.toml` is kept) |
| Pin a version | `... \| sh -s -- --version v1.2.0` |
| Other folder | `... \| sh -s -- --dir myui` (served at `/myui/`) |
| Status | `sh install.sh status` |
| Uninstall | `sh install.sh uninstall --yes` (or `... \| sh -s -- uninstall --yes`) |
| Offline | copy the tarball to the box, `sh install.sh --file /tmp/pfsense-open-ui.tar.gz` |

Run `sh install.sh --help` for all options. `pfSense-pkg-RESTAPI` must be installed first
([releases](https://github.com/pfrest/pfSense-pkg-RESTAPI/releases); the installer warns if it is missing).
Verified on pfSense CE 2.9.2 with REST API 2.11.1.

Why not a `pfSense-pkg-*` package? A real package needs a hosted, signed pkg repository to appear in
System > Package Manager, which is a lot of infrastructure for a folder of static files. The script gives
the same result (install, upgrade, uninstall) with nothing to host but GitHub Releases.

### Build the bundle yourself

```sh
npm ci && npm run package          # -> release/pfsense-open-ui.tar.gz, .sha256, install.sh
```

The release build is `VITE_BASE_PATH=./ VITE_ROUTER=hash npm run build`: relative asset URLs and hash
routing make it work from any folder. Tag `vX.Y.Z` to have `.github/workflows/release.yml` build and
publish it.

## Development

```bash
# Clone and install
git clone https://github.com/dev-vinicius-andrade/pfsense-open-ui.git
cd pfsense-open-ui
npm install

# Start dev server (proxies API calls to your pfSense)
VITE_DEV_PROXY_TARGET=https://192.168.1.1 npm run dev

# Build for production
npm run build

# Build for demo/GitHub Pages
VITE_DEMO_MODE=true npm run build
```

### Environment Variables

| Variable | Description | Default |
|---|---|---|
| `VITE_PFSENSE_API_URL` | pfSense REST API base URL | `/api/v2` |
| `VITE_DEV_PROXY_TARGET` | Dev proxy target for CORS bypass | `https://192.168.1.1` |
| `VITE_BASE_PATH` | Vite `base` (`./` = relocatable, used by the on-box release) | `/` |
| `VITE_ROUTER` | `hash` = hash routing (used by the on-box release) | browser history |
| `VITE_DEMO_MODE` | Enable mock data mode (`true` for GitHub Pages) | `false` |
| `VITE_APP_TITLE` | Application title | `pfSense UI` |

## Architecture

See the architecture decision record in the vault: [`architecture/decisions/2026-11-23-01-tech-stack-and-api-integration.md`](https://github.com/dev-vinicius-andrade/pfsense-open-ui/blob/main/docs/architecture.md)

Key design decisions:
- **No Redux** — TanStack Query handles server state; Zustand handles minimal client state
- **SessionStorage for auth tokens** — Not localStorage (XSS-safe per ADR)
- **Separate port deployment** — Does not override stock pfSense UI; safe coexistence
- **Apply Changes pattern** — Mutations are batched locally, applied explicitly via pfSense API
- **Optimistic updates** — Toggle/reorder operations update UI instantly with rollback on failure

## License

MIT