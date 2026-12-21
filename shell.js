/* ==========================================================================
   UI OS · Phase 1–2 · SHELL (JS)
   Desktop shell: clock, online status, desktop grid, launcher overlay,
   taskbar (driven by the window manager), and system menu.
   Plain script, no build step, no dependencies.
   Load after tokens.js and windows.js: <script src="shell.js" defer></script>

   Keyboard:
   - Arrow keys move between app icons (grid aware), Home/End jump
   - Enter/Space opens an app
   - Escape closes the menu or launcher, then returns focus to its trigger
   - System menu: ArrowUp/Down, Home/End, Enter activates
   ========================================================================== */

(function () {
  "use strict";

  // SVG icon paths (24 x 24, stroke icons). Replaces the 2-letter badges.
  var ICON = {
    chat: '<path d="M21 15a2 2 0 0 1-2 2H8l-5 4V6a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
    notes: '<path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4z"/>',
    calendar: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
    files: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
    music: '<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>',
    plus: '<path d="M12 5v14M5 12h14"/>'
  };

  function svg(paths) {
    return '<svg class="uios-icon" viewBox="0 0 24 24" aria-hidden="true">' + paths + "</svg>";
  }

  // App registry (Phase 3 moves this into the real app system)
  var APPS = [
    { id: "chat", name: "Chat", icon: svg(ICON.chat) },
    { id: "notes", name: "Notes", icon: svg(ICON.notes) },
    { id: "calendar", name: "Calendar", icon: svg(ICON.calendar) },
    { id: "files", name: "Files", icon: svg(ICON.files) },
    { id: "settings", name: "Settings", icon: svg(ICON.settings) },
    { id: "music", name: "Music", icon: svg(ICON.music) }
  ];

  function appById(id) {
    for (var i = 0; i < APPS.length; i++) {
      if (APPS[i].id === id) return APPS[i];
    }
    return null;
  }

  var $ = function (id) { return document.getElementById(id); };

  /* ----- Clock: updates once per minute, aligned to the minute boundary ----- */
  var clockEl = $("uios-clock");
  var timeFormat = new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" });

  function paintClock() {
    var now = new Date();
    clockEl.textContent = timeFormat.format(now);
    clockEl.dateTime = now.toISOString();
  }

  function scheduleClock() {
    var now = new Date();
    var msToNextMinute = (60 - now.getSeconds()) * 1000 - now.getMilliseconds();
    setTimeout(function () {
      paintClock();
      scheduleClock();
    }, msToNextMinute);
  }

  /* ----- Online status ----- */
  var statusEl = $("uios-status");
  var statusLabel = $("uios-status-label");

  function paintStatus() {
    var online = navigator.onLine;
    statusEl.classList.toggle("uios-status--offline", !online);
    statusLabel.textContent = online ? "Online" : "Offline";
  }

  /* ----- Apps: desktop grid and launcher from one registry ----- */
  function appButton(app) {
    var btn = document.createElement("button");
    btn.type = "button";
    btn.className = "uios-app-icon";
    btn.dataset.app = app.id;
    btn.setAttribute("aria-label", "Open " + app.name);

    var glyph = document.createElement("span");
    glyph.className = "uios-app-icon__glyph";
    glyph.setAttribute("aria-hidden", "true");
    glyph.innerHTML = app.icon;

    var label = document.createElement("span");
    label.className = "uios-app-icon__label";
    label.textContent = app.name;

    btn.appendChild(glyph);
    btn.appendChild(label);
    return btn;
  }

  function renderApps() {
    var desktopGrid = $("uios-desktop-grid");
    var launcherGrid = $("uios-launcher-grid");
    APPS.forEach(function (app) {
      desktopGrid.appendChild(appButton(app));
      launcherGrid.appendChild(appButton(app));
    });
  }

  /* ----- Taskbar: one button per open window, from the window manager ----- */
  function renderTaskbar(windows) {
    var container = $("uios-taskbar-apps");
    container.innerHTML = "";

    windows.forEach(function (w) {
      var app = appById(w.id);
      if (!app) return;

      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "uios-taskbar__item is-running" +
        (w.focused ? " is-active" : "") +
        (w.minimized ? " is-minimized" : "");
      btn.dataset.app = app.id;
      btn.setAttribute("aria-label", app.name +
        (w.minimized ? " (minimized)" : w.focused ? " (active)" : ""));
      btn.setAttribute("aria-current", w.focused ? "true" : "false");
      btn.innerHTML = app.icon;

      var dot = document.createElement("span");
      dot.className = "uios-taskbar__dot";
      dot.setAttribute("aria-hidden", "true");
      btn.appendChild(dot);

      container.appendChild(btn);
    });
  }

  function openApp(id) {
    var app = appById(id);
    if (!app) return;
    window.UIOS.windows.open(app);
    closeLauncher();
    closeMenu();
  }

  /* ----- Launcher overlay ----- */
  var launcher = $("uios-launcher");
  var launcherTrigger = $("uios-launcher-btn");

  function openLauncher() {
    launcher.classList.add("is-open");
    launcher.setAttribute("aria-hidden", "false");
    launcherTrigger.setAttribute("aria-expanded", "true");
    var first = launcher.querySelector(".uios-app-icon");
    if (first) first.focus({ preventScroll: true });
  }

  function closeLauncher(returnFocus) {
    if (!launcher.classList.contains("is-open")) return;
    launcher.classList.remove("is-open");
    launcher.setAttribute("aria-hidden", "true");
    launcherTrigger.setAttribute("aria-expanded", "false");
    if (returnFocus) launcherTrigger.focus({ preventScroll: true });
  }

  /* ----- System menu ----- */
  var menu = $("uios-menu");
  var menuTrigger = $("uios-menu-btn");

  function menuItems() {
    return Array.prototype.slice.call(menu.querySelectorAll(".uios-menu__item"));
  }

  function openMenu() {
    menu.classList.add("is-open");
    menu.setAttribute("aria-hidden", "false");
    menuTrigger.setAttribute("aria-expanded", "true");
    var first = menuItems()[0];
    if (first) first.focus({ preventScroll: true });
  }

  function closeMenu(returnFocus) {
    if (!menu.classList.contains("is-open")) return;
    menu.classList.remove("is-open");
    menu.setAttribute("aria-hidden", "true");
    menuTrigger.setAttribute("aria-expanded", "false");
    if (returnFocus) menuTrigger.focus({ preventScroll: true });
  }

  function runMenuAction(action) {
    if (action === "about" || action === "settings") openApp("settings");
    closeMenu(true);
  }

  /* ----- Grid arrow-key navigation (desktop and launcher) ----- */
  function gridColumns(grid) {
    return Math.max(getComputedStyle(grid).gridTemplateColumns.split(" ").length, 1);
  }

  function handleGridKeys(event, grid) {
    var items = Array.prototype.slice.call(grid.querySelectorAll(".uios-app-icon"));
    var index = items.indexOf(document.activeElement);
    if (index === -1) return;

    var cols = gridColumns(grid);
    var next = null;

    if (event.key === "ArrowRight") next = index + 1;
    else if (event.key === "ArrowLeft") next = index - 1;
    else if (event.key === "ArrowDown") next = index + cols;
    else if (event.key === "ArrowUp") next = index - cols;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = items.length - 1;

    if (next !== null) {
      event.preventDefault();
      if (next >= 0 && next < items.length) items[next].focus();
    }
  }

  /* ----- Wiring ----- */
  function wire() {
    // App icons on the desktop and in the launcher open windows
    $("uios-desktop-grid").addEventListener("click", function (event) {
      var btn = event.target.closest(".uios-app-icon");
      if (btn) openApp(btn.dataset.app);
    });
    $("uios-launcher-grid").addEventListener("click", function (event) {
      var btn = event.target.closest(".uios-app-icon");
      if (btn) openApp(btn.dataset.app);
    });

    // Taskbar: restore, minimize or focus the window
    $("uios-taskbar-apps").addEventListener("click", function (event) {
      var btn = event.target.closest(".uios-taskbar__item[data-app]");
      if (btn) window.UIOS.windows.toggle(btn.dataset.app);
    });

    document.addEventListener("uios:windows-change", function (event) {
      renderTaskbar(event.detail.windows);
    });

    launcherTrigger.addEventListener("click", function () {
      if (launcher.classList.contains("is-open")) closeLauncher(true);
      else openLauncher();
    });

    menuTrigger.addEventListener("click", function () {
      if (menu.classList.contains("is-open")) closeMenu(true);
      else openMenu();
    });

    menu.addEventListener("click", function (event) {
      var item = event.target.closest(".uios-menu__item");
      if (item) runMenuAction(item.dataset.action);
    });

    // Launcher backdrop click closes it
    launcher.addEventListener("click", function (event) {
      if (event.target === launcher) closeLauncher(true);
    });

    $("uios-desktop-grid").addEventListener("keydown", function (event) {
      handleGridKeys(event, $("uios-desktop-grid"));
    });
    $("uios-launcher-grid").addEventListener("keydown", function (event) {
      handleGridKeys(event, $("uios-launcher-grid"));
    });

    // Menu keys
    menu.addEventListener("keydown", function (event) {
      var items = menuItems();
      var index = items.indexOf(document.activeElement);

      if (event.key === "ArrowDown") {
        event.preventDefault();
        items[(index + 1 + items.length) % items.length].focus();
      } else if (event.key === "ArrowUp") {
        event.preventDefault();
        items[(index - 1 + items.length) % items.length].focus();
      } else if (event.key === "Home") {
        event.preventDefault();
        items[0].focus();
      } else if (event.key === "End") {
        event.preventDefault();
        items[items.length - 1].focus();
      } else if (event.key === "Escape") {
        event.preventDefault();
        closeMenu(true);
      }
    });

    // Escape closes the menu or launcher (windows handle their own Escape)
    document.addEventListener("keydown", function (event) {
      if (event.key !== "Escape") return;
      if (menu.classList.contains("is-open")) closeMenu(true);
      else if (launcher.classList.contains("is-open")) closeLauncher(true);
    });

    // Click outside the menu closes it
    document.addEventListener("pointerdown", function (event) {
      if (menu.classList.contains("is-open") &&
          !menu.contains(event.target) &&
          event.target !== menuTrigger) {
        closeMenu(false);
      }
    });

    window.addEventListener("online", paintStatus);
    window.addEventListener("offline", paintStatus);
  }

  function init() {
    // Plus icon on the launcher button
    $("uios-launcher-btn").innerHTML = svg(ICON.plus);

    renderApps();
    renderTaskbar(window.UIOS.windows.list());
    paintClock();
    scheduleClock();
    paintStatus();
    wire();
    launcher.setAttribute("aria-hidden", "true");
    menu.setAttribute("aria-hidden", "true");
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }

  window.UIOS = window.UIOS || {};
  window.UIOS.shell = {
    apps: APPS,
    openApp: openApp,
    openLauncher: openLauncher,
    closeLauncher: closeLauncher,
    openMenu: openMenu,
    closeMenu: closeMenu
  };
})();
