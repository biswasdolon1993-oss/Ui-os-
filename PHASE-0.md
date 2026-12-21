# UI OS · Phase 0 · Foundation

Status: **approved by founder** (sync check passed on Acode).
Signature theme: **Obsidian Titanium**.

## Files

| File | Role |
|---|---|
| `index.html` | Entry page. Shows the tokens, previews the Phase 1 components, runs the sync check. |
| `tokens.css` | Design tokens as CSS variables. Source of truth for styling. |
| `tokens.js` | Same tokens as a frozen JS object, exposed as `window.UIOS.theme`. |
| `components.css` | Phase 1 component styles (card, prompt bar, command bar). |
| `components.js` | Phase 1 component behavior. |
| `shell.html`, `shell.css`, `shell.js` | Phase 1 desktop/mobile shell. |
| `PHASE-0.md` | This document. |

Stable modules will move into `modules/` in a later phase (not created yet).

## Naming convention

- Every CSS variable starts with `--uios-`, e.g. `--uios-accent`.
- Every class, ID, and global starts with `uios-` or sits under `window.UIOS`.
- Files are lowercase with hyphens, e.g. `window-manager.js`.

## Design tokens (Obsidian Titanium)

| Token | Value |
|---|---|
| Canvas | `#09090b` |
| Surface | `#121215` with gradient overlay |
| Elevated surface | `#1c1c21` (dropdowns, popovers, floating bars) |
| Border | `1px solid rgba(255,255,255,0.08)` |
| Border hover | `rgba(59,130,246,0.5)` (cobalt glow) |
| Text / muted | `#fafafa` / `#a1a1aa` |
| Accent (primary) | `#fafafa` (titanium white) |
| Text on accent | `#09090b` |
| Accent 2 (secondary) | `#3b82f6` (electric cobalt) |
| Radius control / surface | `12px` / `16px` |
| Motion | `150ms` fast, spring `cubic-bezier(0.34, 1.56, 0.64, 1)` |
| Font | System sans-serif stack, heading tracking `-0.02em` |

The token list has 23 entries, and `tokens.js` checks all of them on load.

## Z-index ladder

| Token | Value | Use |
|---|---|---|
| `--uios-z-base` | 0 | Normal content |
| `--uios-z-dropdown` | 20 | Menus, popovers, command results |
| `--uios-z-sticky` | 30 | Top bar, taskbar |
| `--uios-z-overlay` | 40 | Launcher and backdrops |
| `--uios-z-modal` | 50 | Dialogs |
| `--uios-z-toast` | 60 | Notifications |

## Theme presets (Pro, later)

Presets override the same variables under `:root[data-theme="..."]`, placed after the default block in `tokens.css`. No preset ships in Phase 0 or 1.

## Motion rules

- Animate only `transform`, `opacity`, and `visibility`. Glows and spotlights are pseudo-elements faded with opacity.
- Spring easing for overlays and hover lift.
- Every animated component has a `prefers-reduced-motion: reduce` fallback.

## Free Core vs Pro (approved)

- **Free Core:** window manager, desktop shell with taskbar, app registry API, dark theme.
- **Pro:** command palette, notifications and event bus, settings app, theme engine with accent switching and reduced motion, persistence, demo kit and buyer README.

## Phase 0 done checklist

- [x] Tokens defined as CSS variables
- [x] Tokens mirrored as a JS theme object
- [x] Sync check runs on load and reports mismatches
- [x] File structure and naming convention documented
- [x] Free/Pro boundary recorded
- [x] Founder review passed (sync check: all tokens match)
