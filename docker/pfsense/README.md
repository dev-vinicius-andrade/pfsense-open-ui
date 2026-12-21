# pfSense CE in Docker + Open UI from a mounted `dist/`

Two ways to run the UI against an API, both serving the **same mounted build**:

| Profile | What runs | Needs |
|---|---|---|
| `mock` | nginx + the existing `docker/mock-api` | Docker only |
| `vm` | nginx + a real pfSense CE VM (QEMU in a container) | `/dev/kvm`, installer ISO, ~30 min of manual setup |

```
browser ──► nginx :8080 ──► /            static files from ./dist (mounted, read-only)
                      └───► /api/v2/*    proxied to pfSense (https, self-signed) or the mock
```

## Read this first (honest limits)

- **There is no pfSense container image.** pfSense is FreeBSD with its own kernel and a pf
  firewall; it cannot run as a normal container. The `vm` profile runs it as a **QEMU/KVM
  virtual machine inside a container**. The image used is `qemux/qemu`. I could not pull or
  run it here, so the tag, its environment variables and its port-forwarding behaviour are
  from memory of its documentation: **unverified**. Pin a tag in `.env` once you have pulled it.
- **I cannot download the installer for you.** Netgate's pfSense CE ISO needs an account and
  licence acceptance. Download it yourself, then `gunzip` it.
- **Needs hardware virtualization** on the Docker host. Docker Desktop (Mac/Windows) and most
  cloud/CI sandboxes don't expose `/dev/kvm`. `KVM=N` works but is extremely slow.
- **Nothing in the VM path has been run end to end.** See "What was verified" at the bottom.
- The repo's older `docker/Dockerfile` + `docker/pfsense-init.sh` try to run pfSense packages
  on a plain FreeBSD container. That is not a real pfSense and is not used here.
  `pfsense-init.sh` hardcodes a REST API package version and URL; don't rely on it.

## Quick start: mock (no VM)

```bash
npm run build                 # in the repo root. NOT VITE_DEMO_MODE: base must be "/"
cd docker/pfsense
./bootstrap.sh mock           # builds mock-api, starts nginx
```

Open http://localhost:8080, log in `admin` / `pfsense`.

Rebuilt the UI? Just `npm run build` again and reload: `dist/` is bind-mounted, nothing to
rebuild in Docker. Don't use the demo build (`VITE_DEMO_MODE=true`): its base path is
`/pfsense-open-ui/` and it bypasses the API entirely. `bootstrap.sh` refuses it.

## Quick start: real pfSense VM

1. Get the installer from Netgate, then `gunzip pfSense-CE-*.iso.gz`.
2. `cp .env.example .env` and set `PFSENSE_ISO=/absolute/path/to/pfSense-CE-*.iso`.
3. `npm run build` in the repo root.
4. `./bootstrap.sh vm --install` (attaches the ISO). Open the VM console at
   http://localhost:8006 and run the installer (defaults are fine; UFS or ZFS both work).
5. When the installer asks to reboot, accept. Then stop and restart **without** the ISO:
   ```bash
   docker compose --profile vm down        # keeps the disk volume
   ./bootstrap.sh vm
   ```
   If it boots the installer again, the ISO is still attached: check you used the command above.

### Single-NIC networking

The container gives the VM one NIC, which pfSense treats as **WAN**, and WAN blocks the
webConfigurator and the API by default. For a lab, from the VM console menu choose
`8) Shell` and run `pfctl -d` (disables the packet filter until reboot), or in the web UI
enable **System → Advanced → Firewall & NAT → Disable all packet filter**.
**Lab use only**: do not expose this VM to a real network.

### Install and enable the REST API (inside the VM)

The UI talks to `pfSense-pkg-RESTAPI` v2 (`/api/v2/...`, JWT login). From the VM shell (menu `8`):

```sh
# Pick the asset that matches your pfSense version on the releases page, then:
pkg-static add https://github.com/jaredhendrickson13/pfsense-api/releases/latest/download/<asset-for-your-version>.pkg
```

Check the asset name on https://github.com/jaredhendrickson13/pfsense-api/releases (it
includes the pfSense version). The VM needs outbound internet for this. Then in the web UI:

1. **System → REST API → Settings**: enable the API, and enable **JWT** authentication
   (the UI logs in with `POST /api/v2/auth/jwt` and sends a Bearer token).
2. Make sure the API is allowed on the interface you reach it through (WAN here).
3. Credentials are your pfSense admin user. The default is `admin` / `pfsense`; **change it**.
4. HTTPS stays on 443 (self-signed certificate; nginx skips verification).

Option names differ slightly between package versions: verify against the package docs.

### First-boot checklist

- [ ] VM console reachable at :8006 and shows the pfSense menu
- [ ] `pfctl -d` done (or packet filter disabled in the UI)
- [ ] Web UI reachable from the VM's address (see below)
- [ ] REST API package installed, API + JWT enabled
- [ ] `curl -sk -X POST https://<vm>/api/v2/auth/jwt -H 'Content-Type: application/json' -d '{"username":"admin","password":"..."}'` returns a token
- [ ] http://localhost:8080 loads the UI and login works

### Reaching the VM from nginx

nginx proxies to `PFSENSE_UPSTREAM` (default `https://pfsense:443`, the container). This relies
on `qemux/qemu` forwarding the container's ports to the guest (its documented default in
bridge mode; **unverified here**) and the guest having the address in `PFSENSE_HOST_HEADER`
(default `20.20.20.21`; read the real one off the pfSense console menu).

If `/api` returns 502/504, set `PFSENSE_UPSTREAM` to the guest address directly if routable.
If you see **"Potential DNS Rebind attack detected"**, the Host header sent upstream isn't one
pfSense accepts: set `PFSENSE_HOST_HEADER` to the VM's IP or hostname, or add the name under
**System → Advanced → Admin Access → Alternate Hostnames**.

## Files

| File | Purpose |
|---|---|
| `docker-compose.yml` | Profiles `vm` (pfsense, ui) and `mock` (mock-api, ui-mock) |
| `docker-compose.install.yml` | Adds the installer ISO; used only with `--install` |
| `nginx.conf.template` | SPA fallback, `/api/` proxy, caching. Rendered by the nginx image's envsubst |
| `bootstrap.sh` | Checks docker, `dist/` (rejects demo builds), KVM, TUN, ISO; then `up` |
| `.env.example` | Ports, VM size, image, upstream |

`./bootstrap.sh check vm --install` runs the checks without starting anything.

## Stop / reset

```bash
docker compose --profile vm down        # stop, keep the VM disk
docker compose --profile vm down -v     # also delete the VM disk (reinstall from scratch)
docker compose --profile mock down
```

## What was verified (and what wasn't)

Verified in the authoring sandbox (no Docker daemon, no KVM, no nginx):
- `docker compose config` renders for both profiles and with the install override, and the
  install override fails clearly when `PFSENSE_ISO` is unset.
- `bootstrap.sh`: `bash -n` passes; with a stubbed `docker info`, its checks accept a non-demo
  build, reject a demo build, reject a missing `/dev/kvm` (with the `KVM=N` fallback), and
  reject an unset or missing ISO. `shellcheck` was not available.
- Template variable substitution was simulated with a script; braces balance.

**Not verified:**
- `nginx -t` on the rendered config. Nothing was started, so the proxy, SPA fallback and
  caching rules are untested.
- Whether the `mock` stack builds and serves the UI end to end.
- Everything about the VM: that `qemux/qemu` has the tag and env vars used here, that it boots
  the pfSense ISO, its port forwarding, the default guest address, and the REST API install
  and settings steps above.
