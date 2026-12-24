# pfSense Mock API Development Environment

Lightweight Node.js/Express mock server simulating the pfSense REST API v2 for UI development. Replaces the real pfSense container with a fast-starting mock that returns realistic data for all endpoints.

## Quick Start

```bash
# 1. Build and start the mock API container
docker compose up -d mock-api

# 2. Wait for the container to be healthy (~5s)
docker compose ps  # should show "healthy"

# 3. Verify the mock API is responding
curl http://localhost:8443/api/v2/auth/jwt \
  -X POST -H "Content-Type: application/json" \
  -d '{"username":"admin","password":"pfsense"}'

# 4. Start the UI dev server with proxy to mock API
export $(cat .env.docker | xargs) && npm run dev
```

The UI will be available at `http://localhost:5173` and all `/api/v2/*` requests
will proxy to the mock API container at `http://localhost:8443`.

## Default Credentials

| Field    | Value     |
|----------|-----------|
| Username | `admin`   |
| Password | `pfsense` |

## Architecture

```
┌─────────────────┐         ┌──────────────────────┐
│ Vite Dev Server │  proxy  │  Mock API Container   │
│ :5173           │ ──────► │  :8443 (HTTP)         │
│                 │ /api/v2 │                       │
└─────────────────┘         │  JWT Auth             │
                            │  120+ endpoints       │
                            │  Realistic mock data  │
                            └──────────────────────┘
```

## Endpoint Coverage

| Module      | Endpoints | Description                                    |
|-------------|-----------|------------------------------------------------|
| Auth        | 2         | JWT login/logout                               |
| Status      | 7         | System, gateways, interfaces, services, leases |
| System      | 30        | Users, groups, certs, tunables, diagnostics    |
| Firewall    | 14        | Rules CRUD, aliases, schedules, VIPs           |
| NAT         | 19        | Port forwards, outbound NAT, 1:1 NAT           |
| Interfaces  | 14        | Config, VLANs, bridges, LAGGs, GREs, groups    |
| VPN         | 35        | OpenVPN, WireGuard, IPsec, certificates        |
| Services    | 36        | DHCP, DNS resolver/forwarder, NTP, SSH, cron   |
| Monitoring  | 8         | Logs, state table, traffic counters            |

**Total: ~165 endpoints** covering all frontend API modules.

## Files

| File                    | Purpose                                          |
|-------------------------|--------------------------------------------------|
| `mock-api/src/server.ts`| Express app, middleware wiring, route mounting   |
| `mock-api/src/middleware/auth.ts` | JWT verification middleware              |
| `mock-api/src/routes/rest.ts` | Rules, NAT, VIPs, interfaces, OpenVPN, IPsec, DHCP, DNS, SSH, certificates: validated like the real REST API |
| `mock-api/src/restStore.ts`, `restSeed.ts` | Copies of `src/mocks/restStore.ts` and `restSeed.ts`; edit those, then copy (a test compares them) |
| `mock-api/src/routes/*.ts` | Route handlers of the other modules            |
| `mock-api/Dockerfile`   | Node 18-alpine, tsc build, runs on port 443      |
| `../docker-compose.yml` | Service definition, port mapping, healthcheck    |
| `../.env.docker`        | Vite proxy target env vars (gitignored)          |

## Persistent State

The mock API uses **in-memory stores** — all data resets on container restart.
This is intentional for development: every restart gives you a clean slate.

## Troubleshooting

### Container not starting
Check logs: `docker compose logs mock-api`

### Auth returning 401
Make sure you're sending the Bearer token in the Authorization header.
The Vite proxy handles this automatically via the frontend auth store.

### Proxy not working
Verify `.env.docker` has `VITE_DEV_PROXY_TARGET=http://localhost:8443` (HTTP, not HTTPS).
Restart the Vite dev server after changing env vars.

### Port conflicts
If `8443` is in use, edit `docker-compose.yml` ports mapping and update `.env.docker` to match.