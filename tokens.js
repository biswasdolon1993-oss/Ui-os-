/* ==========================================================================
   UI OS · DESIGN TOKENS (JS) · Signature theme: "Obsidian Titanium"
   JS mirror of tokens.css. Use this for logic (theme switching, canvas
   drawing, inline style needs). Values MUST match tokens.css.
   Loads as a plain script: <script src="tokens.js"></script>
   Exposes: window.UIOS.theme (frozen), window.UIOS.cssNames, window.UIOS.checkSync()

   Note: theme is the DEFAULT theme. checkSync() compares against it, so it
   only reports mismatches when no [data-theme] preset is active on <html>.
   ========================================================================== */

(function () {
  "use strict";

  var theme = Object.freeze({
    canvas: "#09090b",
    surface: "#121215",
    surfaceElevated: "#1c1c21",
    surfaceGradient: "linear-gradient(180deg, rgba(255, 255, 255, 0.04) 0%, rgba(255, 255, 255, 0) 60%)",
    border: "rgba(255, 255, 255, 0.08)",
    borderHover: "rgba(59, 130, 246, 0.5)",
    text: "#fafafa",
    textMuted: "#a1a1aa",
    accent: "#fafafa",
    textOnAccent: "#09090b",
    accent2: "#3b82f6",
    radiusControl: "12px",
    radiusSurface: "16px",
    fontSans: 'ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
    headingTracking: "-0.02em",
    durationFast: "150ms",
    easeSpring: "cubic-bezier(0.34, 1.56, 0.64, 1)",
    zBase: "0",
    zDropdown: "20",
    zSticky: "30",
    zOverlay: "40",
    zModal: "50",
    zToast: "60"
  });

  // Maps each JS key to the CSS variable it mirrors
  var cssNames = {
    canvas: "--uios-canvas",
    surface: "--uios-surface",
    surfaceElevated: "--uios-surface-elevated",
    surfaceGradient: "--uios-surface-gradient",
    border: "--uios-border",
    borderHover: "--uios-border-hover",
    text: "--uios-text",
    textMuted: "--uios-text-muted",
    accent: "--uios-accent",
    textOnAccent: "--uios-text-on-accent",
    accent2: "--uios-accent-2",
    radiusControl: "--uios-radius-control",
    radiusSurface: "--uios-radius-surface",
    fontSans: "--uios-font-sans",
    headingTracking: "--uios-heading-tracking",
    durationFast: "--uios-duration-fast",
    easeSpring: "--uios-ease-spring",
    zBase: "--uios-z-base",
    zDropdown: "--uios-z-dropdown",
    zSticky: "--uios-z-sticky",
    zOverlay: "--uios-z-overlay",
    zModal: "--uios-z-modal",
    zToast: "--uios-z-toast"
  };

  // Compares JS tokens with the live CSS variables. Returns a list of mismatches.
  function checkSync() {
    var styles = getComputedStyle(document.documentElement);
    var mismatches = [];
    Object.keys(cssNames).forEach(function (key) {
      var cssValue = styles.getPropertyValue(cssNames[key]).trim();
      var jsValue = String(theme[key]).trim();
      if (cssValue.replace(/\s+/g, "").toLowerCase() !== jsValue.replace(/\s+/g, "").toLowerCase()) {
        mismatches.push({ token: key, css: cssValue, js: jsValue });
      }
    });
    return mismatches;
  }

  window.UIOS = window.UIOS || {};
  window.UIOS.theme = theme;
  window.UIOS.cssNames = cssNames;
  window.UIOS.checkSync = checkSync;
})();
