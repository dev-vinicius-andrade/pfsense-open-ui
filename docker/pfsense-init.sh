#!/bin/sh
# pfSense REST API initialization script
# Runs after pfSense boots to install and configure the REST API package

set -e

echo "[init] Waiting for pfSense to fully boot..."
sleep 30

# Check if REST API package is already installed
if pkg info -q pfSense-pkg-RESTAPI 2>/dev/null; then
  echo "[init] REST API package already installed"
else
  echo "[init] Installing REST API package..."
  # Try installing from the official repo first
  pkg-static install -y pfSense-pkg-RESTAPI || {
    echo "[init] Package not in repo, attempting manual install..."
    # Fallback: download from GitHub releases
    API_VERSION="2.0.0"
    FETCH_URL="https://github.com/jaredhendrickson13/pfsense-api/releases/download/v${API_VERSION}/pfSense-pkg-RESTAPI-${API_VERSION}.pkg"
    fetch -o /tmp/RESTAPI.pkg "$FETCH_URL" && pkg-static add /tmp/RESTAPI.pkg && rm /tmp/RESTAPI.pkg
  }
fi

echo "[init] Configuring REST API..."
# Enable REST API via config.xml overlay
php -r '
require_once("/etc/inc/config.inc");
$config["installedpackages"]["restapi"] = [
  "config" => [
    "enabled" => "yes",
    "jwt_enabled" => "yes",
    "jwt_exp" => "3600",
    "allowed_interfaces" => "any",
    "read_only" => "no",
    "log_level" => "info"
  ]
];
write_config("REST API configured by docker init");
'

echo "[init] Restarting REST API service..."
/usr/local/etc/rc.d/restapi restart 2>/dev/null || true

echo "[init] Done. REST API available at https://localhost/api/v2/"