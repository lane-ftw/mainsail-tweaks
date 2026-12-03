# Mainsail Tweaks

![Mainsail Tweaks](pic.png)
<br>
Adds a bunch of stuff to Mainsail's UI. Turn each feature on or off and reorder them in `custom.js`.<br>
Built for **OpenCentauri COSMOS**; should work on standard Mainsail (nginx), untested. Installer handles both.

- **Left:** individually configurable icon shortcuts for sidebar pages and a case light toggle.
- **Right:** print progress (ring, percentage, and gauge), layer, ETA, time left, total time, filament weight, host load, memory, temperature, network, disk space, CPU/MEM gauges, free/used storage gauges, clock, and uptime.
- **Buttons:** customizable Upload & Print and Emergency Stop buttons, including icon size, label, font size, and layout.

A case light button is also added to each webcam panel, and the sidebar is closed once per page load.

Also included: a light only mode (`webcam-light.js` via `sh install.sh --light`) and `webcam-config.sh` for setting ustreamer resolution and FPS on COSMOS.
## Compatibility

| Setup | Command | Root | Survives updates? |
|---|---|---|---|
| COSMOS (Moonraker) | `sh install.sh` | yes | **Yes** - auto reapplies on Klipper startup via `mainsail-tweaks/reapply.cfg` (uses built in `gcode_shell_command`) |
| COSMOS, case light only | `sh install.sh --light` | yes | **Yes** - auto reapplies on Klipper startup via `mainsail-tweaks/reapply.cfg` |
| COSMOS, webcam res/FPS | `sh webcam-config.sh` | yes | **Yes** - auto reapplies on Klipper startup via `webcam-tweaks/reapply.cfg` |
| Standard Mainsail (nginx) | `sh install.sh` | no | **No** - Mainsail updates overwrite `index.html`; rerun `sh install.sh` after updating (doesn't ship with `gcode_shell_command`) |
| Standard, case light only | `sh install.sh --light` | no | **No** - Mainsail updates overwrite `index.html`; rerun `sh install.sh --light` after updating |


## How COSMOS Persistence Works

**COSMOS:** Runs as **root** and edits `/etc/init.d/moonraker` (for UI tweaks) and `/etc/init.d/ustreamer` (for webcam resolution/FPS).

On COSMOS, Moonraker serves Mainsail directly (no nginx) from a read only location (`/var/www/mainsail/index.html`), so `index.html` can't be edited directly. The installer works around that with a boot time bind mount.

Because firmware updates overwrite `/etc/init.d/` and `/var/www/` while preserving `/etc/klipper/config/`, both scripts keep copies inside `/etc/klipper/config/mainsail-tweaks/` and `/etc/klipper/config/webcam-tweaks/` and add `[include ...]` hooks to `printer.cfg`. On the first boot after an OS update, Klipper automatically detects the reset and reapplies your tweaks.

## Install

Copy this folder to the printer and run one of:

```sh
sh install.sh          # full tweaks (custom.js)
sh install.sh --light  # case light button only (webcam-light.js)
```
<details>
<summary><strong>One line install commands</strong></summary>

Download, install, and clean up temporary files in a single command run from your printer.

**Full UI tweaks (`install.sh`):**
```sh
rm -rf /tmp/mainsail-tweaks && mkdir -p /tmp/mainsail-tweaks && curl -fsSL https://github.com/lane-ftw/mainsail-tweaks/archive/refs/heads/main.tar.gz | tar -xz -C /tmp/mainsail-tweaks && sh /tmp/mainsail-tweaks/*/install.sh && rm -rf /tmp/mainsail-tweaks
```

**Case light button only (`--light`):**
```sh
rm -rf /tmp/mainsail-tweaks && mkdir -p /tmp/mainsail-tweaks && curl -fsSL https://github.com/lane-ftw/mainsail-tweaks/archive/refs/heads/main.tar.gz | tar -xz -C /tmp/mainsail-tweaks && sh /tmp/mainsail-tweaks/*/install.sh --light && rm -rf /tmp/mainsail-tweaks
```

**Webcam resolution & FPS (720p/30) (`webcam-config.sh`):**
```sh
rm -rf /tmp/mainsail-tweaks && mkdir -p /tmp/mainsail-tweaks && curl -fsSL https://github.com/lane-ftw/mainsail-tweaks/archive/refs/heads/main.tar.gz | tar -xz -C /tmp/mainsail-tweaks && sh /tmp/mainsail-tweaks/*/webcam-config.sh && rm -rf /tmp/mainsail-tweaks
```

**Full UI tweaks + webcam resolution & FPS (720p/30):**
```sh
rm -rf /tmp/mainsail-tweaks && mkdir -p /tmp/mainsail-tweaks && curl -fsSL https://github.com/lane-ftw/mainsail-tweaks/archive/refs/heads/main.tar.gz | tar -xz -C /tmp/mainsail-tweaks && sh /tmp/mainsail-tweaks/*/install.sh --no-restart && sh /tmp/mainsail-tweaks/*/webcam-config.sh && rm -rf /tmp/mainsail-tweaks
```

</details>




The script restarts Klipper, and you need to hard refresh Mainsail (`Ctrl+Shift+R`).

The installer checks that the expected paths exist, backs up `/etc/init.d/moonraker` (COSMOS) or `index.html` (standard), and makes no changes if anything looks wrong.

Running the installer again with the other flag switches which file is installed; you don't need to uninstall first.

## Uninstall

**UI tweaks (`install.sh`):**

```sh
# COSMOS 
sh /etc/klipper/config/mainsail-tweaks/install.sh --uninstall

# Standard Mainsail (from your downloaded folder)
sh install.sh --uninstall
```

- **COSMOS:** Removes the bind mount, `/etc/init.d/moonraker` boot hook, `printer.cfg` include, and `/etc/klipper/config/mainsail-tweaks/`.
- **Standard:** Strips the `<script>` tag from `index.html` and removes `~/printer_data/config/mainsail-tweaks/`.

**Webcam resolution / FPS (`webcam-config.sh`):**

```sh
sh /etc/klipper/config/webcam-tweaks/webcam-config.sh --uninstall
```

Restores the original `/etc/init.d/ustreamer` backup, restarts `ustreamer`, and removes the `printer.cfg` include and `/etc/klipper/config/webcam-tweaks/`.


## Configure

Everything is at the top of `custom.js`. After editing, update `/etc/klipper/config/mainsail-tweaks/custom.js` (or run `sh install.sh` again) and hard refresh.

### Blocks

`LEFT_BLOCKS` and `RIGHT_BLOCKS` are lists of block names. Comment a line out to turn that block off, or move lines to reorder them.

A block that is off also stops fetching its data when that data isn't needed by another enabled feature.

| Group | Blocks | Notes |
|---|---|---|
| Sidebar | `nav:/`, `nav:/cam`, `nav:/console`, `nav:/heightmap`, `nav:/files`, `nav:/viewer`, `nav:/history`,`nav:/timelapse` `nav:/config`, `light` | One `nav:` line per sidebar page. Navigation icons hide under 600px. |
| Print | `printRing`, `printPct`, `layer`, `eta`, `left`, `total`, `weight`, `printGauge` | Only shown while printing or paused, and over 1264px wide. |
| Host | `load`, `mem`, `temp`, `net`, `disk`, `cpuGauge`, `memGauge`, `diskFreeGauge`, `diskUsedGauge` | Hide under 960px wide. |
| Clock | `clock`, `uptime` | Hide under 600px wide. `clock` displays time with uptime underneath; `uptime` displays uptime as its own block. |

### Disk blocks

`disk` shows free / total on internal storage.

`diskFreeGauge` and `diskUsedGauge` show the same storage information as a ring gauge with the corresponding figure underneath.

### Groups and visibility

`GROUPS` controls when each group is visible.

| Setting | Description |
|---|---|
| `hideBelow` | Minimum screen width in pixels. The group is hidden below this width. Set to `0` to never hide based on width. |
| `onlyWhilePrinting` | When `true`, the group is only displayed while printing or paused. |

Default breakpoints:

| Group | Hide below | Additional restriction |
|---|---:|---|
| `nav` | 600px | None |
| `light` | Never | None |
| `print` | 1264px | Printing or paused only |
| `host` | 960px | None |
| `clock` | 600px | None |

These are configurable independently of the block lists.

### Font sizes

All font sizes are configurable in pixels.

| Setting | Default | Description |
|---|---:|---|
| `TEXT_FONT_SIZE` | 12 | Text blocks: layer, ETA, left, total, filament weight, load, memory, temperature, network, disk, uptime, and print percentage. |
| `ESTOP_FONT_SIZE` | 0 | Emergency Stop button label. |
| `UPLOAD_FONT_SIZE` | 0 | Upload & Print button label. |
| `GAUGE_LABEL_FONT_SIZE` | 9 | Small label underneath each gauge (CPU, MEM, FREE, USED, PRINT). |
| `GAUGE_NUMBER_FONT_SIZE` | 8.5 | Number displayed inside gauge rings. |
| `CLOCK_TIME_FONT_SIZE` | 14 | Clock time. |
| `CLOCK_UPTIME_FONT_SIZE` | 11 | Uptime displayed underneath the clock. |

For the Upload & Print and Emergency Stop buttons, a font size of `0` uses Mainsail's default sizing.

### Other options

| Setting | Default | Description |
|---|---|---|
| `STATS_INTERVAL_MS` | `5000` | Polling interval in milliseconds. Polling pauses while the browser tab is hidden. |
| `UPLOAD_LABEL` | `""` | Upload & Print button text. Empty for icon only. |
| `ESTOP_LABEL` | `""` | Emergency Stop button text. Empty for icon only. |
| `UPLOAD_ICON_SIZE` | `32` | Upload & Print icon size in pixels. |
| `ESTOP_ICON_SIZE` | `UPLOAD_ICON_SIZE` | Emergency Stop icon size in pixels. |
| `BUTTON_LABEL_LAYOUT` | `"beside"` | Button label position: `"beside"` or `"below"` the icon. |
| `TEXT_COLOR` | `""` | Text color on all blocks (Not Estop/Upload). Accepts any valid CSS color. Empty uses Mainsail's default. `"var(--color-primary)"` to use user's selected color. |
| `BOLD_TEXT` | `false` | Enables bold text on all text (Not Estop/Upload). |
| `BOLD_WEIGHT` | `500` | Font weight used when bold text is enabled. `500` matches the clock. |
| `TIME_FORMAT` | `"auto"` | Clock and ETA format: `"12"`, `"24"`, or `"auto"` (browser default). |
| `SHOW_UPTIME` | `true` | Shows the uptime line underneath the clock. Ignored if the `uptime` block is enabled. |
| `WEBCAM_LIGHT_BUTTON` | `true` | Enables the case light button inside each webcam panel. |
| `CLOSE_SIDEBAR_ON_LOAD` | `true` | Automatically closes the default sidebar once per page load. |

### Data sources

- Moonraker's `/machine/proc_stats` (memory, temperature, network, CPU, uptime).
- `/server/files/directory?path=gcodes` (free / used / total internal storage).
- Klipper's `system_stats` and `print_stats` (load, layers, print time).
- File metadata for the active print (layer count, height, slicer estimate, and Gcode progress information).

## Webcam

### Case light button

A bulb button in each webcam panel's header. Click it to flip the case light between 0% and 100%; the icon resyncs every `STATS_INTERVAL_MS` so changes made on the printer screen or another tab show up here too.

It reads state with `/printer/objects/query` and toggles with `SET_LED`.

Two ways to get it:

- **`custom.js`** (default install), built in and on by default. Turn it off with `WEBCAM_LIGHT_BUTTON`.
- **`webcam-light.js`**: the button on its own, none of the other UI tweaks. Install with `sh install.sh --light`.

Settings at the top of either file must match your `printer.cfg`:

| Setting | Default | Meaning |
|---|---|---|
| `LED_TYPE` | `"led"` | Config section type: `led`, `neopixel`, `dotstar`, etc. |
| `LED_NAME` | `"case"` | `[led case]` → `"case"` |
| `LED_CHANNEL` | `"WHITE"` | Channel the toggle sets: `WHITE`, `RED`, `GREEN`, or `BLUE`. |

### Resolution / FPS (`webcam-config.sh`)

As of COSMOS 26.11.0, resolution and FPS can be set in the `[camera]` section of `cosmos.conf` (resolutions `640x360`, `864x480`, `1280x720`; FPS `1`-`20`). `webcam-config.sh` is for FPS above that, since `cosmos.conf` only accepts up to 20 and the camera on a CC2 runs 30FPS fine.

COSMOS only script that pins ustreamer's FPS (and optionally resolution) in `/etc/init.d/ustreamer` and persists the setting across OS updates via `<config>/webcam-tweaks/reapply.cfg`. Works on 26.11+ and older firmware. Run as **root**:

```
sh webcam-config.sh 30              # set FPS (resolution stays as set in cosmos.conf)
sh webcam-config.sh 1280x720 30     # set resolution and FPS
sh webcam-config.sh                 # use the SETTINGS defaults (30 FPS)
sh webcam-config.sh --uninstall     # revert to original init script & remove cfg hook
```

- **Resolution:** leave it empty to keep what `cosmos.conf` sets (on older firmware, the stock value). Native CC2 MJPG modes: `1280x720`, `800x600`, `640x480`, `640x360` (COSMOS default: `864x480`).
- **Supported FPS:** `5`, `7`, `10`, `15`, `20`, `25`, `30` (COSMOS default: `10`).
- Backs up the original to `/etc/init.d/ustreamer.bak` on first run, then restarts ustreamer.
- Keeps a persistent copy in `/etc/klipper/config/webcam-tweaks/` and adds `[include webcam-tweaks/reapply.cfg]` to `printer.cfg` so Klipper automatically reapplies your FPS after an OS update.
- `--uninstall` copies the backup back, restarts ustreamer, and removes the `printer.cfg` hook.

COSMOS streams direct MJPEG rather than adaptive snapshots, so it doesn't expose a **Target FPS** field in Mainsail (Settings → Webcams)—the browser plays the stream at whatever FPS `ustreamer` outputs.

## License

GPLv3
