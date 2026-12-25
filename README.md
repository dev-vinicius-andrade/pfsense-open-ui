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
- **Interfaces** — WAN/LAN/OPT configuration, VLANs, bridges, LAGGs, GRE tunnels and interface groups, with connectivity-loss warnings
- **NAT** — Port forwarding, outbound NAT, 1:1 NAT with tabbed interface
- **VPN** — OpenVPN, WireGuard, IPsec management with live status indicators
- **Services** — DHCP server, DNS resolver, NTP, SSH, cron jobs
- **System** — User/group management, certificates, gateways, gateway groups and static routes, firmware updates, diagnostics, reboot/shutdown with double-confirmation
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
| Upgrade | run the install command again (your `config.toml` and `config.d/` are kept) |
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

### Splitting config.toml

`config.toml` (in the install folder, e.g. `/usr/local/www/ui/`) is the administrator's base
configuration. It can pull in other TOML files, so one big file can be split by section:

```toml
# /usr/local/www/ui/config.toml (include must come before the first [table])
include = ["config.d/theme.toml", "config.d/pages.toml", "config.d/widgets.toml"]

[defaults]
landingPage = "/dashboard"
```

- Paths are relative to the including file, end in `.toml`, and stay under the install folder: no
  `..`, no URLs, no absolute paths, no backslashes. Included files can include others (3 levels deep,
  16 files in all; a cycle is skipped).
- Files apply in the listed order, then the including file on top, so `config.toml` always wins.
  Tables merge key by key. Lists of entries with an `id` (`customPages`, `customThemes`, `customShapes`,
  `dashboard.customWidgets`, `menu.customItems`, `scenes`, ...) merge by id: the same id is replaced, new ids are
  added. Any other list or value is replaced.
- A missing, unreadable, non-TOML or oversize (over 256 KiB) file is skipped and the rest still loads.
  If the merged result is not a valid configuration, the offending includes are dropped. UI Preferences >
  Config (TOML) lists every included file with its status.
- The installer keeps `config.d/` across upgrades, like `config.toml`.

Example section files (any top-level section can live in its own file):

```toml
# config.d/keybinds.toml  - shortcut ids are listed in UI Preferences > Keyboard shortcuts
[shortcuts.bindings]
search = "mod+j"        # Ctrl/Cmd+J opens search
toggleNav = ""          # an empty string removes a shortcut
"go.prefix" = "space"   # go-to sequences start with Space instead of g

# config.d/widgets.toml
[[dashboard.customWidgets]]
id = "wan-cpu"
type = "config"
title = "CPU pressure"
dataSource = "system-cpu"
displayType = "gauge"
```

Users can still change their own shortcuts in UI Preferences; their choices win over the file.

### Customising the sign-in screen

The app name and the sign-in screen come from `config.toml` (or an include). Each user can change them
in UI Preferences > Branding & login, which also has a full-screen preview; layout packs and starters
can set them too (`[preferences.login]`, `[preferences.brand]`).

```toml
[brand]
name = "Home Lab"     # header, menu, sign-in title and browser tab; default "pfSense UI"

[login]
scene = "starfield"   # a built-in scene, "custom:<id>" (see "Background scenes") or "image" (your picture); leave out for the plain card
accent = "#4dd8ff"    # main colour of the scene: crawl and button, door, or neon; kept readable automatically
image = "https://example.com/wall.jpg"   # picture for scene = "image": an http(s) address or a /path on this server
title = "Home Lab"    # default: the brand name
subtitle = "Sign in to manage your firewall"
usernameLabel = "Username"
passwordLabel = "Password"
buttonLabel = "Sign In"
crawl = "Long ago, in a data centre far, far away, ..."   # text rolling up the starfield scene
```

Every key is optional, and a missing or empty one keeps its default. Limits: name 40 characters, title
60, subtitle 120, labels 30, crawl 500. The scenes are drawn with CSS and SVG (no images, fonts or
network requests) and stop moving when the system asks for reduced motion.

`accent` recolours a built-in scene; it is nudged where needed so text keeps AA contrast. With `scene = "image"`
your picture fills the screen under a dark veil and the form sits on a frosted card. In UI Preferences you
can upload a picture (it is shrunk and saved in that browser only) or give an address; an admin who wants
it on every browser puts the address in `config.toml`. SVG is refused, so a picture can never carry script.
Users reach the screen from the user menu (top right) > Customise sign-in screen.

### Fonts

UI Preferences > Theme > Font picks the font of the whole app. The value is `fontFamily` under `[layout]` in
`config.toml` (or `[preferences.layout]` in a layout pack):

| Value | Font |
|---|---|
| `sans`, `mono`, `serif`, `rounded` | whatever the device has installed |
| `inter`, `atkinson-hyperlegible`, `space-grotesk` | reading fonts |
| `jetbrains-mono`, `fira-code`, `hack` | [Nerd Fonts](https://www.nerdfonts.com): monospace, and Nerd Fonts icons pasted into names and labels show up |

The fonts ship with the app (about 1.5 MB) and come from the firewall itself, so they work without internet. The
browser loads only the font in use. They cover Latin alphabets; other characters use the device's fonts.

Users can also upload one font of their own (WOFF2, WOFF, TTF or OTF, up to 5 MB). It is saved in that browser
only and cannot travel in a pack.

Sources, versions and licences are in [`public/fonts/SOURCES.md`](public/fonts/SOURCES.md); each font folder holds
its licence text. To add or update one, edit and run `scripts/fonts/build-fonts.py`, then list it in
`bundledFontSchema` (`src/config/schema.ts`) and `src/theme/fonts/catalog.ts`.

### Panel shapes

`layout.panelShape` sets the outline of every panel. Built in: `rounded`, `pill`, `elbow`, `leaf`, `tab`,
`chamfer`, `bevel`, `hex`, `octagon`, `steps`, `scoop`, `ticket`, `stamp`, `notch`, `bracket`, `canopy`,
`castle`, `wave`, `shield`, `arrow`, `slant`. Make your own in UI Preferences > Theme > Panel shape, or in
`config.toml` (or an include) and use it as `custom:<id>`:

```toml
[layout]
panelShape = "custom:airlock"

[[customShapes]]
id = "airlock"                                   # lowercase letters, digits, - and _
name = "Airlock"                                 # up to 40 characters
corners.topLeft = { style = "cut", size = 24 }   # also topRight, bottomRight, bottomLeft
corners.bottomRight = { style = "scoop", size = 18 }
edges.top = { style = "bump", depth = 10, width = 120, count = 1 }   # also right, bottom, left
```

- Corner styles: `square`, `round`, `cut`, `scoop`, `step`; `size` 0-30 px.
- Edge styles: `straight`, `notch`, `bite` (round), `bump`, `wave`, `point`, `lean`; `depth` 2-24 px, `width`
  8-400 px (notch, bite, bump) and `count` 1-12 (those and wave). A number outside its range is moved to the
  nearest limit. Parts you leave out are square and straight.
- A shape is only data: the app writes the CSS and adds the space that keeps the title and content clear of
  the cuts, at any panel size. If the id does not exist, panels are drawn as `rounded`.
- A config holds up to 50 shapes. To share yours, turn on "Include panel shape and your own shapes" in UI
  Preferences > Layout Packs. A pack carries up to 10 `[[customShapes]]` and picks one with
  `[preferences.layout] panelShape`. Importing adds shapes by `id` (the same id is updated, others are kept).

### Background scenes

A scene is drawn behind the app (`layout.backdrop`), on the sign-in screen (`login.scene`), or both. Built in:
`starfield`, `purple-door`, `pub`, `skyline`, `neon-grid`, `rain`, `aurora` and `circuit`.

You can also make your own in UI Preferences > Scenes and download it as a layout pack for others to import.
A scene is a list of layers, first one at the back. In `config.toml` (or an include, or a layout pack):

```toml
[layout]
backdrop = "custom:harbour"   # "custom:" and the id of a scene; an id that does not exist draws nothing

[[scenes]]
id = "harbour"                # letters, digits, - and _
name = "Harbour at night"

[[scenes.layers]]
type = "gradient"             # colors (2 to 4) are the only required key
colors = ["#0b1026", "#1d2b53"]
shape = "linear"              # or "radial", with its centre in percent: x = 50 and y = 50
angle = 180                   # linear: direction, 0 to 360
opacity = 1                   # 0 to 1

[[scenes.layers]]
type = "pattern"
pattern = "skyline"           # grid, dots, diagonal, waves, diamonds, circuit, floor, hills, skyline
color = "#05070f"
opacity = 0.9                 # default 0.5
scale = 1                     # 0.5 to 3
speed = 0                     # 0 (still, the default) to 3

[[scenes.layers]]
type = "particles"
kind = "rain"                 # stars, rain, snow, embers
color = "#9fc4ff"
density = 20                  # 1 to 60
size = 1                      # 0.5 to 2
speed = 1                     # 0 to 3
```

The other layer types are `solid` (`color`, `opacity`) and `image` (`src`, `opacity`), where `src` follows the
rules of `login.image`. Colours are `#rrggbb`. A scene has 1 to 8 layers with at most one picture, and there
can be 24 scenes; unknown keys are ignored and invalid values refused, so a shared scene never carries CSS, SVG or
script. A picture given as an address is loaded from that site by every browser that shows the scene.

Behind the app a dark scene turns light on a light theme (and the other way round), and its layers fade where
the theme's text would be hard to read. The sign-in screen shows it as you made it, with the form on its own card.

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

### Live end-to-end tests

`e2e-live/` drives the UI in a real browser against a lab pfSense: it opens every page, then creates,
edits, applies and deletes one object of everything the UI supports, and looks in `config.xml` over
SSH after each write. Use it on a lab box, not on a firewall you depend on.

```bash
npm run test:live                               # https://10.50.0.70/ui/, in a visible browser
npm run test:live -- --only firewall --slow 400 # one area, slower
npm run test:live -- --read-only --headless     # look at every page, change nothing
npm run test:live -- --help                     # all options
```

- **Sign-in**: put `PFSENSE_USER` and `PFSENSE_PASSWORD` in `e2e-live/.env.local` (copy `e2e-live/.env.example`;
  git ignores it, and the password is plain text there), or leave it out and the terminal asks with hidden input.
  The test still needs an interactive terminal. Credentials are never accepted as options.
- **SSH**: needs key access as `admin` (`--ssh-user`, `--ssh-key`), unless `--read-only`.
- **Safety**: test objects are named `uitest_...`, and a filter refuses every other write. `config.xml` is
  first copied to `/root/config.before-ui-tests-<time>.xml`. Test objects are removed at the end, also
  after a failure or Ctrl+C (press it once and wait).
- **Results**: `e2e-live/results/<time>/index.html` and `report.md`, with screenshots, videos and traces.
- **Without a firewall**: start `VITE_DEMO_MODE=true npx vite --port 5199` and add
  `--base-url http://localhost:5199/pfsense-open-ui/`. That tries out the suite, not pfSense.
  `npm run test:live:unit` tests its safety rules.

It uses Playwright's Chromium (`npx playwright install chromium`), or an installed Chrome or Edge.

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