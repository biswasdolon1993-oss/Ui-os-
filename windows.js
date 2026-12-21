/* ==========================================================================
   UI OS · Phase 2 · WINDOW MANAGER (JS)
   Opens, focuses, minimizes, maximizes, drags, resizes and closes windows.
   Plain script, no build step, no dependencies.
   Load before shell.js: <script src="windows.js" defer></script>

   API (window.UIOS.windows):
     open(app)        app = { id, name, icon }   opens or restores
     focus(id)        brings to front and focuses
     minimize(id)
     restore(id)
     toggle(id)       taskbar behavior: restore / minimize / focus
     maximize(id)     toggles maximized
     close(id)
     list()           [{ id, name, minimized, focused }] in stacking order

   Event: "uios:windows-change" on document, detail.windows = list()

   Keyboard: Escape minimizes the focused window. Desktop drag uses pointer
   events; keyboard users can use the header buttons.
   ========================================================================== */

(function () {
  "use strict";

  var CLOSE_MS = 320;         // matches the CSS close transition
  var MIN_W = 280;
  var MIN_H = 200;
  var MAX_Z = 19;             // windows stay below --uios-z-dropdown (20)
  var CASCADE = 32;           // px offset for each new window

  var entries = {};           // id -> entry
  var order = [];             // stacking order, last = top
  var openCount = 0;

  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  var phone = window.matchMedia("(max-width: 767px)");

  var ICONS = {
    min: '<path d="M5 12h14"/>',
    max: '<rect x="4" y="4" width="16" height="16" rx="2"/>',
    close: '<path d="M6 6l12 12M18 6L6 18"/>'
  };

  function stage() { return document.getElementById("uios-desktop"); }
  function clamp(v, min, max) { return Math.min(Math.max(v, min), Math.max(min, max)); }

  function svg(paths) {
    return '<svg class="uios-icon" viewBox="0 0 24 24" aria-hidden="true">' + paths + "</svg>";
  }

  function topId() {
    for (var i = order.length - 1; i >= 0; i--) {
      if (!entries[order[i]].minimized) return order[i];
    }
    return null;
  }

  function list() {
    var focused = topId();
    return order.map(function (id) {
      var e = entries[id];
      return { id: id, name: e.app.name, minimized: e.minimized, focused: id === focused };
    });
  }

  function emit() {
    document.dispatchEvent(new CustomEvent("uios:windows-change", { detail: { windows: list() } }));
  }

  // Stacking: each window gets z = position in order, capped below dropdown
  function restack() {
    order.forEach(function (id, i) {
      entries[id].el.style.zIndex = String(Math.min(i + 1, MAX_Z));
    });
  }

  function markFocused() {
    var top = topId();
    Object.keys(entries).forEach(function (id) {
      entries[id].el.classList.toggle("is-focused", id === top);
    });
  }

  function setVars(e) {
    e.el.style.setProperty("--uios-x", e.x + "px");
    e.el.style.setProperty("--uios-y", e.y + "px");
  }

  // One style write per frame while dragging or resizing
  function scheduleVars(e) {
    if (e.frame) return;
    e.frame = requestAnimationFrame(function () {
      e.frame = 0;
      setVars(e);
    });
  }

  function keepInside(e) {
    if (e.maximized) return;
    var st = stage();
    e.x = clamp(e.x, 0, st.clientWidth - e.el.offsetWidth);
    e.y = clamp(e.y, 0, st.clientHeight - e.el.offsetHeight);
    setVars(e);
  }

  /* ----- Create ----- */
  function buildWindow(app) {
    var el = document.createElement("section");
    el.className = "uios-window";
    el.id = "uios-win-" + app.id;
    el.setAttribute("role", "dialog");
    el.setAttribute("aria-label", app.name);
    el.tabIndex = -1;

    var header = document.createElement("div");
    header.className = "uios-window__header";

    var title = document.createElement("span");
    title.className = "uios-window__title";
    title.textContent = app.name;

    var actions = document.createElement("div");
    actions.className = "uios-window__actions";
    actions.innerHTML =
      '<button type="button" class="uios-window__btn uios-window__btn--min" data-act="min" aria-label="Minimize ' + app.name + '">' + svg(ICONS.min) + "</button>" +
      '<button type="button" class="uios-window__btn uios-window__btn--max" data-act="max" aria-label="Maximize ' + app.name + '">' + svg(ICONS.max) + "</button>" +
      '<button type="button" class="uios-window__btn uios-window__btn--close" data-act="close" aria-label="Close ' + app.name + '">' + svg(ICONS.close) + "</button>";

    header.appendChild(title);
    header.appendChild(actions);

    var body = document.createElement("div");
    body.className = "uios-window__body";

    // App content: app.mount(body) if given, else UIOS.appMounts[app.id], else placeholder
    var mount = app.mount || (window.UIOS && window.UIOS.appMounts && window.UIOS.appMounts[app.id]);
    if (typeof mount === "function") {
      mount(body, app);
    } else {
      var placeholder = document.createElement("p");
      placeholder.textContent = app.name + " window. App content arrives in Phase 3.";
      body.appendChild(placeholder);
    }

    var resize = document.createElement("div");
    resize.className = "uios-window__resize";
    resize.setAttribute("aria-hidden", "true");

    el.appendChild(header);
    el.appendChild(body);
    el.appendChild(resize);
    return { el: el, header: header, resize: resize };
  }

  /* ----- Pointer: drag by header ----- */
  function wireDrag(e) {
    var header = e.header;

    header.addEventListener("pointerdown", function (ev) {
      if (ev.button !== 0 || phone.matches || e.maximized) return;
      if (ev.target.closest("button")) return;
      ev.preventDefault();
      focus(e.id);

      var startX = ev.clientX - e.x;
      var startY = ev.clientY - e.y;
      header.setPointerCapture(ev.pointerId);
      e.el.classList.add("is-dragging");

      function move(m) {
        var st = stage();
        e.x = clamp(m.clientX - startX, 0, st.clientWidth - e.el.offsetWidth);
        e.y = clamp(m.clientY - startY, 0, st.clientHeight - e.el.offsetHeight);
        scheduleVars(e);
      }

      function up() {
        e.el.classList.remove("is-dragging");
        header.removeEventListener("pointermove", move);
        header.removeEventListener("pointerup", up);
        header.removeEventListener("pointercancel", up);
      }

      header.addEventListener("pointermove", move);
      header.addEventListener("pointerup", up);
      header.addEventListener("pointercancel", up);
    });
  }

  /* ----- Pointer: resize by corner handle ----- */
  function wireResize(e) {
    e.resize.addEventListener("pointerdown", function (ev) {
      if (ev.button !== 0 || phone.matches || e.maximized) return;
      ev.preventDefault();
      focus(e.id);

      var startX = ev.clientX;
      var startY = ev.clientY;
      var startW = e.el.offsetWidth;
      var startH = e.el.offsetHeight;
      e.resize.setPointerCapture(ev.pointerId);
      e.el.classList.add("is-resizing");

      function move(m) {
        var st = stage();
        var w = clamp(startW + (m.clientX - startX), MIN_W, st.clientWidth - e.x);
        var h = clamp(startH + (m.clientY - startY), MIN_H, st.clientHeight - e.y);
        e.el.style.width = w + "px";
        e.el.style.height = h + "px";
      }

      function up() {
        e.el.classList.remove("is-resizing");
        e.resize.removeEventListener("pointermove", move);
        e.resize.removeEventListener("pointerup", up);
        e.resize.removeEventListener("pointercancel", up);
      }

      e.resize.addEventListener("pointermove", move);
      e.resize.addEventListener("pointerup", up);
      e.resize.addEventListener("pointercancel", up);
    });
  }

  /* ----- Public actions ----- */
  function open(app) {
    if (entries[app.id]) return restore(app.id);

    var parts = buildWindow(app);
    var offset = (openCount % 6) * CASCADE + 24;
    openCount++;

    var e = {
      id: app.id,
      app: app,
      el: parts.el,
      header: parts.header,
      resize: parts.resize,
      x: phone.matches ? 0 : offset,
      y: phone.matches ? 0 : offset,
      minimized: false,
      maximized: false,
      prev: null,
      frame: 0
    };

    entries[app.id] = e;
    order.push(app.id);
    stage().appendChild(e.el);
    setVars(e);

    parts.el.addEventListener("pointerdown", function () { focus(app.id); });
    parts.el.addEventListener("keydown", function (ev) {
      if (ev.key === "Escape") {
        ev.preventDefault();
        minimize(app.id);
      }
    });
    parts.el.addEventListener("click", function (ev) {
      var btn = ev.target.closest("[data-act]");
      if (!btn) return;
      var act = btn.dataset.act;
      if (act === "min") minimize(app.id);
      else if (act === "max") maximize(app.id);
      else if (act === "close") close(app.id);
    });

    wireDrag(e);
    wireResize(e);

    // Two frames: the closed state must paint before the open state starts,
    // otherwise the spring transition is skipped
    requestAnimationFrame(function () {
      requestAnimationFrame(function () {
        if (entries[app.id]) e.el.classList.add("is-open");
      });
    });

    focus(app.id);
    return e;
  }

  function focus(id) {
    var e = entries[id];
    if (!e) return;

    e.minimized = false;
    order = order.filter(function (x) { return x !== id; });
    order.push(id);
    restack();

    e.el.classList.add("is-open");
    markFocused();
    e.el.focus({ preventScroll: true });
    emit();
  }

  function minimize(id) {
    var e = entries[id];
    if (!e || e.minimized) return;

    e.minimized = true;
    e.el.classList.remove("is-open");
    markFocused();
    emit();
  }

  function restore(id) {
    var e = entries[id];
    if (!e) return;
    focus(id);
  }

  function toggle(id) {
    var e = entries[id];
    if (!e) return;
    if (e.minimized) focus(id);
    else if (topId() === id) minimize(id);
    else focus(id);
  }

  function maximize(id) {
    var e = entries[id];
    if (!e || phone.matches) return;

    if (e.maximized) {
      e.maximized = false;
      e.el.classList.remove("is-maximized");
      if (e.prev) {
        e.x = e.prev.x;
        e.y = e.prev.y;
        e.el.style.width = e.prev.w;
        e.el.style.height = e.prev.h;
      }
      e.prev = null;
    } else {
      e.prev = { x: e.x, y: e.y, w: e.el.style.width, h: e.el.style.height };
      e.maximized = true;
      e.x = 0;
      e.y = 0;
      e.el.classList.add("is-maximized");
    }
    setVars(e);
    focus(id);
  }

  function close(id) {
    var e = entries[id];
    if (!e) return;

    e.el.classList.remove("is-open");
    e.el.setAttribute("inert", "");
    e.minimized = true;               // hides from taskbar focus while closing
    order = order.filter(function (x) { return x !== id; });
    delete entries[id];

    var delay = reduceMotion.matches ? 0 : CLOSE_MS;
    setTimeout(function () { e.el.remove(); }, delay);

    restack();
    markFocused();
    emit();
  }

  // Keep windows on screen when the viewport changes size
  window.addEventListener("resize", function () {
    Object.keys(entries).forEach(function (id) {
      if (!entries[id].maximized) keepInside(entries[id]);
    });
  });

  window.UIOS = window.UIOS || {};
  window.UIOS.windows = {
    open: open,
    focus: focus,
    minimize: minimize,
    restore: restore,
    toggle: toggle,
    maximize: maximize,
    close: close,
    list: list
  };
})();
