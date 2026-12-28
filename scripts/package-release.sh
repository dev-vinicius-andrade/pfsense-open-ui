#!/usr/bin/env bash
# Build the relocatable on-box bundle and pack it as release/pfsense-open-ui.tar.gz (+ .sha256).
# Usage: scripts/package-release.sh [version-label]     (default: git describe, or "dev")
set -euo pipefail
cd "$(dirname "$0")/.."

version="${1:-$(git describe --tags --always 2>/dev/null || echo dev)}"

# './' base + hash routing: the same bundle works from any folder under pfSense's web root
# (https://<fw>/ui/) without nginx changes. API stays relative (/api/v2), so same origin.
VITE_BASE_PATH=./ VITE_ROUTER=hash npm run build

echo "$version" > dist/VERSION
# REST API endpoints of our own; install.sh moves them out of the web folder.
cp -R companion dist/companion
rm -rf release && mkdir release
tar -czf release/pfsense-open-ui.tar.gz -C dist .
cp install.sh release/install.sh
(cd release && if command -v sha256sum >/dev/null; then sha256sum pfsense-open-ui.tar.gz; else shasum -a 256 pfsense-open-ui.tar.gz; fi > pfsense-open-ui.tar.gz.sha256)
ls -l release
