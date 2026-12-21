#!/usr/bin/env bash
# Validate prerequisites, then start the stack.
#   ./bootstrap.sh mock              UI + mock API
#   ./bootstrap.sh vm --install      pfSense VM with the installer ISO attached (first boot)
#   ./bootstrap.sh vm                pfSense VM from its installed disk
#   ./bootstrap.sh check [mode]      validate only
set -euo pipefail

cd "$(dirname "$0")"

die()  { echo "error: $*" >&2; exit 1; }
warn() { echo "warning: $*" >&2; }
ok()   { echo "ok: $*"; }

usage() { sed -n '2,6p' "$0" | sed 's/^# \{0,1\}//'; exit "${1:-0}"; }

[ $# -gt 0 ] || usage 1
action=up
case "$1" in
  check) action=check; shift ;;
  -h|--help) usage 0 ;;
esac
mode="${1:-}"; [ $# -eq 0 ] || shift
install=0
for a in "$@"; do
  case "$a" in
    --install) install=1 ;;
    *) die "unknown argument: $a" ;;
  esac
done
case "$mode" in mock|vm) ;; *) die "mode must be 'mock' or 'vm'" ;; esac

# Pick up .env the same way compose does, so the checks see the same values.
if [ -f .env ]; then set -a; . ./.env; set +a; fi

# --- docker -------------------------------------------------------------------
command -v docker >/dev/null || die "docker not found"
docker compose version >/dev/null 2>&1 || die "'docker compose' (v2 plugin) not found"
docker info >/dev/null 2>&1 || die "cannot talk to the Docker daemon"
ok "docker + compose"

# --- dist ---------------------------------------------------------------------
dist="${UI_DIST:-../../dist}"
[ -f "$dist/index.html" ] || die "no UI build at $dist/index.html. Run 'npm run build' in the repo root (do NOT set VITE_DEMO_MODE)."
if grep -q '/pfsense-open-ui/' "$dist/index.html"; then
  die "$dist is a DEMO build (base /pfsense-open-ui/, mocked API baked in). Rebuild without VITE_DEMO_MODE."
fi
ok "dist build at $dist"

# --- vm-only checks -----------------------------------------------------------
if [ "$mode" = vm ]; then
  if [ ! -e /dev/kvm ]; then
    if [ "${KVM:-Y}" = N ]; then
      warn "/dev/kvm missing, KVM=N: software emulation will be extremely slow (installer: hours)."
    else
      die "/dev/kvm not found on this host. pfSense needs hardware virtualization.
       - Linux: enable VT-x/AMD-V in firmware and load the kvm module.
       - Docker Desktop (Mac/Windows) and most CI/cloud sandboxes do not expose /dev/kvm.
       - To try anyway, set KVM=N in .env (works, but is very slow), or use './bootstrap.sh mock'."
    fi
  else
    [ -r /dev/kvm ] && [ -w /dev/kvm ] || warn "/dev/kvm exists but is not read/writable by $(id -un); add yourself to the 'kvm' group."
    ok "/dev/kvm"
  fi
  [ -e /dev/net/tun ] || die "/dev/net/tun not found (modprobe tun)."
  if [ "$install" = 1 ]; then
    [ -n "${PFSENSE_ISO:-}" ] || die "PFSENSE_ISO is not set (path to the unpacked pfSense CE installer .iso, see README)."
    [ -f "$PFSENSE_ISO" ] || die "PFSENSE_ISO does not exist: $PFSENSE_ISO"
    case "$PFSENSE_ISO" in *.gz) die "PFSENSE_ISO is still compressed: gunzip it first." ;; esac
    ok "installer ISO $PFSENSE_ISO"
  fi
fi

files=(-f docker-compose.yml)
[ "$mode" = vm ] && [ "$install" = 1 ] && files+=(-f docker-compose.install.yml)
docker compose "${files[@]}" --profile "$mode" config >/dev/null || die "compose configuration is invalid"
ok "compose config"

[ "$action" = check ] && { echo "all checks passed"; exit 0; }

up_args=(-d)
[ "$mode" = mock ] && up_args+=(--build)
docker compose "${files[@]}" --profile "$mode" up "${up_args[@]}"

echo
echo "UI:          http://localhost:${UI_PORT:-8080}"
if [ "$mode" = vm ]; then
  echo "VM console:  http://localhost:${VM_CONSOLE_PORT:-8006}  (noVNC)"
else
  echo "Login:       admin / pfsense (mock API)"
fi
