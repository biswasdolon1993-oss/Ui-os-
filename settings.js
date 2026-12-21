/* ==========================================================================
   UI OS · Phase 2 · SETTINGS APP (JS)
   Settings window content: sliding tabs (arrow keys, Home/End), a
   reduce-motion switch that applies to the whole shell, a spring preview,
   and live token values read from the page.
   Plain script, no build step, no dependencies. Works offline.

   Registers itself as the mount for the "settings" window:
     window.UIOS.appMounts.settings(body)
   Load before or after windows.js (the mount is looked up when opened).
   Settings persist in memory only for now (localStorage in Phase 7).
   ========================================================================== */

(function () {
  "use strict";

  var osReduced = window.matchMedia("(prefers-reduced-motion: reduce)");

  var TOKEN_SWATCHES = [
    ["Canvas", "--uios-canvas"],
    ["Surface", "--uios-surface"],
    ["Elevated", "--uios-surface-elevated"],
    ["Titanium", "--uios-accent"],
    ["Cobalt", "--uios-accent-2"],
    ["Glow border", "--uios-border-hover"]
  ];

  function el(tag, cls, text) {
    var node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text != null) node.textContent = text;
    return node;
  }

  function cssValue(name) {
    return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  }

  // Reduced motion is on if the user switched it on, or if the OS asks for it
  function reducedOn() {
    var mode = document.documentElement.dataset.motion;
    if (mode) return mode === "reduced";
    return osReduced.matches;
  }

  function setReduced(on) {
    document.documentElement.dataset.motion = on ? "reduced" : "full";
  }

  function buildSwitch(initial, label, onChange) {
    var sw = el("button", "uios-switch");
    sw.type = "button";
    sw.setAttribute("role", "switch");
    sw.setAttribute("aria-label", label);
    sw.setAttribute("aria-checked", String(initial));
    sw.appendChild(el("span", "uios-switch__knob"));

    sw.addEventListener("click", function () {
      var next = sw.getAttribute("aria-checked") !== "true";
      sw.setAttribute("aria-checked", String(next));
      onChange(next);
    });
    return sw;
  }

  /* ----- Panel 1: Appearance & Motion ----- */
  function buildAppearance() {
    var panel = el("div");

    // Reduce motion switch
    var status = el("p", "uios-settings__note");
    function paintStatus() {
      status.textContent = reducedOn()
        ? "Motion is reduced: springs and slides are off."
        : "Motion is full: springs and slides are on.";
    }

    var row = el("div", "uios-setting");
    var text = el("div");
    text.appendChild(el("div", "uios-setting__label", "Reduce motion"));
    text.appendChild(el("div", "uios-setting__desc", "Turns off movement across the shell. Color and opacity stay."));
    var sw = buildSwitch(reducedOn(), "Reduce motion", function (on) {
      setReduced(on);
      paintStatus();
    });
    row.appendChild(text);
    row.appendChild(sw);

    // Spring preview: ball moves across a track, replayed on click
    var demo = el("div", "uios-spring-demo");
    demo.appendChild(el("span", "uios-spring-demo__ball"));
    var replay = el("button", "uios-settings__button", "Replay spring");
    replay.type = "button";
    replay.addEventListener("click", function () {
      var travel = Math.max(demo.clientWidth - 46, 0);
      demo.style.setProperty("--uios-travel", travel + "px");
      demo.classList.toggle("is-moved");
    });

    // Live token values
    var swatches = el("div", "uios-swatches");
    TOKEN_SWATCHES.forEach(function (pair) {
      var item = el("div", "uios-swatch");
      var chip = el("span", "uios-swatch__chip");
      chip.style.background = "var(" + pair[1] + ")";
      item.appendChild(chip);
      item.appendChild(el("span", null, pair[0] + " " + cssValue(pair[1])));
      swatches.appendChild(item);
    });

    var timing = el("p", "uios-settings__note",
      "Spring " + cssValue("--uios-ease-spring") + " · fast " + cssValue("--uios-duration-fast"));

    panel.appendChild(row);
    panel.appendChild(replay);
    panel.appendChild(demo);
    panel.appendChild(swatches);
    panel.appendChild(timing);
    panel.appendChild(status);
    paintStatus();
    return panel;
  }

  /* ----- Panel 2: About ----- */
  function buildAbout() {
    var panel = el("div");
    panel.appendChild(el("div", "uios-setting__label", "UI OS · Obsidian Titanium"));

    var tokenLine = "Token check unavailable";
    if (window.UIOS && typeof window.UIOS.checkSync === "function") {
      var mismatches = window.UIOS.checkSync();
      var total = Object.keys(window.UIOS.cssNames).length;
      tokenLine = mismatches.length === 0
        ? "All " + total + " tokens match"
        : mismatches.length + " token(s) do not match";
    }

    panel.appendChild(el("p", "uios-settings__note", tokenLine));
    panel.appendChild(el("p", "uios-settings__note", "Phase 2 · window manager · works offline"));
    return panel;
  }

  /* ----- Mount: tabs + panels ----- */
  function mountSettings(body) {
    body.innerHTML = "";

    var root = el("div", "uios-settings");
    var names = ["Appearance & Motion", "About"];

    var list = el("div", "uios-tabs__list");
    list.setAttribute("role", "tablist");
    list.setAttribute("aria-label", "Settings sections");
    list.style.setProperty("--uios-tab-count", String(names.length));

    var indicator = el("span", "uios-tabs__indicator");
    indicator.setAttribute("aria-hidden", "true");
    list.appendChild(indicator);

    var tabs = names.map(function (name, i) {
      var tab = el("button", "uios-tabs__tab", name);
      tab.type = "button";
      tab.id = "uios-tab-" + i;
      tab.setAttribute("role", "tab");
      tab.setAttribute("aria-controls", "uios-panel-" + i);
      tab.setAttribute("aria-selected", "false");
      tab.tabIndex = -1;
      list.appendChild(tab);
      return tab;
    });

    var panels = [buildAppearance(), buildAbout()];
    panels.forEach(function (panel, i) {
      panel.id = "uios-panel-" + i;
      panel.className = "uios-tabpanel";
      panel.setAttribute("role", "tabpanel");
      panel.setAttribute("aria-labelledby", "uios-tab-" + i);
      panel.hidden = true;
    });

    function select(i, moveFocus) {
      tabs.forEach(function (tab, k) {
        tab.setAttribute("aria-selected", String(k === i));
        tab.tabIndex = k === i ? 0 : -1;
      });
      list.style.setProperty("--uios-tab-index", String(i));
      panels.forEach(function (panel, k) {
        panel.hidden = k !== i;
        panel.classList.toggle("is-active", k === i);
      });
      if (moveFocus) tabs[i].focus({ preventScroll: true });
    }

    tabs.forEach(function (tab, i) {
      tab.addEventListener("click", function () { select(i, false); });
    });

    list.addEventListener("keydown", function (event) {
      var current = tabs.indexOf(document.activeElement);
      if (current < 0) return;
      var next = null;
      if (event.key === "ArrowRight") next = (current + 1) % tabs.length;
      else if (event.key === "ArrowLeft") next = (current - 1 + tabs.length) % tabs.length;
      else if (event.key === "Home") next = 0;
      else if (event.key === "End") next = tabs.length - 1;
      if (next === null) return;
      event.preventDefault();
      select(next, true);
    });

    tabs.forEach(function (tab) { list.appendChild(tab); });
    root.appendChild(list);
    panels.forEach(function (panel) { root.appendChild(panel); });
    body.appendChild(root);

    select(0, false);
  }

  window.UIOS = window.UIOS || {};
  window.UIOS.appMounts = window.UIOS.appMounts || {};
  window.UIOS.appMounts.settings = mountSettings;
  window.UIOS.settings = { mount: mountSettings, reducedOn: reducedOn, setReduced: setReduced };
})();
