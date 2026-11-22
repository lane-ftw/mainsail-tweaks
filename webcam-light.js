// webcam-light.js
// Standalone case light button for Mainsail webcam panels.
// Same feature as custom.js's WEBCAM_LIGHT_BUTTON, without the rest of the UI tweaks.
// Edit the SETTINGS block to match your printer.cfg.
(function () {
  // =====================================================================
  //  SETTINGS
  // =====================================================================

  // ---- Case light: match these to your printer.cfg ----
  const LED_TYPE = "led";        // config section type: led, neopixel, dotstar...
  const LED_NAME = "case";       // e.g. [led case] -> "case"
  const LED_CHANNEL = "WHITE";   // channel the toggle sets: WHITE, RED, GREEN or BLUE

  const STATS_INTERVAL_MS = 5000; // how often to resync the icon (paused while the tab is hidden)

  // =====================================================================
  //  CASE LIGHT
  // =====================================================================
  const KLIPPER_OBJECT = `${LED_TYPE} ${LED_NAME}`;
  const ICON_OFF = "M12,2A7,7 0 0,1 19,9C19,11.38 17.81,13.47 16,14.74V17A1,1 0 0,1 15,18H9A1,1 0 0,1 8,17V14.74C6.19,13.47 5,11.38 5,9A7,7 0 0,1 12,2M9,21V20H15V21A1,1 0 0,1 14,22H10A1,1 0 0,1 9,21M12,4A5,5 0 0,0 7,9C7,11.05 8.23,12.81 10,13.58V16H14V13.58C15.77,12.81 17,11.05 17,9A5,5 0 0,0 12,4Z";
  const ICON_ON = "M12,6A6,6 0 0,1 18,12C18,14.22 16.79,16.16 15,17.2V19A1,1 0 0,1 14,20H10A1,1 0 0,1 9,19V17.2C7.21,16.16 6,14.22 6,12A6,6 0 0,1 12,6M14,21V22A1,1 0 0,1 13,23H11A1,1 0 0,1 10,22V21H14M20,11H23V13H20V11M1,11H4V13H1V11M13,1V4H11V1H13M4.92,3.5L7.05,5.64L5.63,7.05L3.5,4.93L4.92,3.5M16.95,5.63L19.07,3.5L20.5,4.93L18.37,7.05L16.95,5.63Z";

  let lightIsOn = null;

  function updateIcons(isOn) {
    lightIsOn = isOn;
    document.querySelectorAll(".custom-webcam-light-btn path").forEach((path) => {
      path.setAttribute("d", isOn ? ICON_ON : ICON_OFF);
    });
    document.querySelectorAll(".custom-webcam-light-btn").forEach((btn) => {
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
      btn.title = "Case Light: OFF (click to turn on)";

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

  // ---- poll: keep the icon in sync with changes made elsewhere (printer screen, other tabs) ----
  async function pollLight() {
    if (!document.hidden) await syncInitialState();
    setTimeout(pollLight, STATS_INTERVAL_MS);
  }
  pollLight();
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) syncInitialState();
  });

  // ---- re inject on page changes ----
  const observer = new MutationObserver(injectLightButtons);
  observer.observe(document.body, { childList: true, subtree: true });
  injectLightButtons();
})();