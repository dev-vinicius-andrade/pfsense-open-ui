# pfSense Docker Development Environment

Local pfSense CE 2.9.0 instance with REST API v2 pre-configured for UI development.

## Quick Start

```bash
# 1. Build and start pfSense container
docker compose up -d pfsense

# 2. Wait for pfSense to boot (~60-90s) and REST API to initialize
docker compose logs -f pfsense   # watch for "[init] Done" message

# 3. Verify REST API is responding
curl -sk https://localhost:8443/api/v2/status/system

# 4. Start the UI dev server with proxy to pfSense
export $(cat .env.docker | xargs) && npm run dev
```

The UI will be available at `http://localhost:5173` and all `/api/v2/*` requests
will proxy to the pfSense container at `https://localhost:8443`.

## Default Credentials

| Field    | Value     |
|----------|-----------|
| Username | `admin`   |
| Password | `pfsense` |

These are the pfSense CE defaults. Change them after first login if needed.

## Architecture

```
┌─────────────────┐         ┌──────────────────────┐
│  Vite Dev Server │  proxy   │  pfSense Container   │
│  :5173           │ ───────► │  :8443 (HTTPS/API)   │
│                  │ /api/v2  │  :8080 (HTTP)        │
└─────────────────┘         │                      │
                             │  REST API v2          │
                             │  webConfigurator      │
                             │  Persistent config    │
                             └──────────────────────┘
```

## Files

| File               | Purpose                                      |
|--------------------|----------------------------------------------|
| `Dockerfile`       | pfSense CE 2.9.0 base + curl                 |
| `pfsense-init.sh`  | Post-boot script: installs & configures REST API |
| `../docker-compose.yml` | Service definition, volumes, network      |
| `../.env.docker`   | Vite proxy target env vars                   |

## Persistent Config

pfSense configuration is stored in a Docker volume (`pfsense-config`).
This survives container restarts but not `docker compose down -v`.

To reset to factory defaults:
```bash
docker compose down -v
docker compose up -d pfsense
```

## Troubleshooting

### REST API not responding after boot
The init script waits 30s for pfSense to fully boot, then installs the REST API
package. On first run this can take 2-3 minutes. Check logs:
```bash
docker compose logs pfsense | grep '\[init\]'
```

### Self-signed certificate warnings
pfSense uses a self-signed cert. The Vite proxy is configured with `secure: false`
so this is expected. Browsers will still warn on direct access to `:8443`.

### Port conflicts
If `8443` or `8080` are in use, edit `docker-compose.yml` ports mapping:
```yaml
ports:
  - "9443:443"   # change host port
  - "9080:80"
```
Then update `.env.docker` to match: `VITE_DEV_PROXY_TARGET=https://localhost:9443`

### Container won't start
pfSense requires `privileged: true` for kernel-level networking. If your Docker
setup restricts privileged containers, you'll need to adjust security settings.