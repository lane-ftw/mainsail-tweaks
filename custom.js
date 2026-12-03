(function () {
  // =====================================================================
  //  SETTINGS
  // =====================================================================

  // ---- Case light: match these to your printer.cfg ----
  const LED_TYPE = "led";        // config section type: led, neopixel, dotstar...
  const LED_NAME = "case";       // e.g. [led case] -> "case"
  const LED_CHANNEL = "WHITE";   // channel the toggle sets: WHITE, RED, GREEN or BLUE

  // ---- Top bar blocks ----
  // Each name below is a block. Comment a line out (or delete it) to turn that block off;
  // move lines around to reorder them. A block that is off also stops fetching its data.
  //
  //   LEFT, after the printer name:
  //     nav:/path   one sidebar page shortcut per line, e.g. "nav:/cam" (the line's comment says
  //                 which page it is). Takes its icon and tooltip from Mainsail's sidebar.
  //     light       case light toggle
  //
  //   RIGHT, before the Upload / Estop buttons (shown left to right):
  //     printRing   progress ring                      } print blocks only show
  //     printPct    progress percentage                } while a print is running
  //     layer       Layer 412/900                       } or paused, and only on
  //     eta         ETA 02:27 AM                        } screens over 1264px wide
  //     left        Left 0:13:19                        }
  //     total       Total 1:23:45                       }
  //     weight      Weight 31.0 g (slicer's total filament weight for the file)
  //     printGauge  progress gauge (same style as CPU/MEM)
  //     load        host load average                  }
  //     mem         memory used                        } 
  //     temp        CPU temperature                    }
  //     net         network bandwidth                  }
  //     disk        free / total internal storage      }
  //     cpuGauge    CPU gauge                          }
  //     memGauge    MEM gauge                          }
  //     diskFreeGauge  free space gauge                }
  //     diskUsedGauge  used space gauge                }
  //     clock       local time, with host uptime stacked under it 
  //     uptime      host uptime as its own block, placeable anywhere. Adding it removes the
  //                 line under the clock automatically.
  const LEFT_BLOCKS = [
    "nav:/",          // Dashboard
    "nav:/cam",       // Webcam
    "nav:/console",   // Console
    "nav:/heightmap", // Heightmap
    "nav:/files",     // GCode Files
    "nav:/viewer",    // GCode Viewer
    "nav:/history",   // History
    "nav:/timelapse", // Time Lapse
    "nav:/config",    // Machine
    "light",
  ];
  const RIGHT_BLOCKS = [
    "printRing",
    "printPct",
    "layer",
    "eta",
    "left",
    "total",
    "weight",
    "load",
    "mem",
    "temp",
    "net",
    "disk",
    "printGauge",
    "cpuGauge",
    "memGauge",
    "diskFreeGauge",
    "diskUsedGauge",
    "clock",
    // "uptime",
  ];
  
  // ---- Groups ----
  // Every block belongs to a group. A group can hide below a screen width,
  // and can be shown only while printing. 
  //
  //   hideBelow          hide under this width in px (0 = never hide by width)
  //   onlyWhilePrinting  show only while printing or paused

  const GROUPS = {
    nav:   { hideBelow: 600 },
    light: { hideBelow: 0 },
    print: { hideBelow: 1264, onlyWhilePrinting: true },
    host:  { hideBelow: 960 },
    clock: { hideBelow: 600 },
  };
    // ---- Font sizes (px) ----
  const TEXT_FONT_SIZE = 12;           // text blocks: layer, eta, left, total, weight, load, mem, temp, net, disk, uptime, print %
  const ESTOP_FONT_SIZE = 0;           // Emergency Stop label (0 = automatic: Mainsail's 14px beside, 9px below)
  const UPLOAD_FONT_SIZE = 0;          // Upload & Print label (0 = automatic, same as above)
  const GAUGE_LABEL_FONT_SIZE = 9;     // small name/value under each gauge (CPU, MEM, FREE...)
  const GAUGE_NUMBER_FONT_SIZE = 8.5;  // number inside the gauge ring
  const CLOCK_TIME_FONT_SIZE = 14;     // clock time
  const CLOCK_UPTIME_FONT_SIZE = 11;   // uptime line under the clock
  
  // ---- Other options ----
  const STATS_INTERVAL_MS = 5000;      // how often to poll the printer (paused while the tab is hidden)
  // Upload & Print and Emergency Stop buttons: larger icon, and you choose the text.
  // Set a label to "" for an icon only button. (Under 960px wide Mainsail hides the text anyway.)
  // Mainsail's default is size 24 with "Upload & Print" / "Emergency Stop".
  const UPLOAD_LABEL = "";
  const UPLOAD_ICON_SIZE = 32;         // icon size in px
  const ESTOP_LABEL = "";
  const ESTOP_ICON_SIZE = UPLOAD_ICON_SIZE; // same size as the upload button by default
  const BUTTON_LABEL_LAYOUT = "beside"; // text "beside" the icon (as Mainsail has it) or "below" it
  const BOLD_TEXT = false;             // bold text on all text, like the clock's time
  const BOLD_WEIGHT = 500;             // weight used when BOLD_TEXT is on (500 = the clock's; 700 = bolder)
  const TEXT_COLOR = "";               // text color: any CSS color ("#ff8800", "orange",
                                       // "var(--color-primary)"); "" keeps Mainsail's default
  const TIME_FORMAT = "auto";          // clock and ETA: "12", "24", or "auto" (your browser's default)
  const SHOW_UPTIME = true;            // host uptime line under the clock (ignored if the "uptime" block is on)
  const WEBCAM_LIGHT_BUTTON = true;    // case light button inside each webcam panel
  const CLOSE_SIDEBAR_ON_LOAD = true;  // close the sidebar once per page load

  if (TEXT_COLOR && !CSS.supports("color", TEXT_COLOR)) {
    console.warn(`TEXT_COLOR "${TEXT_COLOR}" is not a valid CSS color; ignoring it.`);
  }

  // =====================================================================
  //  CASE LIGHT
  // =====================================================================
  const KLIPPER_OBJECT = `${LED_TYPE} ${LED_NAME}`;
  const ICON_OFF = "M12,2A7,7 0 0,1 19,9C19,11.38 17.81,13.47 16,14.74V17A1,1 0 0,1 15,18H9A1,1 0 0,1 8,17V14.74C6.19,13.47 5,11.38 5,9A7,7 0 0,1 12,2M9,21V20H15V21A1,1 0 0,1 14,22H10A1,1 0 0,1 9,21M12,4A5,5 0 0,0 7,9C7,11.05 8.23,12.81 10,13.58V16H14V13.58C15.77,12.81 17,11.05 17,9A5,5 0 0,0 12,4Z";
  const ICON_ON = "M12,6A6,6 0 0,1 18,12C18,14.22 16.79,16.16 15,17.2V19A1,1 0 0,1 14,20H10A1,1 0 0,1 9,19V17.2C7.21,16.16 6,14.22 6,12A6,6 0 0,1 12,6M14,21V22A1,1 0 0,1 13,23H11A1,1 0 0,1 10,22V21H14M20,11H23V13H20V11M1,11H4V13H1V11M13,1V4H11V1H13M4.92,3.5L7.05,5.64L5.63,7.05L3.5,4.93L4.92,3.5M16.95,5.63L19.07,3.5L20.5,4.93L18.37,7.05L16.95,5.63Z";

  let lightIsOn = null;

  function updateIcons(isOn) {
    lightIsOn = isOn;
    document.querySelectorAll(".custom-webcam-light-btn path, .custom-topbar-light path").forEach((path) => {
      path.setAttribute("d", isOn ? ICON_ON : ICON_OFF);
    });
    document.querySelectorAll(".custom-webcam-light-btn, .custom-topbar-light").forEach((btn) => {
      btn.title = isOn ? "Case Light: ON (click to turn off)" : "Case Light: OFF (click to turn on)";
    });
  }

  async function syncInitialState() {
    try {
      const res = await fetch(`/printer/objects/query?${encodeURIComponent(KLIPPER_OBJECT)}`);
      const data = await res.json();
      const colorData = data.result.status[KLIPPER_OBJECT]?.color_data?.[0] || [];
      updateIcons(colorData.some((v) => v > 0));
    } catch (e) {}
  }

  async function toggleCaseLight() {
    try {
      const res = await fetch(`/printer/objects/query?${encodeURIComponent(KLIPPER_OBJECT)}`);
      const data = await res.json();
      const colorData = data.result.status[KLIPPER_OBJECT]?.color_data?.[0] || [];

      const isOn = colorData.some((v) => v > 0);
      const nextState = !isOn;
      const newVal = nextState ? "1.00" : "0.00";

      const gcode = `SET_LED LED=${LED_NAME} ${LED_CHANNEL}=${newVal} SYNC=0 TRANSMIT=1`;

      await fetch(`/printer/gcode/script?script=${encodeURIComponent(gcode)}`, {
        method: "POST",
      });

      updateIcons(nextState);
    } catch (err) {
      console.error("Case light toggle failed:", err);
    }
  }

  // Light button inside each webcam panel
  function injectLightButtons() {
    const titles = document.querySelectorAll(".webcam-panel .v-toolbar__title");

    titles.forEach((titleEl) => {
      if (titleEl.querySelector(".custom-webcam-light-btn")) return;

      const subheading = titleEl.querySelector(".subheading");
      if (!subheading) return;

      titleEl.style.overflow = "visible";

      const btn = document.createElement("button");
      btn.type = "button";
      btn.setAttribute("retain-focus-on-click", "true");
      btn.className = "custom-webcam-light-btn v-icon notranslate ml-2 v-icon--link theme--dark";
      btn.title = "Toggle Case Light (0% / 100%)";

      btn.innerHTML = `
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" role="img" aria-hidden="true" class="v-icon__svg">
          <path d="${ICON_OFF}"></path>
        </svg>
      `;

      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        toggleCaseLight();
      });

      subheading.insertAdjacentElement("afterend", btn);
      if (lightIsOn !== null) updateIcons(lightIsOn);
      syncInitialState();
    });
  }

  // =====================================================================
  //  DATA
  // =====================================================================
  const SVG_NS = "http://www.w3.org/2000/svg";
  const GAUGE_R = 15;
  const GAUGE_C = 2 * Math.PI * GAUGE_R;

  const enabled = (name) => LEFT_BLOCKS.includes(name) || RIGHT_BLOCKS.includes(name);
  const anyEnabled = (...names) => names.some(enabled);

  // Only fetch what the enabled blocks actually use
  const STACK_UPTIME = SHOW_UPTIME && enabled("clock") && !enabled("uptime"); // uptime line under the clock
  const NEEDS_PROC = anyEnabled("mem", "temp", "net", "cpuGauge", "memGauge", "uptime") || STACK_UPTIME;
  const NEEDS_LOAD = anyEnabled("load");
  const NEEDS_PRINT = anyEnabled("printRing", "printPct", "printGauge", "layer", "eta", "left", "total", "weight");
  const NEEDS_LIGHT = anyEnabled("light") || WEBCAM_LIGHT_BUTTON;
  const NEEDS_DISK = anyEnabled("disk", "diskFreeGauge", "diskUsedGauge");

  let stats = null;      // latest parsed /machine/proc_stats
  let loadValue = null;  // latest Klipper system_stats.sysload
  let printInfo = null;  // set while printing/paused, else null
  let uptimeBase = null; // { seconds, at }
  let diskFree = null;   // free bytes on internal storage
  let diskUsed = null;   // used bytes on internal storage
  let diskTotal = null;  // total bytes on internal storage
  const metaCache = {};  // file metadata by filename

  function formatUptime(sec) {
    const d = Math.floor(sec / 86400);
    const h = Math.floor((sec % 86400) / 3600);
    const m = Math.floor((sec % 3600) / 60);
    if (d > 0) return `${d}d ${h}h ${m}m`;
    if (h > 0) return `${h}h ${m}m`;
    return `${m}m`;
  }

  const uptimeText = () =>
    uptimeBase ? `up ${formatUptime(uptimeBase.seconds + (Date.now() - uptimeBase.at) / 1000)}` : "";

  function formatBytes(b) {
    if (b < 1024) return `${Math.round(b)} B`;
    const kb = b / 1024;
    if (kb < 1024) return `${kb.toFixed(1)} kB`;
    const mb = kb / 1024;
    if (mb < 1024) return `${mb.toFixed(1)} MB`;
    return `${(mb / 1024).toFixed(1)} GB`;
  }

  // Hours and minutes in the chosen 12/24-hour format
  function formatClock(date) {
    const opts = { hour: "2-digit", minute: "2-digit" };
    if (TIME_FORMAT === "12") opts.hour12 = true;
    else if (TIME_FORMAT === "24") opts.hourCycle = "h23"; // avoids "24:05" at midnight
    return date.toLocaleTimeString([], opts);
  }

  function formatHMS(sec) {
    const t = Math.max(0, Math.floor(sec));
    const h = Math.floor(t / 3600);
    const m = Math.floor((t % 3600) / 60);
    const ss = t % 60;
    return `${h}:${String(m).padStart(2, "0")}:${String(ss).padStart(2, "0")}`;
  }

  function formatEta(ts) {
    const d = new Date(ts);
    const time = formatClock(d);
    if (d.toDateString() === new Date().toDateString()) return time;
    return `${d.toLocaleDateString([], { weekday: "short" })} ${time}`;
  }

  async function ensureMetadata(filename) {
    if (filename in metaCache) return;
    metaCache[filename] = {}; // placeholder so we only ask once per file
    try {
      const res = await fetch(`/server/files/metadata?filename=${encodeURIComponent(filename)}`);
      const r = (await res.json()).result;
      if (r) metaCache[filename] = r;
    } catch (e) {
      delete metaCache[filename];
    }
  }

  // Same sources Mainsail uses: print_stats.info first, then file metadata + current Z
  function computePrintInfo(ps, sd, gm, meta) {
    const isNum = (v) => typeof v === "number" && !Number.isNaN(v);
    const info = ps.info || {};
    const lh = isNum(meta.layer_height) ? meta.layer_height : null;
    const flh = isNum(meta.first_layer_height) ? meta.first_layer_height : lh;

    let total = isNum(info.total_layer) && info.total_layer > 0 ? info.total_layer : null;
    if (total === null && isNum(meta.layer_count) && meta.layer_count > 0) total = meta.layer_count;
    if (total === null && isNum(meta.object_height) && lh) {
      total = Math.ceil((meta.object_height - flh) / lh + 1);
    }

    let cur = isNum(info.current_layer) ? info.current_layer : null;
    const z = gm?.gcode_position?.[2];
    if (cur === null && lh && isNum(z)) cur = Math.max(0, Math.ceil((z - flh) / lh + 1));
    if (cur !== null && total !== null) cur = Math.min(cur, total);

    // Progress: position within the actual Gcode body if known, else Klipper's whole file progress
    let progress = null;
    if (isNum(sd?.file_position) && isNum(meta.gcode_start_byte) && isNum(meta.gcode_end_byte) && meta.gcode_end_byte > meta.gcode_start_byte) {
      progress = (sd.file_position - meta.gcode_start_byte) / (meta.gcode_end_byte - meta.gcode_start_byte);
    } else if (isNum(sd?.progress)) {
      progress = sd.progress;
    }
    if (progress !== null) progress = Math.max(0, Math.min(1, progress));

    let remaining = null;
    const printDur = ps.print_duration;
    if (ps.state === "printing" && isNum(printDur)) {
      if (isNum(meta.estimated_time) && meta.estimated_time > printDur) {
        remaining = meta.estimated_time - printDur;
      } else if (progress !== null && progress > 0.01 && printDur > 0) {
        // No slicer estimate, or the print has run past it: extrapolate from file progress
        remaining = printDur / progress - printDur;
      }
    }

    return {
      percent: progress !== null ? progress * 100 : null,
      paused: ps.state === "paused",
      layer: cur !== null ? (total !== null ? `${cur}/${total}` : `${cur}`) : "",
      eta: remaining !== null ? formatEta(Date.now() + remaining * 1000) : "",
      left: remaining !== null ? formatHMS(remaining) : "",
      total: isNum(ps.total_duration) ? formatHMS(ps.total_duration) : "",
      // Slicer's total filament weight for the file (same value as the G-Codes tab)
      weight: isNum(meta.filament_weight_total) && meta.filament_weight_total > 0
        ? `${meta.filament_weight_total.toFixed(1)} g`
        : "",
    };
  }

  // One Klipper query covers load, print info, and LED state, limited to the objects that are needed
  async function fetchPrinter() {
    const objects = [];
    if (NEEDS_LOAD) objects.push("system_stats");
    if (NEEDS_PRINT) objects.push("print_stats", "virtual_sdcard", "gcode_move");
    if (NEEDS_LIGHT) objects.push(KLIPPER_OBJECT);
    if (!objects.length) return;
    try {
      // encodeURIComponent each object, because "led case" contains a space
      const res = await fetch(`/printer/objects/query?${objects.map(encodeURIComponent).join("&")}`);
      const st = (await res.json()).result?.status;
      if (!st) return;

      if (typeof st.system_stats?.sysload === "number") loadValue = st.system_stats.sysload;

      if (NEEDS_LIGHT) {
        const colorData = st[KLIPPER_OBJECT]?.color_data?.[0] || [];
        updateIcons(colorData.some((v) => v > 0));
      }

      if (NEEDS_PRINT) {
        const ps = st.print_stats || {};
        const active = ps.state === "printing" || ps.state === "paused";
        if (active && ps.filename) await ensureMetadata(ps.filename);
        printInfo = active
          ? computePrintInfo(ps, st.virtual_sdcard, st.gcode_move, metaCache[ps.filename] || {})
          : null;
      }
    } catch (e) {}
  }

  async function fetchProcStats() {
    try {
      const res = await fetch("/machine/proc_stats");
      const r = (await res.json()).result || {};

      const mem = r.system_memory || {};
      const net = r.network || {};
      let bandwidth = null;
      Object.keys(net).forEach((iface) => {
        if (iface === "lo" || typeof net[iface]?.bandwidth !== "number") return;
        bandwidth = (bandwidth || 0) + net[iface].bandwidth;
      });

      stats = {
        memUsedKB: typeof mem.used === "number" ? mem.used : null,
        memTotalKB: typeof mem.total === "number" ? mem.total : null,
        temp: typeof r.cpu_temp === "number" ? r.cpu_temp : null,
        bandwidth,
        cpu: typeof r.system_cpu_usage?.cpu === "number" ? r.system_cpu_usage.cpu : null,
      };
      if (typeof r.system_uptime === "number") uptimeBase = { seconds: r.system_uptime, at: Date.now() };
    } catch (e) {}
  }

  // Moonraker's file manager reports disk_usage for the gcodes directory,
  // which is the same storage where uploaded Gcode files live.
  async function fetchDiskStats() {
    try {
      const res = await fetch("/server/files/directory?path=gcodes");
      const r = (await res.json()).result;
      const du = r?.disk_usage;
      if (du && typeof du.free === "number" && typeof du.total === "number") {
        diskFree = du.free;
        diskTotal = du.total;
        diskUsed = typeof du.used === "number" ? du.used : du.total - du.free;
      }
    } catch (e) {}
  }

  async function fetchAll() {
    await Promise.all([
      NEEDS_PROC && fetchProcStats(),
      (NEEDS_LOAD || NEEDS_PRINT || NEEDS_LIGHT) && fetchPrinter(),
      NEEDS_DISK && fetchDiskStats(),
    ]);
  }

  // =====================================================================
  //  BLOCK HELPERS
  // =====================================================================
  function setText(el, text) {
    if (el && el.textContent !== text) el.textContent = text;
  }

  function makeSvg(tag, attrs) {
    const el = document.createElementNS(SVG_NS, tag);
    Object.keys(attrs).forEach((k) => el.setAttribute(k, attrs[k]));
    return el;
  }

  function makeArcSvg(cls) {
    const svg = makeSvg("svg", { viewBox: "0 0 36 36", class: cls });
    svg.appendChild(makeSvg("circle", { class: "g-track", cx: 18, cy: 18, r: GAUGE_R, fill: "none", "stroke-width": 4 }));
    svg.appendChild(
      makeSvg("circle", {
        class: "g-arc", cx: 18, cy: 18, r: GAUGE_R, fill: "none", "stroke-width": 4,
        "stroke-dasharray": GAUGE_C, "stroke-dashoffset": GAUGE_C, transform: "rotate(-90 18 18)",
      })
    );
    return svg;
  }

  function setArc(svg, pct) {
    const p = typeof pct === "number" && !Number.isNaN(pct) ? Math.max(0, Math.min(100, pct)) : 0;
    svg.querySelector(".g-arc").setAttribute("stroke-dashoffset", String(GAUGE_C * (1 - p / 100)));
  }

  // A text block: one <span>, content from get()
  function textBlock(group, title, get, extraClass) {
    return {
      group,
      create() {
        const el = document.createElement("span");
        el.className = `cb cb-text cb-${group}${extraClass ? " " + extraClass : ""}`;
        el.title = title;
        return el;
      },
      render(el) {
        setText(el, get() || "");
      },
    };
  }

  // A gauge block: ring with the number inside and a small label below
  function gaugeBlock(group, label, title, getPct, getLabel) {
    return {
      group,
      create() {
        const box = document.createElement("div");
        box.className = `cb custom-gauge cb-${group}`;
        box.title = title;
        const svg = makeArcSvg("");
        svg.appendChild(
          makeSvg("text", { class: "g-num", x: 18, y: 18, "text-anchor": "middle", "dominant-baseline": "central", "font-size": 11, fill: "currentColor" })
        );
        box.appendChild(svg);
        const name = document.createElement("span");
        name.textContent = label;
        box.appendChild(name);
        return box;
      },
      render(box) {
        const pct = getPct();
        const ok = typeof pct === "number" && !Number.isNaN(pct);
        setArc(box.querySelector("svg"), ok ? pct : 0);
        setText(box.querySelector(".g-num"), ok ? String(Math.round(Math.max(0, Math.min(100, pct)))) : "");
        if (getLabel) setText(box.querySelector(":scope > span"), getLabel());
      },
    };
  }

  const memPct = () =>
    stats && stats.memUsedKB !== null && stats.memTotalKB ? (stats.memUsedKB / stats.memTotalKB) * 100 : null;

  const diskFreePct = () =>
    diskFree !== null && diskTotal ? (diskFree / diskTotal) * 100 : null;

  const diskUsedPct = () =>
    diskUsed !== null && diskTotal ? (diskUsed / diskTotal) * 100 : null;

  // =====================================================================
  //  BLOCKS
  // =====================================================================
  // ---- sidebar shortcuts: one block per page, "nav:/path" ----
  const NAV_SELECTOR = "nav.v-navigation-drawer .v-list-item[href]";
  const normPath = (p) => p.replace(/\/+$/, "") || "/";

  // Sidebar links, looked up once per render pass instead of once per icon
  let navLinks = null;
  const getNavLinks = () =>
    navLinks ||
    (navLinks = [...document.querySelectorAll(NAV_SELECTOR)].map((a) => ({
      a,
      path: normPath(new URL(a.getAttribute("href"), location.origin).pathname),
    })));

  function navBlock(pagePath) {
    const target = normPath(pagePath);
    return {
      group: "nav",
      live: true, // rerendered on page changes, not just on polls
      create() {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "cb cb-nav v-btn v-btn--icon v-btn--round v-btn--tile theme--dark v-size--default is-hidden";
        btn.innerHTML = `<span class="v-btn__content"><span class="v-icon notranslate theme--dark" aria-hidden="true"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" role="img" class="v-icon__svg"><path d=""></path></svg></span></span>`;

        // Click the hidden sidebar link so Mainsail's router handles it (no page reload)
        btn.addEventListener("click", () => {
          const link = [...document.querySelectorAll(NAV_SELECTOR)].find(
            (a) => normPath(new URL(a.getAttribute("href"), location.origin).pathname) === target
          );
          if (link) link.click();
          setTimeout(() => renderBlocks(true), 50);
        });
        return btn;
      },
      render(btn) {
        const found = getNavLinks().find((l) => l.path === target);
        if (!found) {
          btn.classList.add("is-hidden"); // not in this sidebar (or it hasn't loaded yet)
          return;
        }
        const d = found.a.querySelector("svg path")?.getAttribute("d") || "";
        const label = found.a.querySelector(".menu-item-title")?.textContent.trim() || "";
        const pathEl = btn.querySelector("path");
        if (pathEl.getAttribute("d") !== d) pathEl.setAttribute("d", d);
        if (btn.title !== label) {
          btn.title = label;
          btn.setAttribute("aria-label", label);
        }
        btn.classList.remove("is-hidden");

        // Active page comes from the URL, so it is correct on first load too
        const current = normPath(location.pathname);
        btn.classList.toggle("is-active", current === target || (target !== "/" && current.startsWith(target + "/")));
      },
    };
  }

  const BLOCKS = {
    // ---- left ----
    light: {
      group: "light",
      create() {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.title = "Toggle Case Light (0% / 100%)";
        btn.setAttribute("aria-label", "Toggle Case Light");
        btn.className = "cb cb-light custom-topbar-light custom-webcam-light-btn v-btn v-btn--icon v-btn--round v-btn--tile theme--dark v-size--default";
        btn.innerHTML = `<span class="v-btn__content"><span class="v-icon notranslate theme--dark" aria-hidden="true"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" role="img" class="v-icon__svg"><path d="${ICON_OFF}"></path></svg></span></span>`;
        btn.addEventListener("click", (e) => {
          e.stopPropagation();
          toggleCaseLight();
        });
        if (lightIsOn !== null) updateIcons(lightIsOn);
        syncInitialState(); // runs async, so the button is in the page by the time it finishes
        return btn;
      },
    },

    // ---- right: print (only visible while printing or paused) ----
    printRing: {
      group: "print",
      create() {
        const box = document.createElement("span");
        box.className = "cb cb-print cb-ring";
        box.title = "Print progress";
        box.appendChild(makeArcSvg("ring-svg"));
        return box;
      },
      render(box) {
        const pct = printInfo?.percent;
        setArc(box.querySelector("svg"), pct === null || pct === undefined ? 0 : pct);
      },
    },
    printPct: {
      group: "print",
      create() {
        const el = document.createElement("span");
        el.className = "cb cb-print cb-ring-pct";
        el.title = "Print progress";
        return el;
      },
      render(el) {
        const pct = printInfo?.percent;
        setText(
          el,
          pct === null || pct === undefined ? "" : `${Math.floor(pct)}%${printInfo.paused ? " Paused" : ""}`
        );
      },
    },
    layer: textBlock("print", "Current layer / total layers", () => (printInfo?.layer ? `Layer ${printInfo.layer}` : "")),
    eta: textBlock("print", "Estimated finish time", () => (printInfo?.eta ? `ETA ${printInfo.eta}` : "")),
    left: textBlock("print", "Estimated time remaining", () => (printInfo?.left ? `Left ${printInfo.left}` : "")),
    total: textBlock("print", "Total time elapsed", () => (printInfo?.total ? `Total ${printInfo.total}` : "")),
    weight: textBlock("print", "Total filament weight (from slicer)", () => (printInfo?.weight ? `${printInfo.weight}` : "")),
    printGauge: gaugeBlock(
      "print", "PRINT", "Print progress",
      () => (printInfo?.percent === null || printInfo?.percent === undefined ? null : Math.floor(printInfo.percent)),
      () => (printInfo?.paused ? "PAUSED" : "PRINT")
    ),

    // ---- right: host ----
    load: textBlock("host", "Load average", () => (loadValue === null ? "" : loadValue.toFixed(2))),
    mem: textBlock("host", "Memory used", () => (stats?.memUsedKB == null ? "" : formatBytes(stats.memUsedKB * 1024))),
    temp: textBlock("host", "CPU temperature", () => (stats?.temp == null ? "" : `${Math.round(stats.temp)}°C`)),
    net: textBlock("host", "Network bandwidth", () => (stats?.bandwidth == null ? "" : `${formatBytes(stats.bandwidth)}/s`)),
    disk: {
      group: "host",
      create() {
        const el = document.createElement("span");
        el.className = "cb cb-text cb-host cb-disk";
        el.title = "Free space on internal storage";
        return el;
      },
      render(el) {
        if (diskFree === null) {
          setText(el, "");
          return;
        }
        const free = formatBytes(diskFree);
        const total = diskTotal !== null ? formatBytes(diskTotal) : null;
        setText(el, total ? `${free} / ${total}` : `${free} free`);
        el.title = total
          ? `Internal storage: ${free} free of ${total}`
          : `Internal storage: ${free} free`;
      },
    },
    cpuGauge: gaugeBlock("host", "CPU", "CPU usage", () => stats?.cpu ?? null),
    memGauge: gaugeBlock("host", "MEM", "Memory used / total", memPct),
    diskFreeGauge: gaugeBlock(
      "host", "FREE", "Free space on internal storage",
      diskFreePct,
      () => (diskFree !== null ? formatBytes(diskFree) : "FREE")
    ),
    diskUsedGauge: gaugeBlock(
      "host", "USED", "Used space on internal storage",
      diskUsedPct,
      () => (diskUsed !== null ? formatBytes(diskUsed) : "USED")
    ),

    // ---- right: uptime as its own block ----
    uptime: textBlock("clock", "Host uptime", uptimeText),

    // ---- right: clock (time on top, uptime stacked under it) ----
    clock: {
      group: "clock",
      create() {
        const box = document.createElement("div");
        box.className = "cb custom-clock cb-clock";
        box.title = STACK_UPTIME ? "Local time / host uptime" : "Local time";
        ["clock-time", "clock-uptime"].forEach((cls) => {
          const line = document.createElement("div");
          line.className = cls;
          box.appendChild(line);
        });
        return box;
      },
      render(box) {
        setText(box.querySelector(".clock-time"), formatClock(new Date()));
        setText(
          box.querySelector(".clock-uptime"),
          STACK_UPTIME ? uptimeText() : ""
        );
      },
    },
  };

  // =====================================================================
  //  MOUNTING + RENDERING
  // =====================================================================
  // Larger icon for a top bar text button; the text itself is set from JS (see setButtonLabel)
  
    // Small screen rules, generated from GROUPS so they stay in one place.
  const groupMediaCss = (() => {
    const byBp = {};
    Object.keys(GROUPS).forEach((name) => {
      const cfg = GROUPS[name];
      if (!cfg || !cfg.hideBelow || cfg.hideBelow <= 0) return;
      const bp = cfg.hideBelow;
      if (!byBp[bp]) byBp[bp] = [];
      byBp[bp].push(`.cb-${name}`);
    });
    return Object.keys(byBp)
      .sort((a, b) => b - a) 
      .map((bp) => `@media (max-width: ${Number(bp) - 1}px) { ${byBp[bp].join(", ")} { display: none !important; } }`)
      .join("\n    ");
  })();
  
  
  const compactButtonCss = (selector, size, label, fontSize) => {
    const below = BUTTON_LABEL_LAYOUT === "below";
    return `
    ${selector} .v-icon__svg { width: ${size}px !important; height: ${size}px !important; }
    ${label && !below ? "" : `${selector} .v-icon.mr-md-2 { margin-right: 0 !important; }`}
    ${below ? `
    ${selector} .v-btn__content { flex-direction: column; }
    ${selector} .v-btn__content > span.d-none.d-md-inline { font-size: 9px; line-height: 1; margin-top: 1px; text-transform: none; letter-spacing: normal; }
    ` : ""}
    ${fontSize ? `${selector} .v-btn__content, ${selector} .v-btn__content > span.d-none.d-md-inline { font-size: ${fontSize}px !important; }` : ""}
  `;
  };

  const style = document.createElement("style");
  style.textContent = `
    .custom-bar { display: flex; align-items: center; min-width: 0; }
    .custom-bar-left { flex: 0 1 auto; margin-left: 4px; overflow-x: auto; scrollbar-width: none; }
    .custom-bar-left::-webkit-scrollbar { display: none; }
    .custom-bar-right { flex: 0 0 auto; gap: 10px; padding: 0 6px; }
    .cb.is-hidden { display: none !important; }

    /* nav icons */
    .cb-nav, .custom-topbar-light { flex: 0 0 auto; width: 40px; height: 40px; min-width: 40px; }
    .cb-nav.is-active::before { opacity: 0.2; }
    .cb-nav.is-active, .cb-nav.is-active .v-icon { color: var(--color-primary) !important; }

    /* text blocks */
    .cb-text, .cb-ring-pct { white-space: nowrap; font-size: ${TEXT_FONT_SIZE}px; font-variant-numeric: tabular-nums; opacity: 0.85; }
    .cb-text:empty { display: none; }


    /* clock: time with uptime stacked under it */
    .custom-clock { display: flex; flex-direction: column; justify-content: center; align-items: flex-end; line-height: 1.15; white-space: nowrap; font-variant-numeric: tabular-nums; }
    .custom-clock .clock-time { font-size: ${CLOCK_TIME_FONT_SIZE}px; font-weight: 500; }
    .custom-clock .clock-uptime { font-size: ${CLOCK_UPTIME_FONT_SIZE}px; opacity: 0.6; }
    .custom-clock .clock-uptime:empty { display: none; }

    /* gauges and the progress ring */
    .custom-gauge { display: flex; flex-direction: column; align-items: center; line-height: 1; }
    .custom-gauge svg { width: 28px; height: 28px; }
    .custom-gauge span { font-size: ${GAUGE_LABEL_FONT_SIZE}px; opacity: 0.6; margin-top: 1px; }
    .custom-gauge .g-num { font-size: ${(GAUGE_NUMBER_FONT_SIZE * 36 / 28).toFixed(2)}px; } /* SVG units: the ring is drawn at 28px from a 36 unit viewBox */
    .cb-ring { display: flex; align-items: center; gap: 6px; white-space: nowrap; font-size: ${TEXT_FONT_SIZE}px; font-variant-numeric: tabular-nums; opacity: 0.85; }
    .cb-ring svg { width: 24px; height: 24px; flex: 0 0 auto; }
    .custom-gauge .g-track, .cb-ring .g-track { stroke: rgba(255, 255, 255, 0.12); }
    .custom-gauge .g-arc, .cb-ring .g-arc { stroke: var(--color-primary); transition: stroke-dashoffset 0.4s; }

    /* webcam light button: no focus overlay after a mouse click (keyboard focus still shows it) */
.custom-webcam-light-btn:focus:not(:focus-visible)::before,
.custom-webcam-light-btn:focus:not(:focus-visible)::after {
  opacity: 0 !important;
}
    /* text color */
    ${TEXT_COLOR ? `
    .cb-text,
    .cb-ring-pct,
    .custom-clock,
    .custom-clock *,
    .custom-gauge,
    .custom-gauge *,
    .cb-ring {
      color: ${TEXT_COLOR} !important;
    }
    ` : ""}
    /* bold text */
    ${BOLD_TEXT ? `
    .cb-text,
    .cb-ring-pct,
    .custom-clock,
    .custom-clock *,
    .custom-gauge,
    .custom-gauge *,
    .cb-ring {
  font-weight: ${BOLD_WEIGHT} !important;
}
` : ""}

    /* small screens: generated from GROUPS */
    ${groupMediaCss}
    /* Keep Upload & Print visible on small screens (Mainsail hides it under 600px) */
    @media (max-width: 599px) { .upload-and-start-button.d-none { display: flex !important; } }
    ${compactButtonCss(".upload-and-start-button", UPLOAD_ICON_SIZE, UPLOAD_LABEL, UPLOAD_FONT_SIZE)}
    ${compactButtonCss(".emergency-button", ESTOP_ICON_SIZE, ESTOP_LABEL, ESTOP_FONT_SIZE)}
  `;
  document.head.appendChild(style);

  let mounted = []; // { name, def, el }

  function getBlockDef(name) {
    if (BLOCKS[name]) return BLOCKS[name];
    if (name.startsWith("nav:")) return navBlock(name.slice(4));
    return null;
  }

  function mountBlocks() {
    if (document.querySelector(".custom-bar-left") && document.querySelector(".custom-bar-right")) return;
    const title = document.querySelector(".topbar .v-toolbar__title");
    const spacer = document.querySelector(".topbar .spacer");
    if (!title || !spacer) return;

    document.querySelectorAll(".custom-bar").forEach((el) => el.remove()); // clean up half removed leftovers
    mounted = [];

    const build = (cls, names, anchor) => {
      const wrap = document.createElement("div");
      wrap.className = `custom-bar ${cls}`;
      names.forEach((name) => {
        const def = getBlockDef(name);
        if (!def) {
          console.warn(
            name === "nav"
              ? 'Top bar block "nav" no longer exists: sidebar icons are now one block each, like "nav:/cam".'
              : `Unknown top bar block: "${name}"`
          );
          return;
        }
        if (def.group && !GROUPS[def.group]) {
          console.warn(`Block "${name}" is in group "${def.group}", which is not defined in GROUPS.`);
        }
        const el = def.create();
        wrap.appendChild(el);
        mounted.push({ name, def, el });
      });
      anchor.insertAdjacentElement("afterend", wrap);
    };
    build("custom-bar-left", LEFT_BLOCKS, title);
    build("custom-bar-right", RIGHT_BLOCKS, spacer);

    renderBlocks();
  }

  function renderBlocks(liveOnly) {
    navLinks = null; // sidebar links are looked up fresh on each pass
    mounted.forEach(({ def, el }) => {
      if (liveOnly && !def.live) return;
      const groupCfg = GROUPS[def.group];
      if (groupCfg && groupCfg.onlyWhilePrinting) {
        const hide = !printInfo;
        el.classList.toggle("is-hidden", hide);
        if (hide) return;
      }
      if (def.render) def.render(el);
    });
  }

  // ---- polling: only if some enabled block needs data; paused while the tab is hidden ----
  async function pollStats() {
    if (!document.hidden) {
      await fetchAll();
      renderBlocks();
    }
    setTimeout(pollStats, STATS_INTERVAL_MS);
  }
  if (NEEDS_PROC || NEEDS_LOAD || NEEDS_PRINT || NEEDS_LIGHT || NEEDS_DISK) {
    pollStats();
    document.addEventListener("visibilitychange", () => {
      if (!document.hidden) fetchAll().then(() => renderBlocks());
    });
  }

  // ---- clock: update once a minute, on the minute (it only shows minutes) ----
  function scheduleClockTick() {
    setTimeout(() => {
      renderBlocks();
      scheduleClockTick();
    }, 60000 - (Date.now() % 60000) + 50);
  }
  if (anyEnabled("clock", "uptime")) scheduleClockTick();
  
  // =====================================================================
  //  SIDEBAR
  // =====================================================================
  // Close the sidebar once per page load (the menu button still opens it).
  // Enforces closed across Moonraker's initial GUI DB hydration window (~1.5s)
  // so async settings loads don't pop the drawer back open.
  let sidebarDone = false;
  let sidebarCloseUntil = 0;

  function closeSidebarOnLoad() {
    if (sidebarDone) return;

    const now = Date.now();
    if (sidebarCloseUntil && now > sidebarCloseUntil) {
      sidebarDone = true;
      return;
    }

    const drawer = document.querySelector("nav.v-navigation-drawer");
    if (!drawer) return;

    const vueInstance = drawer.__vue__;
    if (!vueInstance) return;

    // Locate `naviDrawer` on component, parent, or Vuex store
    let holder = null;
    if (vueInstance.naviDrawer !== undefined) holder = vueInstance;
    else if (vueInstance.$parent && vueInstance.$parent.naviDrawer !== undefined) holder = vueInstance.$parent;
    else if (vueInstance.$store?.state?.gui?.naviDrawer !== undefined) holder = "store";

    if (!holder) return;

    const isOpen =
      holder === "store" ? vueInstance.$store.state.gui.naviDrawer : holder.naviDrawer;

    if (isOpen === true) {
      if (holder === "store") {
        // Use Mainsail's Vuex mutation if present, otherwise set directly
        if (vueInstance.$store._mutations?.["gui/setNaviDrawer"]) {
          vueInstance.$store.commit("gui/setNaviDrawer", false);
        } else {
          vueInstance.$store.state.gui.naviDrawer = false;
        }
      } else {
        holder.naviDrawer = false;
      }

      // Keep enforcing for 1.5s after first close to survive Moonraker DB hydration
      if (!sidebarCloseUntil) sidebarCloseUntil = now + 1500;
    }
  }

  // =====================================================================
  //  START
  // =====================================================================
  // Without its text, an icon only button needs a tooltip / accessible name
  function labelButton(selector, text) {
    const btn = document.querySelector(selector);
    if (btn && !btn.title) {
      btn.title = text;
      btn.setAttribute("aria-label", text);
    }
  }

  // Put your chosen text in the button's own label (hidden when the text is empty).
  // Reapplied on page changes in case Mainsail redraws the button.
  function setButtonLabel(selector, text) {
    const span = document.querySelector(`${selector} .v-btn__content > span.d-none.d-md-inline`);
    if (!span) return;
    if (span.textContent !== text) span.textContent = text;
    const display = text ? "" : "none";
    if (span.style.display !== display) span.style.display = display;
  }

  function onPageChange() {
    labelButton(".upload-and-start-button", "Upload & Print");
    setButtonLabel(".upload-and-start-button", UPLOAD_LABEL);
    labelButton(".emergency-button", "Emergency Stop");
    setButtonLabel(".emergency-button", ESTOP_LABEL);
    if (WEBCAM_LIGHT_BUTTON) injectLightButtons();
    mountBlocks();
    renderBlocks(true);
    if (CLOSE_SIDEBAR_ON_LOAD) closeSidebarOnLoad();
  }

  const observer = new MutationObserver(onPageChange);
  observer.observe(document.body, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ["data-booted"],
  });
  onPageChange();
})();
