#!/bin/sh
# Configures ustreamer resolution/FPS on OpenCentauri COSMOS and persists
# settings across OS updates via <config>/webcam-tweaks/reapply.cfg.
#
# Usage:
#   sh webcam-config.sh                    (uses SETTINGS below)
#   sh webcam-config.sh 1280x720 30        (overrides SETTINGS via CLI)
#   sh webcam-config.sh --uninstall        (reverts ustreamer & removes cfg hook)
#   Flag: --no-restart                     (skip automatic Klipper restart)
set -e

# =====================================================================
#  SETTINGS
# =====================================================================
RES="1280x720"     # native CC2 MJPG modes: 1280x720, 800x600, 640x480, 640x360
FPS="30"           # supported FPS values: 5, 7, 10, 15, 20, 25, 30
INIT_SCRIPT="/etc/init.d/ustreamer"
CONFIG_DIR="/etc/klipper/config"
KEEP_NAME="webcam-tweaks"
CFG_BEGIN="# webcam-tweaks include begin"
CFG_END="# webcam-tweaks include end"

# =====================================================================
#  SCRIPT
# =====================================================================
if [ -t 1 ]; then
    C_RED='\033[0;31m'
    C_GREEN='\033[0;32m'
    C_YELLOW='\033[0;33m'
    C_CYAN='\033[0;36m'
    C_BOLD='\033[1m'
    C_RESET='\033[0m'
else
    C_RED=''; C_GREEN=''; C_YELLOW=''; C_CYAN=''; C_BOLD=''; C_RESET=''
fi

info() { printf "${C_CYAN}%s${C_RESET}\n" "$1"; }
ok()   { printf "${C_GREEN}${C_BOLD}%s${C_RESET}\n" "$1"; }
warn() { printf "${C_YELLOW}%s${C_RESET}\n" "$1"; }
die()  { printf "${C_RED}Error: %s${C_RESET}\n" "$1" >&2; exit 1; }

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
SELF="$SCRIPT_DIR/$(basename "$0")"
KEEP_DIR="$CONFIG_DIR/$KEEP_NAME"
PRINTER_CFG="$CONFIG_DIR/printer.cfg"
INCLUDE_LINE="[include $KEEP_NAME/reapply.cfg]"

restart_klipper() {
    [ "${NO_RESTART:-0}" -eq 1 ] && return 0

    MR_HOST=""
    for H in 127.0.0.1 127.0.0.1:7125; do
        if curl -fsS "$H/printer/info" >/dev/null 2>&1; then
            MR_HOST="$H"
            break
        fi
    done

    if [ -z "$MR_HOST" ]; then
        warn "Could not reach Moonraker to restart Klipper — run RESTART in Mainsail."
        return 0
    fi

    STATE="$(curl -fsS "$MR_HOST/printer/objects/query?print_stats" 2>/dev/null || true)"
    case "$STATE" in
        *'"state": "printing"'*|*'"state": "paused"'*)
            warn "Printer is currently active — skipping Klipper restart. Run RESTART manually when idle."
            return 0
            ;;
    esac

    if curl -fsS -X POST -d "" "$MR_HOST/printer/restart" >/dev/null 2>&1; then
        info "Restarted Klipper."
    else
        warn "Could not restart Klipper — run RESTART in Mainsail."
    fi
}



persist_and_hook() {
    mkdir -p "$KEEP_DIR"

    if [ ! "$SELF" -ef "$KEEP_DIR/webcam-config.sh" ]; then
        cp "$SELF" "$KEEP_DIR/webcam-config.sh"
    fi
    chmod +x "$KEEP_DIR/webcam-config.sh"

    cat > "$KEEP_DIR/reapply.cfg" <<CFG
[gcode_shell_command fix_webcam_fps]
command: sh -c 'grep -q -- "-r ${RES}" /etc/init.d/ustreamer && grep -q -- "-f ${FPS}" /etc/init.d/ustreamer || sh "${KEEP_DIR}/webcam-config.sh" ${RES} ${FPS} --no-restart'
timeout: 10.0
verbose: True

[delayed_gcode AUTO_FIX_WEBCAM]
initial_duration: 5.0
gcode:
    RUN_SHELL_COMMAND CMD=fix_webcam_fps
CFG

    [ -f "$PRINTER_CFG" ] || return 0
    if ! grep -qxF "$INCLUDE_LINE" "$PRINTER_CFG"; then
        TMP_CFG="$(mktemp)"
        { echo "$CFG_BEGIN"; echo "$INCLUDE_LINE"; echo "$CFG_END"; cat "$PRINTER_CFG"; } > "$TMP_CFG"
        grep -qxF "$INCLUDE_LINE" "$TMP_CFG" || { rm -f "$TMP_CFG"; die "failed to update $PRINTER_CFG"; }
        cat "$TMP_CFG" > "$PRINTER_CFG"
        rm -f "$TMP_CFG"
    fi
}

remove_hook() {
    rm -rf "$KEEP_DIR"
    [ -f "$PRINTER_CFG" ] || return 0
    if grep -qxF "$CFG_BEGIN" "$PRINTER_CFG"; then
        TMP_CFG="$(mktemp)"
        awk -v b="$CFG_BEGIN" -v e="$CFG_END" '
            $0 == b { skip = 1; next }
            $0 == e { skip = 0; next }
            !skip' "$PRINTER_CFG" > "$TMP_CFG"
        cat "$TMP_CFG" > "$PRINTER_CFG"
        rm -f "$TMP_CFG"
    fi
}

# --- Parse args ---
ACTION=install
NO_RESTART=0
POS_ARGS=""
for arg in "$@"; do
    case "$arg" in
        --uninstall|-u) ACTION=uninstall ;;
        --no-restart) NO_RESTART=1 ;;
        -*) die "unknown option '$arg'" ;;
        *) POS_ARGS="$POS_ARGS $arg" ;;
    esac
done
set -- $POS_ARGS

# --- Checks ---
[ "$(id -u)" -eq 0 ] || die "run as root"
[ -f "$INIT_SCRIPT" ] || die "$INIT_SCRIPT not found (is this COSMOS?)"

# --- Handle --uninstall ---
if [ "$ACTION" = "uninstall" ]; then
    [ -f "$INIT_SCRIPT.bak" ] || die "no backup found at $INIT_SCRIPT.bak"
    cat "$INIT_SCRIPT.bak" > "$INIT_SCRIPT"
    rm -f "$INIT_SCRIPT.bak"
    chmod +x "$INIT_SCRIPT"
    "$INIT_SCRIPT" restart
    remove_hook
    ok "Uninstalled $KEEP_NAME and restored original $INIT_SCRIPT."
    restart_klipper
    exit 0
fi

# Allow positional CLI arguments to override SETTINGS
RES="${1:-$RES}"
FPS="${2:-$FPS}"

case "$RES" in
    *[!0-9x]*|""|*x*x*|x*|*x)
        die "invalid resolution '$RES' (expected WIDTHxHEIGHT, e.g. 1280x720)"
        ;;
esac

case "$FPS" in
    *[!0-9]*|"")
        die "invalid FPS '$FPS' (expected a positive integer, e.g. 30)"
        ;;
esac

# --- Backup original ---
if [ ! -f "$INIT_SCRIPT.bak" ]; then
    cp "$INIT_SCRIPT" "$INIT_SCRIPT.bak"
fi

# --- Update USTREAMER_ARGS ---
TMP_SCRIPT="$(mktemp)"
trap 'rm -f "$TMP_SCRIPT"' EXIT

sed "s/\(-r \)[0-9][0-9]*x[0-9][0-9]*/\1$RES/; s/\(-f \)[0-9][0-9]*/\1$FPS/" "$INIT_SCRIPT" > "$TMP_SCRIPT"

grep -q -- "-r $RES" "$TMP_SCRIPT" || die "failed to update resolution in $INIT_SCRIPT"
grep -q -- "-f $FPS" "$TMP_SCRIPT" || die "failed to update FPS in $INIT_SCRIPT"

cat "$TMP_SCRIPT" > "$INIT_SCRIPT"
chmod +x "$INIT_SCRIPT"

# --- Restart service & persist ---
"$INIT_SCRIPT" restart
persist_and_hook

ok "Updated ustreamer to ${RES} @ ${FPS} FPS."
info "Persisted in $KEEP_DIR and linked in $PRINTER_CFG."
restart_klipper
