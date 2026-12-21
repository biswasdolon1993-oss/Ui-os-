/* ==========================================================================
   UI OS · Phase 1 · COMPONENTS (JS) · Obsidian Titanium
   Behavior for the card spotlight (block 1), prompt bar (block 2) and
   command bar (block 3). Plain script, no build step, no dependencies.
   Load after tokens.js: <script src="components.js" defer></script>
   ========================================================================== */

(function () {
  "use strict";

  /* Block 1: Card spotlight
     Tracks the pointer and writes --uios-spot-x / --uios-spot-y on the card.
     Writes are batched to one per frame (requestAnimationFrame).           */
  function initSpotlight(card) {
    if (card.dataset.uiosSpot) return;
    card.dataset.uiosSpot = "1";

    var frame = 0;
    var x = 0;
    var y = 0;

    function paint() {
      frame = 0;
      card.style.setProperty("--uios-spot-x", x + "px");
      card.style.setProperty("--uios-spot-y", y + "px");
    }

    card.addEventListener("pointermove", function (event) {
      var rect = card.getBoundingClientRect();
      x = event.clientX - rect.left;
      y = event.clientY - rect.top;
      if (!frame) frame = requestAnimationFrame(paint);
    });
  }

  /* Block 2: AI prompt bar
     - Textarea grows with its content up to the CSS max-height
     - Enter sends, Shift+Enter adds a new line, Escape clears
     - Send is disabled while the input is empty
     - Dispatches "uios:prompt-submit" on the bar with { text }            */
  function initPromptBar(bar) {
    if (bar.dataset.uiosInit) return;
    bar.dataset.uiosInit = "1";

    var input = bar.querySelector(".uios-prompt-bar__input");
    var send = bar.querySelector(".uios-prompt-bar__send");
    if (!input || !send) return;

    function grow() {
      input.style.height = "auto";
      input.style.height = input.scrollHeight + "px";
    }

    function refresh() {
      send.disabled = input.value.trim().length === 0;
      grow();
    }

    function submit() {
      var text = input.value.trim();
      if (!text) return;
      bar.dispatchEvent(new CustomEvent("uios:prompt-submit", { bubbles: true, detail: { text: text } }));
      input.value = "";
      refresh();
    }

    input.addEventListener("input", refresh);
    input.addEventListener("keydown", function (event) {
      if (event.key === "Enter" && !event.shiftKey) {
        event.preventDefault();
        submit();
      } else if (event.key === "Escape") {
        input.value = "";
        refresh();
      }
    });
    send.addEventListener("click", submit);

    refresh();
  }

  /* Block 3: Command/search bar
     items: [{ id, label, hint }]
     - Opens on focus or typing; filters case-insensitively as you type
     - ArrowDown/ArrowUp move the highlight (wraps); the indicator slides to it
     - Enter selects the highlighted item and dispatches "uios:command-select"
     - Escape closes the list; a second Escape clears and blurs the field
     - Click or tap outside closes the list
     - aria-activedescendant keeps screen readers in sync                   */
  function initCommandBar(bar, items) {
    if (bar.dataset.uiosInit) return;
    bar.dataset.uiosInit = "1";

    var input = bar.querySelector(".uios-command-bar__input");
    var list = bar.querySelector(".uios-command-bar__list");
    if (!input || !list) return;

    var listId = list.id || "uios-cmd-list-" + Math.random().toString(36).slice(2, 8);
    list.id = listId;
    list.setAttribute("role", "listbox");
    input.setAttribute("role", "combobox");
    input.setAttribute("aria-autocomplete", "list");
    input.setAttribute("aria-controls", listId);
    input.setAttribute("aria-expanded", "false");

    // Sliding indicator (created once, reused across renders)
    var indicator = list.querySelector(".uios-command-bar__indicator");
    if (!indicator) {
      indicator = document.createElement("span");
      indicator.className = "uios-command-bar__indicator";
      indicator.setAttribute("aria-hidden", "true");
      list.insertBefore(indicator, list.firstChild);
    }

    var matches = [];
    var active = -1;
    var open = false;

    function itemHeight() {
      var first = list.querySelector(".uios-command-bar__item");
      return first ? first.offsetHeight : 40;
    }

    function moveIndicator() {
      if (active < 0) {
        indicator.style.opacity = "0";
        return;
      }
      indicator.style.opacity = "1";
      indicator.style.transform = "translate3d(0, " + active * itemHeight() + "px, 0)";
    }

    function applyActive() {
      var rows = list.querySelectorAll(".uios-command-bar__item");
      rows.forEach(function (row, i) {
        row.setAttribute("aria-selected", i === active ? "true" : "false");
      });
      if (active >= 0) {
        input.setAttribute("aria-activedescendant", listId + "-opt-" + active);
      } else {
        input.removeAttribute("aria-activedescendant");
      }
      moveIndicator();
    }

    function setOpen(value) {
      open = value;
      list.classList.toggle("is-open", value);
      input.setAttribute("aria-expanded", String(value));
      if (!value) {
        input.removeAttribute("aria-activedescendant");
      }
    }

    function render() {
      list.querySelectorAll(".uios-command-bar__item").forEach(function (row) {
        row.remove();
      });

      matches.forEach(function (item, i) {
        var row = document.createElement("div");
        row.className = "uios-command-bar__item";
        row.id = listId + "-opt-" + i;
        row.setAttribute("role", "option");
        row.setAttribute("aria-selected", "false");
        row.dataset.index = String(i);

        var label = document.createElement("span");
        label.textContent = item.label;
        row.appendChild(label);

        if (item.hint) {
          var hint = document.createElement("span");
          hint.className = "uios-command-bar__hint";
          hint.textContent = item.hint;
          row.appendChild(hint);
        }
        list.appendChild(row);
      });

      applyActive();
    }

    function filter() {
      var query = input.value.trim().toLowerCase();
      matches = items.filter(function (item) {
        return query === "" || item.label.toLowerCase().indexOf(query) !== -1;
      });
      active = matches.length ? 0 : -1;
      render();
      setOpen(matches.length > 0);
    }

    function moveActive(step) {
      if (!matches.length) return;
      active = (active + step + matches.length) % matches.length;
      applyActive();
    }

    function select(index) {
      var item = matches[index];
      if (!item) return;
      bar.dispatchEvent(new CustomEvent("uios:command-select", { bubbles: true, detail: { item: item } }));
      input.value = "";
      filter();
      setOpen(false);
    }

    input.addEventListener("focus", filter);
    input.addEventListener("input", filter);
    input.addEventListener("blur", function () { setOpen(false); });

    input.addEventListener("keydown", function (event) {
      if (event.key === "ArrowDown") {
        event.preventDefault();
        if (!open) filter(); else moveActive(1);
      } else if (event.key === "ArrowUp") {
        event.preventDefault();
        if (!open) filter(); else moveActive(-1);
      } else if (event.key === "Enter") {
        if (open && active >= 0) {
          event.preventDefault();
          select(active);
        }
      } else if (event.key === "Escape") {
        event.preventDefault();
        if (open) {
          setOpen(false);
        } else if (input.value) {
          input.value = "";
          filter();
        } else {
          input.blur();
        }
      }
    });

    // mousedown (not click) keeps focus in the input while selecting
    list.addEventListener("mousedown", function (event) {
      var row = event.target.closest(".uios-command-bar__item");
      if (row) {
        event.preventDefault();
        select(Number(row.dataset.index));
      }
    });

    document.addEventListener("pointerdown", function (event) {
      if (open && !bar.contains(event.target)) setOpen(false);
    });

    filter();
    setOpen(false);
  }

  function initAll() {
    document.querySelectorAll(".uios-card").forEach(initSpotlight);
    document.querySelectorAll(".uios-prompt-bar").forEach(initPromptBar);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initAll);
  } else {
    initAll();
  }

  window.UIOS = window.UIOS || {};
  window.UIOS.components = {
    initSpotlight: initSpotlight,
    initPromptBar: initPromptBar,
    initCommandBar: initCommandBar,
    initAll: initAll
  };
})();
