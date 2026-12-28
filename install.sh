#!/bin/sh
# pfSense Open UI - on-box installer / upgrader / uninstaller.
#
# Run as root in the pfSense shell (SSH, console menu 8, or Diagnostics > Command Prompt):
#
#   fetch -qo - https://github.com/dev-vinicius-andrade/pfsense-open-ui/releases/latest/download/install.sh | sh
#
# or, once downloaded:  sh install.sh [install|upgrade|uninstall|status] [options]
#
# What it does: unpacks the release build into a folder under pfSense's own web root
# (/usr/local/www/ui by default). The stock nginx already serves that folder, so the UI is
# reachable at https://<firewall>/ui/ on the same origin as the REST API (/api/v2), with no
# extra port, proxy or nginx change. pfSense regenerates its nginx config on every change, so
# the installer deliberately does not touch it. The stock GUI keeps working.
#
# Options:
#   --version TAG   install a specific release (default: latest), e.g. --version v1.2.0
#   --dir NAME      folder under /usr/local/www (default: ui)
#   --file PATH     use a local tarball instead of downloading (offline / testing)
#   --url URL       download the tarball from URL instead of GitHub
#   --no-jwt        do not enable JWTAuth in the REST API settings
#   --yes           do not ask for confirmation on uninstall
set -eu

REPO="dev-vinicius-andrade/pfsense-open-ui"
WEBROOT="/usr/local/www"
DIR_NAME="ui"
VERSION="latest"
TARBALL=""
URL=""
ENABLE_JWT=1
ASSUME_YES=0
ACTION="install"

say()  { printf '%s\n' "$*"; }
info() { printf '[pfsense-open-ui] %s\n' "$*"; }
warn() { printf '[pfsense-open-ui] WARNING: %s\n' "$*" >&2; }
die()  { printf '[pfsense-open-ui] ERROR: %s\n' "$*" >&2; exit 1; }

while [ $# -gt 0 ]; do
    case "$1" in
        install|upgrade|update) ACTION="install" ;;
        uninstall|remove)       ACTION="uninstall" ;;
        status)                 ACTION="status" ;;
        --version) [ $# -ge 2 ] || die "--version needs a value"; VERSION="$2"; shift ;;
        --dir)     [ $# -ge 2 ] || die "--dir needs a value"; DIR_NAME="$2"; shift ;;
        --file)    [ $# -ge 2 ] || die "--file needs a value"; TARBALL="$2"; shift ;;
        --url)     [ $# -ge 2 ] || die "--url needs a value"; URL="$2"; shift ;;
        --no-jwt)  ENABLE_JWT=0 ;;
        --yes|-y)  ASSUME_YES=1 ;;
        -h|--help) sed -n '2,/^set -eu/p' "$0" | sed '$d' | sed 's/^# \{0,1\}//'; exit 0 ;;
        *) die "unknown argument: $1 (try --help)" ;;
    esac
    shift
done

# The folder name ends up in rm -rf and in a URL: keep it to a single safe path segment.
case "$DIR_NAME" in
    ""|.|..|.*|*/*|*[!A-Za-z0-9._-]*) die "invalid --dir '$DIR_NAME' (letters, digits, . _ - only; no slashes, no leading dot)" ;;
esac
case "$DIR_NAME" in
    api|css|js|classes|csrf|widgets|themes|wizards|vendor|tree|index.php) die "--dir '$DIR_NAME' clashes with a pfSense web folder" ;;
esac
TARGET="$WEBROOT/$DIR_NAME"

[ "$(id -u)" -eq 0 ] || die "run as root (SSH, console shell, or Diagnostics > Command Prompt)"
[ -f /etc/platform ] && grep -qi pfsense /etc/platform || die "this does not look like a pfSense system"
[ -d "$WEBROOT" ] || die "$WEBROOT not found"

list_urls() {
    # Print a URL per IPv4 address that the web GUI would normally be reached on.
    ifconfig 2>/dev/null | awk '/^[a-z0-9_.]+:/ {sub(":","",$1); i=$1} /inet / && $2 != "127.0.0.1" {print i, $2}' |
    while read -r ifc ip; do say "  https://$ip/$DIR_NAME/   ($ifc)"; done
}

installed_version() { [ -f "$TARGET/VERSION" ] && cat "$TARGET/VERSION" || echo "unknown"; }

do_status() {
    if [ -f "$TARGET/index.html" ]; then
        info "installed: $TARGET (version $(installed_version))"
        list_urls
    else
        info "not installed (looked in $TARGET)"
    fi
    if [ -d /usr/local/pkg/RESTAPI ]; then info "REST API package: present"; else warn "REST API package (pfSense-pkg-RESTAPI) not found"; fi
}

do_uninstall() {
    [ -d "$TARGET" ] || { info "nothing to remove: $TARGET does not exist"; exit 0; }
    # Only ever delete a folder this script created.
    [ -f "$TARGET/.pfsense-open-ui" ] || die "$TARGET was not created by this installer (no .pfsense-open-ui marker); refusing to delete it"
    if [ -d "$TARGET/config.d" ]; then
        info "this also deletes $TARGET/config.toml and $TARGET/config.d/ (copy them elsewhere first to keep them)"
    fi
    if [ "$ASSUME_YES" -ne 1 ] && [ -t 0 ]; then
        printf 'Remove %s (version %s)? [y/N] ' "$TARGET" "$(installed_version)"
        read -r answer
        case "$answer" in y|Y|yes) ;; *) die "aborted" ;; esac
    fi
    rm -rf "$TARGET"
    remove_companion
    info "removed $TARGET. The REST API settings were left as they are."
}

download() { # download <url> <dest>
    if command -v fetch >/dev/null 2>&1; then fetch -q -o "$2" "$1"
    elif command -v curl >/dev/null 2>&1; then curl -fsSL -o "$2" "$1"
    else die "neither fetch nor curl found"; fi
}

enable_jwt() {
    # The UI signs in with POST /auth/jwt and then sends a Bearer token. The REST API package
    # allows only BasicAuth out of the box, so add JWTAuth (existing methods are kept).
    if [ ! -d /usr/local/pkg/RESTAPI ]; then
        warn "pfSense-pkg-RESTAPI is not installed. The UI needs it: System > Package Manager > Available Packages,"
        warn "or https://github.com/pfrest/pfSense-pkg-RESTAPI . Then enable JWTAuth in System > REST API > Settings."
        return 0
    fi
    php_file=$(mktemp /tmp/pfoui-jwt.XXXXXX)
    cat > "$php_file" <<'PHP'
<?php
require_once 'RESTAPI/autoloader.inc';
use RESTAPI\Models\RESTAPISettings;
$s = new RESTAPISettings();
$methods = $s->auth_methods->value;
if (!is_array($methods)) { $methods = [$methods]; }
if (in_array('JWTAuth', $methods, true)) { echo "JWTAuth already enabled\n"; exit(0); }
$methods[] = 'JWTAuth';
$s->auth_methods->value = $methods;
$s->update();
echo "JWTAuth enabled\n";
PHP
    if out=$(/usr/local/bin/php "$php_file" 2>&1); then info "REST API: $out"
    else warn "could not enable JWTAuth automatically ($out). Enable it in System > REST API > Settings."; fi
    rm -f "$php_file"
}

RESTAPI_DIR="/usr/local/pkg/RESTAPI"

remove_companion() {
    rm -f "$RESTAPI_DIR"/Models/PfOpenUI*.inc "$RESTAPI_DIR"/Models/PfOpenUI*.php "$RESTAPI_DIR"/Endpoints/PfOpenUI*.inc
    rm -rf "$WEBROOT/api/v2/openui"
}

install_companion() { # install_companion <dir>
    # Endpoints of our own inside the REST API package, so they share its sign-in and privileges. A broken file
    # there would break the whole API, so every file is checked before any is copied.
    [ -d "$1" ] || return 0
    [ -d "$RESTAPI_DIR" ] || return 0
    for f in "$1"/Models/*.inc "$1"/Models/*.php "$1"/Endpoints/*.inc; do
        /usr/local/bin/php -l "$f" >/dev/null 2>&1 || { warn "$(basename "$f") does not load on this PHP; the pfsense-open-ui endpoints were not installed"; return 0; }
    done
    remove_companion
    # The package takes every Models/*.inc for a model class named like the file, so shared code is *.php.
    cp "$1"/Models/*.inc "$1"/Models/*.php "$RESTAPI_DIR/Models/"
    cp "$1"/Endpoints/*.inc "$RESTAPI_DIR/Endpoints/"
    php_file=$(mktemp /tmp/pfoui-api.XXXXXX)
    cat > "$php_file" <<'PHP'
<?php
require_once 'RESTAPI/autoloader.inc';
foreach (glob('/usr/local/pkg/RESTAPI/Endpoints/PfOpenUI*.inc') as $file) {
    require_once $file;
    $class = '\\RESTAPI\\Endpoints\\' . basename($file, '.inc');
    if (!(new $class())->build_endpoint_url()) { echo "could not build $class\n"; exit(1); }
}
PHP
    if out=$(/usr/local/bin/php "$php_file" 2>&1); then info "REST API: pfsense-open-ui endpoints installed"
    else remove_companion; warn "could not add the pfsense-open-ui endpoints ($out)"; fi
    rm -f "$php_file"
}

do_install() {
    work=$(mktemp -d /tmp/pfoui.XXXXXX)
    trap 'rm -rf "$work"' EXIT INT TERM

    if [ -n "$TARBALL" ]; then
        [ -f "$TARBALL" ] || die "no such file: $TARBALL"
        cp "$TARBALL" "$work/ui.tar.gz"
        src="$TARBALL"
    else
        if [ -n "$URL" ]; then base_url=$(dirname "$URL"); asset_url="$URL"
        elif [ "$VERSION" = "latest" ]; then base_url="https://github.com/$REPO/releases/latest/download"
        else base_url="https://github.com/$REPO/releases/download/$VERSION"; fi
        [ -n "${asset_url:-}" ] || asset_url="$base_url/pfsense-open-ui.tar.gz"
        info "downloading $asset_url"
        download "$asset_url" "$work/ui.tar.gz" || die "download failed: $asset_url"
        src="$asset_url"
        # Checksum is published next to the tarball; verify when present.
        if download "$asset_url.sha256" "$work/ui.sha256" 2>/dev/null; then
            want=$(awk '{print $1; exit}' "$work/ui.sha256")
            got=$(sha256 -q "$work/ui.tar.gz")
            [ "$want" = "$got" ] || die "checksum mismatch (expected $want, got $got)"
            info "sha256 verified"
        else
            warn "no .sha256 file found next to the tarball; skipping checksum verification"
        fi
    fi

    mkdir "$work/stage"
    tar -xzf "$work/ui.tar.gz" --no-same-owner -C "$work/stage" || die "could not unpack $src"
    [ -f "$work/stage/index.html" ] || die "tarball has no index.html at its top level"
    [ -f "$work/stage/VERSION" ] || echo "${VERSION}" > "$work/stage/VERSION"
    touch "$work/stage/.pfsense-open-ui"
    [ -d "$work/stage/companion" ] && mv "$work/stage/companion" "$work/companion"

    # Keep a customised config.toml across upgrades (it is the admin-owned base config).
    if [ -f "$TARGET/config.toml" ] && [ -f "$TARGET/.pfsense-open-ui" ]; then
        cp "$TARGET/config.toml" "$work/stage/config.toml"
        info "kept your existing config.toml"
    fi
    # Same for config.d/, the files config.toml can pull in with `include`.
    if [ -d "$TARGET/config.d" ] && [ -f "$TARGET/.pfsense-open-ui" ]; then
        rm -rf "$work/stage/config.d"
        cp -R "$TARGET/config.d" "$work/stage/config.d"
        info "kept your existing config.d/"
    fi

    previous=$(installed_version)
    if [ -e "$TARGET" ] && [ ! -f "$TARGET/.pfsense-open-ui" ]; then
        die "$TARGET exists and was not created by this installer; use --dir to pick another folder"
    fi
    # Swap in place: new tree goes next to the old one, then two renames.
    new="$WEBROOT/.$DIR_NAME.new"; old="$WEBROOT/.$DIR_NAME.old"
    rm -rf "$new" "$old"
    mv "$work/stage" "$new" 2>/dev/null || { cp -R "$work/stage" "$new"; }
    chown -R root:wheel "$new"; chmod -R go+rX "$new"
    [ -d "$TARGET" ] && mv "$TARGET" "$old"
    mv "$new" "$TARGET"
    rm -rf "$old"

    [ "$ENABLE_JWT" -eq 1 ] && enable_jwt
    install_companion "$work/companion"

    info "installed version $(installed_version) in $TARGET (was: $previous)"
    say ""
    say "Open the UI and sign in with your pfSense admin account:"
    list_urls
    say ""
    say "Upgrade:    re-run the install command (your config.toml and config.d/ are kept)"
    say "Uninstall:  sh install.sh uninstall --yes"
}

case "$ACTION" in
    install)   do_install ;;
    uninstall) do_uninstall ;;
    status)    do_status ;;
esac
