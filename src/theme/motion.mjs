/**
 * Motion layer for zcode-claude-style.
 *
 * IMPORTANT INVARIANT: rules in this sheet never animate `transform` on host
 * elements and never set `transform-origin` or `filter` on them. ZCode's
 * popovers, dropdowns and menus are positioned by Floating UI / Radix with an
 * inline `transform: translate3d(...)` — a CSS `transform` animation overrides
 * that inline transform and throws the popover to the top-left corner. Host
 * motion here is therefore opacity-only; transforms are reserved for our own
 * shadow-DOM settings page and the composer caret.
 */

const KEYFRAMES = `
@keyframes zds-fade-in {
  from { opacity: 0; }
  to { opacity: 1; }
}
@keyframes zds-breathe {
  0%, 100% { opacity: 0.45; }
  50% { opacity: 1; }
}
@keyframes zds-sweep {
  0% { background-position: 120% 0; }
  100% { background-position: -120% 0; }
}
`;

const CONTROLS = `
/* Control feedback: colour/border/shadow transitions only, never position. */
button,
[role="button"],
[role="tab"],
[role="menuitem"],
a {
  transition-property: background-color, border-color, color, box-shadow, opacity;
  transition-duration: var(--zds-duration-feedback);
  transition-timing-function: var(--zds-ease-standard);
}

aside button {
  transition-duration: var(--zds-duration-surface);
  transition-timing-function: var(--zds-ease-standard);
}

input, textarea, select, [contenteditable="true"] {
  transition: border-color var(--zds-duration-feedback) var(--zds-ease-standard),
              box-shadow var(--zds-duration-feedback) var(--zds-ease-standard),
              background-color var(--zds-duration-surface) var(--zds-ease-standard);
}
`;

const SURFACES = `
/* Floating surfaces fade in by opacity only; their inline transform stays untouched. */
[role="dialog"],
[role="alertdialog"],
[role="menu"],
[role="listbox"],
[role="tooltip"],
[data-sonner-toast] {
  animation: zds-fade-in var(--zds-duration-surface) ease-out;
}

/* Messages and prose children fade in without moving or clipping them. */
.prose > [data-zds-entered] {
  animation: zds-fade-in var(--zds-duration-reveal) ease-out;
}

/* Running-status warm sweep band. */
.animated-gradient-text {
  background-image: linear-gradient(
    100deg,
    currentColor 0%,
    currentColor 38%,
    var(--zds-shimmer-soft) 50%,
    currentColor 62%,
    currentColor 100%
  ) !important;
  background-size: 220% 100% !important;
  animation: zds-sweep 2.8s linear infinite !important;
}

[data-zds-status="running"],
[data-status="running"] {
  animation: zds-breathe 1.2s ease-in-out infinite;
}
`;

const REDUCED = `
@media (prefers-reduced-motion: reduce) {
  html:not([data-zds-motion-full]) *,
  html:not([data-zds-motion-full]) *::before,
  html:not([data-zds-motion-full]) *::after {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
    scroll-behavior: auto !important;
  }
}
`;

export function motionCss() {
  return [KEYFRAMES, CONTROLS, SURFACES, REDUCED].join("\n");
}
