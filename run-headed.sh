#!/usr/bin/env bash
# Run headed Playwright test on virtual display :99 (viewable via noVNC)
# Usage: ./run-headed.sh [--background]
#
# Watch live at: https://ai.homel4b.dev/playwright/ghostcli/vnc/vnc.html
#
# Flags:
#   --background   Run detached; exit immediately while the browser stays open

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"

# Virtual display for noVNC (Xvnc must be running on :99)
export DISPLAY=:99
export VITE_DEMO_MODE=true

NOVNC_URL="https://ai.homel4b.dev/playwright/ghostcli/vnc/vnc.html"

run_foreground() {
  echo "🖥️  Launching headed Playwright test on DISPLAY=:99"
  echo "👀 Watch live at: $NOVNC_URL"
  echo ""
  exec node test-headed.mjs
}

run_background() {
  echo "🖥️  Launching headed Playwright test on DISPLAY=:99 (background)"
  echo "👀 Watch live at: $NOVNC_URL"
  echo ""
  nohup node test-headed.mjs > /tmp/playwright-headed.log 2>&1 &
  local pid=$!
  echo "✓ Started in background (PID $pid)"
  echo "  Logs: tail -f /tmp/playwright-headed.log"
  echo "  Kill: kill $pid"
}

if [[ "${1:-}" == "--background" || "${1:-}" == "-b" ]]; then
  run_background
else
  run_foreground
fi