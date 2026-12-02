#!/bin/sh
# Installs (or uninstalls) a Mainsail .js tweak.
# Auto detects COSMOS (Moonraker, run as root) vs standard
# (nginx, run as the printer user). Override with MODE=cosmos|standard.
#
# Usage:
#   sh install.sh                 install custom.js
#   sh install.sh --light         install webcam-light.js (case light button only)
#   sh install.sh --uninstall     uninstall (whichever file is installed)
#   sh install.sh --reapply       COSMOS: reinstall the previously installed
#                                 tweak if an OS update undid it
#   Flag: --no-restart            COSMOS: skip automatic Klipper restart
#
# On COSMOS the installer keeps a persistent copy of itself, the JS files and a
# reapply.cfg in <config>/mainsail-tweaks/ (survives OS updates, unlike .theme),
# and adds "[include mainsail-tweaks/reapply.cfg]" to printer.cfg so the tweak is
# reapplied at every Klipper start so it survives OS updates. Uninstall removes it again.
#
# Env overrides: MODE, JS_FILE, CONFIG_DIR, WWW_INDEX (COSMOS),
#                WWW_DIR (standard), INIT_SCRIPT (COSMOS)
set -e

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
KEEP_NAME="mainsail-tweaks"
THEME_URL_BASE="/server/files/config/$KEEP_NAME"
MARK_BEGIN="# custom.js hook begin"
MARK_END="# custom.js hook end"
CFG_BEGIN="# mainsail-tweaks include begin"
CFG_END="# mainsail-tweaks include end"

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



# --- Args ---
ACTION=install
NO_RESTART=0
for arg in "$@"; do
    case "$arg" in
        --uninstall|-u) ACTION=uninstall ;;
        --install|-i) ;;
        --light) JS_FILE="webcam-light.js" ;;
        --reapply) ACTION=reapply; NO_RESTART=1 ;;
        --no-restart) NO_RESTART=1 ;;
        *) die "unknown argument '$arg' (use --install, --light, --uninstall, --reapply, or --no-restart)" ;;
    esac
done

# --- Reapply: decide whether anything needs doing ---
if [ "$ACTION" = "reapply" ]; then
    R_CONFIG="${CONFIG_DIR:-/etc/klipper/config}"
    R_KEEP="$R_CONFIG/$KEEP_NAME"
    R_INIT="${INIT_SCRIPT:-/etc/init.d/moonraker}"
    R_INDEX="${WWW_INDEX:-/var/www/mainsail/index.html}"
    R_THEME="$R_CONFIG/mainsail-tweaks"

    [ -f "$R_INIT" ] || exit 0
    [ -f "$R_KEEP/installed" ] || exit 0
    JS_FILE="$(head -n 1 "$R_KEEP/installed" | tr -d '\r\n ')"
    [ -n "$JS_FILE" ] || exit 0

    if grep -qF " $R_INDEX " /proc/mounts \
        && grep -qF "$THEME_URL_BASE/$JS_FILE" "$R_INDEX" \
        && grep -qxF "$MARK_BEGIN" "$R_INIT" \
        && grep -qF "$R_THEME/$JS_FILE" "$R_INIT" \
        && [ -f "$R_THEME/$JS_FILE" ]; then
        info "$JS_FILE already active."
        exit 0
    fi
    warn "$JS_FILE is not fully active, reinstalling."
    ACTION=install
fi

JS_FILE="${JS_FILE:-custom.js}"
THEME_URL="$THEME_URL_BASE/$JS_FILE"
SCRIPT_TAG="<script src=\"$THEME_URL\" defer></script>"

strip_tag() {
    [ -f "$1" ] || return 0
    T="$(mktemp)"
    sed 's|<script src="/server/files/config/mainsail-tweaks/[^"]*\.js" defer></script>||' "$1" > "$T"
    if grep -qF "$THEME_URL_BASE/" "$T"; then
        rm -f "$T"
        die "failed to remove the script tag from $1 (nothing was changed)"
    fi
    cat "$T" > "$1"
    rm -f "$T"
}

strip_hook() {
    grep -qxF "$MARK_BEGIN" "$INIT_SCRIPT" || return 0
    [ "$(grep -cxF "$MARK_BEGIN" "$INIT_SCRIPT")" -eq 1 ] || die "found more than one begin marker in $INIT_SCRIPT; remove the hook by hand (nothing was changed)"
    grep -qxF "$MARK_END" "$INIT_SCRIPT" || die "found the begin marker but no end marker in $INIT_SCRIPT; remove the hook by hand (nothing was changed)"
    T="$(mktemp)"
    awk -v b="$MARK_BEGIN" -v e="$MARK_END" '
        $0 == b { skip = 1; next }
        $0 == e { skip = 0; next }
        !skip' "$INIT_SCRIPT" > "$T"
    if grep -q "$MARK_BEGIN" "$T" || grep -q "$MARK_END" "$T"; then
        rm -f "$T"
        die "failed to remove the boot hook; $INIT_SCRIPT was left untouched."
    fi
    cat "$T" > "$INIT_SCRIPT"
    rm -f "$T"
}

# --- Detect mode ---
if [ "${MODE:-auto}" = "auto" ]; then
    if [ -f "${INIT_SCRIPT:-/etc/init.d/moonraker}" ]; then
        MODE=cosmos
    else
        MODE=standard
    fi
fi
case "$MODE" in
    cosmos|standard) ;;
    *) die "MODE must be 'cosmos' or 'standard' (got '$MODE')" ;;
esac

# =====================================================================
#  COSMOS (Moonraker; root)
# =====================================================================

cosmos_persist() {
    KEEP_DIR="$CONFIG_DIR/$KEEP_NAME"
    mkdir -p "$KEEP_DIR"

    if [ ! "$SELF" -ef "$KEEP_DIR/install.sh" ]; then
        cp "$SELF" "$KEEP_DIR/install.sh"
    fi
    chmod +x "$KEEP_DIR/install.sh"

    for F in custom.js webcam-light.js; do
        if [ -f "$SCRIPT_DIR/$F" ] && [ ! "$SCRIPT_DIR/$F" -ef "$KEEP_DIR/$F" ]; then
            cp "$SCRIPT_DIR/$F" "$KEEP_DIR/$F"
        fi
    done

    echo "$JS_FILE" > "$KEEP_DIR/installed"

    cat > "$KEEP_DIR/reapply.cfg" <<CFG
[gcode_shell_command reapply_tweak]
command: sh $KEEP_DIR/install.sh --reapply
timeout: 30.0
verbose: True

[delayed_gcode AUTO_REAPPLY_TWEAK]
initial_duration: 6.0
gcode:
    RUN_SHELL_COMMAND CMD=reapply_tweak
CFG
}

cosmos_cfg_add() {
    PRINTER_CFG="$CONFIG_DIR/printer.cfg"
    INCLUDE_LINE="[include $KEEP_NAME/reapply.cfg]"

    if [ ! -f "$PRINTER_CFG" ]; then
        warn "$PRINTER_CFG not found; add '$INCLUDE_LINE' by hand."
        return 0
    fi
    if grep -qxF "$INCLUDE_LINE" "$PRINTER_CFG"; then
        info "printer.cfg already includes $KEEP_NAME/reapply.cfg."
        return 0
    fi

    cp "$PRINTER_CFG" "$PRINTER_CFG.tweaks.bak"
    T="$(mktemp)"
    { echo "$CFG_BEGIN"; echo "$INCLUDE_LINE"; echo "$CFG_END"; cat "$PRINTER_CFG"; } > "$T"
    if ! grep -qxF "$INCLUDE_LINE" "$T"; then
        rm -f "$T"
        die "failed to build the new printer.cfg ($PRINTER_CFG was left untouched)"
    fi
    cat "$T" > "$PRINTER_CFG"
    rm -f "$T"
    info "Added the include to $PRINTER_CFG."
}

cosmos_cfg_remove() {
    PRINTER_CFG="$CONFIG_DIR/printer.cfg"
    [ -f "$PRINTER_CFG" ] || return 0

    if grep -qxF "$CFG_BEGIN" "$PRINTER_CFG"; then
        grep -qxF "$CFG_END" "$PRINTER_CFG" || die "found the begin marker but no end marker in $PRINTER_CFG; remove the include by hand (nothing was changed)"
        T="$(mktemp)"
        awk -v b="$CFG_BEGIN" -v e="$CFG_END" '
            $0 == b { skip = 1; next }
            $0 == e { skip = 0; next }
            !skip' "$PRINTER_CFG" > "$T"
        if grep -qxF "$CFG_BEGIN" "$T" || grep -qxF "$CFG_END" "$T"; then
            rm -f "$T"
            die "failed to remove the include; $PRINTER_CFG was left untouched."
        fi
        cat "$T" > "$PRINTER_CFG"
        rm -f "$T"
        rm -f "$PRINTER_CFG.tweaks.bak"
        info "Removed the include from $PRINTER_CFG."
    fi

    if grep -qF "$KEEP_NAME/reapply.cfg" "$PRINTER_CFG"; then
        warn "Note: $PRINTER_CFG still has an include you added by hand; remove it yourself."
    fi
}

cosmos_install() {
    CONFIG_DIR="${CONFIG_DIR:-/etc/klipper/config}"
    WWW_INDEX="${WWW_INDEX:-/var/www/mainsail/index.html}"
    INIT_SCRIPT="${INIT_SCRIPT:-/etc/init.d/moonraker}"
    THEME_DIR="$CONFIG_DIR/mainsail-tweaks"
    TARGET="$THEME_DIR/$JS_FILE"

    [ "$(id -u)" -eq 0 ] || die "run as root for COSMOS"
    [ -f "$SCRIPT_DIR/$JS_FILE" ] || die "$JS_FILE not found in $SCRIPT_DIR"
    [ -d "$CONFIG_DIR" ] || die "$CONFIG_DIR not found (is this COSMOS?)"
    [ -f "$WWW_INDEX" ] || die "$WWW_INDEX not found (Mainsail index.html)"
    [ -f "$INIT_SCRIPT" ] || die "$INIT_SCRIPT not found (can not survive reboots)"

    HOOK_PRESENT=0
    if grep -qxF "$MARK_BEGIN" "$INIT_SCRIPT"; then
        if grep -qF "$TARGET" "$INIT_SCRIPT"; then
            HOOK_PRESENT=1
        else
            info "Switching boot hook to $JS_FILE."
            strip_hook
        fi
    elif ! grep -q 'addons init' "$INIT_SCRIPT"; then
        die "no 'addons init' line in $INIT_SCRIPT"
    fi

    mkdir -p "$THEME_DIR"
    if [ ! "$SCRIPT_DIR/$JS_FILE" -ef "$TARGET" ]; then
        cp "$SCRIPT_DIR/$JS_FILE" "$TARGET"
    fi

    cosmos_persist

    if [ "$HOOK_PRESENT" -eq 0 ]; then
        cp "$INIT_SCRIPT" "$INIT_SCRIPT.bak"

        HOOK_FILE="$(mktemp)"
        NEW_INIT="$(mktemp)"
        trap 'rm -f "$HOOK_FILE" "$NEW_INIT"' EXIT

        cat > "$HOOK_FILE" <<HOOK
$MARK_BEGIN
if [ -f "$TARGET" ]; then
    umount "$WWW_INDEX" 2>/dev/null || true
    sed 's|</body>|$SCRIPT_TAG</body>|' "$WWW_INDEX" > "$THEME_DIR/index.html"
    mount --bind "$THEME_DIR/index.html" "$WWW_INDEX"
fi
$MARK_END
HOOK

        awk -v hook="$HOOK_FILE" '
            { print }
            !done && /addons init/ {
                while ((getline l < hook) > 0) print l
                close(hook)
                done = 1
            }' "$INIT_SCRIPT" > "$NEW_INIT"
        cat "$NEW_INIT" > "$INIT_SCRIPT"

        if ! grep -qxF "$MARK_BEGIN" "$INIT_SCRIPT"; then
            cat "$INIT_SCRIPT.bak" > "$INIT_SCRIPT"
            die "failed to add the boot hook; $INIT_SCRIPT was restored."
        fi
    fi

    if grep -qF " $WWW_INDEX " /proc/mounts; then
        umount "$WWW_INDEX" || die "could not unmount $WWW_INDEX (something is using it?)"
    fi

    if grep -qF "$THEME_URL" "$WWW_INDEX"; then
        die "$WWW_INDEX already contains the script tag; refusing to inject it twice."
    fi

    sed "s|</body>|$SCRIPT_TAG</body>|" "$WWW_INDEX" > "$THEME_DIR/index.html"
    grep -qF "$THEME_URL" "$THEME_DIR/index.html" || die "could not inject the script tag into $WWW_INDEX (no </body> found?)"

    mount --bind "$THEME_DIR/index.html" "$WWW_INDEX"
    grep -qF "$THEME_URL" "$WWW_INDEX" || die "bind mount did not take effect on $WWW_INDEX"

    ok "Installed $JS_FILE (COSMOS)! Hard refresh Mainsail (Ctrl + Shift + R)."
    cosmos_cfg_add
    restart_klipper
}

cosmos_uninstall() {
    CONFIG_DIR="${CONFIG_DIR:-/etc/klipper/config}"
    WWW_INDEX="${WWW_INDEX:-/var/www/mainsail/index.html}"
    INIT_SCRIPT="${INIT_SCRIPT:-/etc/init.d/moonraker}"
    KEEP_DIR="$CONFIG_DIR/$KEEP_NAME"

    [ "$(id -u)" -eq 0 ] || die "run as root for COSMOS"
    [ -f "$INIT_SCRIPT" ] || die "$INIT_SCRIPT not found"

    if grep -qF " $WWW_INDEX " /proc/mounts; then
        umount "$WWW_INDEX" || die "could not unmount $WWW_INDEX (something is using it?)"
        info "Unmounted $WWW_INDEX."
    fi

    if grep -qxF "$MARK_BEGIN" "$INIT_SCRIPT"; then
        strip_hook
        info "Removed the boot hook from $INIT_SCRIPT."
    else
        info "No boot hook found in $INIT_SCRIPT (already removed?)."
    fi

    rm -rf "$KEEP_DIR"
    rm -f "$INIT_SCRIPT.bak"

    ok "Uninstalled. Hard refresh Mainsail (Ctrl + Shift + R)."
    cosmos_cfg_remove
    restart_klipper
}

# =====================================================================
#  Standard Mainsail (nginx; printer user)
# =====================================================================
standard_install() {
    WWW_DIR="${WWW_DIR:-$HOME/mainsail}"
    CONFIG_DIR="${CONFIG_DIR:-$HOME/printer_data/config}"
    WWW_INDEX="$WWW_DIR/index.html"
    THEME_DIR="$CONFIG_DIR/mainsail-tweaks"
    TARGET="$THEME_DIR/$JS_FILE"

    [ -f "$SCRIPT_DIR/$JS_FILE" ] || die "$JS_FILE not found in $SCRIPT_DIR"
    [ -f "$WWW_INDEX" ] || die "$WWW_INDEX not found (set WWW_DIR to Mainsail's nginx root)"
    [ -d "$CONFIG_DIR" ] || die "$CONFIG_DIR not found (set CONFIG_DIR to printer_data/config)"
    grep -q '</body>' "$WWW_INDEX" || die "no </body> in $WWW_INDEX"
    [ -w "$WWW_INDEX" ] || die "$WWW_INDEX is not writable by $(id -un)"

    mkdir -p "$THEME_DIR"
    if [ ! "$SCRIPT_DIR/$JS_FILE" -ef "$TARGET" ]; then
        cp "$SCRIPT_DIR/$JS_FILE" "$TARGET"
    fi

    if grep -qF "$THEME_URL" "$WWW_INDEX"; then
        info "Script tag for $JS_FILE already present in $WWW_INDEX."
    else
        cp "$WWW_INDEX" "$WWW_INDEX.bak"
        TMP="$(mktemp)"
        trap 'rm -f "$TMP"' EXIT
        sed 's|<script src="/server/files/config/mainsail-tweaks/[^"]*\.js" defer></script>||' "$WWW_INDEX" | sed "s|</body>|$SCRIPT_TAG</body>|" > "$TMP"
        grep -qF "$THEME_URL" "$TMP" || die "failed to inject the script tag"
        cat "$TMP" > "$WWW_INDEX"
    fi

    ok "Installed $JS_FILE (standard)! Hard refresh Mainsail (Ctrl + Shift + R)."
}

standard_uninstall() {
    WWW_DIR="${WWW_DIR:-$HOME/mainsail}"
    CONFIG_DIR="${CONFIG_DIR:-$HOME/printer_data/config}"
    WWW_INDEX="$WWW_DIR/index.html"
    THEME_DIR="$CONFIG_DIR/mainsail-tweaks"

    [ -f "$WWW_INDEX" ] || die "$WWW_INDEX not found (set WWW_DIR)"
    [ -w "$WWW_INDEX" ] || die "$WWW_INDEX is not writable by $(id -un)"

    if grep -qF "$THEME_URL_BASE/" "$WWW_INDEX"; then
        strip_tag "$WWW_INDEX"
        info "Removed the script tag from $WWW_INDEX."
    else
        info "No script tag found in $WWW_INDEX (already removed?)."
    fi

    rm -rf "$THEME_DIR"
    rm -f "$WWW_INDEX.bak"

    ok "Uninstalled. Hard refresh Mainsail (Ctrl + Shift + R)."
}

# =====================================================================
#  Dispatch
# =====================================================================
if [ "$MODE" = "cosmos" ]; then
    if [ "$ACTION" = "install" ]; then cosmos_install; else cosmos_uninstall; fi
else
    if [ "$ACTION" = "install" ]; then standard_install; else standard_uninstall; fi
fi
