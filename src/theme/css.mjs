/**
 * Turns a colour card into CSS for the ZCode desktop renderer.
 *
 * Three layers, same split as the upstream dsh-claude-style skin:
 *
 * 1. **Tokens.** ZCode is Tailwind v4: its UI reads semantic `--color-*`
 *    variables declared under :root / .theme-zai-light / .theme-zai-dark. We
 *    override them on <html> with !important so the skin wins whichever theme
 *    class the app has put there, and remap the raw neutral ramps so utilities
 *    that hard-code `bg-neutral-100` / `dark:text-zinc-300` follow the card.
 *
 * 2. **Shape.** Radius ladder 4/8/16, serif display for headings, hairlines,
 *    thin scrollbars, flat composer shadow, editorial links and inline code.
 *
 * 3. **Chrome.** The sidebar nav row that opens the settings page, the Deepy
 *    mascot anchor, and the status inks that stay literal across cards.
 */

import { CARDS, CONTEXT, DURATION, LITERAL, RADII, tones } from "./palette.mjs";
export { motionCss } from "./motion.mjs";
export { buildPanelCss } from "./panel-css.mjs";

/** ZCode semantic token → card tone key. Names verified against live 349-token sheet. */
const TOKEN_MAP = [
  // window / page
  ["--color-background", "canvas"],
  ["--color-background-alt", "surface-1"],
  ["--color-background-win-alt", "surface-1"],
  ["--color-bg", "canvas"],
  ["--color-panel", "sidebar"],
  ["--color-sidebar", "sidebar"],
  ["--color-header", "surface-1"],
  // surfaces
  ["--color-card", "card"],
  ["--color-card-selected", "hover-plate"],
  ["--color-card-border", "border-1"],
  ["--color-surface", "hover-wash"],
  ["--color-surface-hover", "hover-plate"],
  ["--color-hover", "hover-plate"],
  ["--color-selected", "hover-wash"],
  ["--color-menu", "overlay"],
  ["--color-menu-hover", "hover-plate"],
  ["--color-popover", "overlay"],
  ["--color-popover-border", "border-2"],
  ["--color-popover-foreground", "ink"],
  ["--color-popover-header", "surface-1"],
  ["--color-toast", "overlay"],
  ["--color-tooltip", "overlay"],
  ["--color-tooltip-foreground", "ink"],
  ["--color-tooltip-tag", "chip"],
  ["--color-tooltip-tag-foreground", "ink-2"],
  ["--color-tab", "surface-1"],
  ["--color-tab-active", "card"],
  ["--color-tab-border", "border-1"],
  // fields
  ["--color-input", "inset"],
  ["--color-input-focused", "canvas"],
  ["--color-input-border", "border-1"],
  ["--color-input-border-hover", "border-2"],
  ["--color-input-border-focused", "accent"],
  // ink
  ["--color-foreground", "ink"],
  ["--color-foreground-subtle", "ink-2"],
  ["--color-foreground-subtlest", "ink-3"],
  ["--color-foreground-inverse", "inverse-ink"],
  ["--color-primary", "ink"],
  ["--color-primary-foreground", "canvas"],
  ["--color-secondary", "chip"],
  ["--color-tag", "chip"],
  // accent / links
  ["--color-brand", "accent"],
  ["--color-accent", "accent-tint"],
  ["--color-ring", "accent"],
  ["--color-link", "ui-link"],
  ["--color-resize-handle", "accent"],
  // rules
  ["--color-border", "border-1"],
  ["--color-border-hover", "border-2"],
  // content
  ["--color-user-message-bubble", "bubble"],
  ["--color-markdown-inline-code", "code-wash"],
  ["--color-idle-task", "ui-link"],
  ["--color-idle-task-surface", "accent-tint"],
  ["--color-progress-surface", "accent-tint"],
  ["--color-progress-surface-foreground", "ui-link"],
  ["--color-feedback-privacy-hint", "ink-3"],
  ["--color-interaction-ask-surface", "accent-tint"],
  ["--color-interaction-ask-foreground", "ink"],
  ["--color-interaction-ask-fill", "accent"],
  ["--color-interaction-confirmation-surface", "surface-1"],
  ["--color-interaction-confirmation-foreground", "ink"],
  // workflow graph node kinds: neutral chrome, accent only on the active kinds
  ["--color-command-node", "accent-tint"],
  ["--color-command-node-foreground", "ui-link"],
  ["--color-command-node-hover", "accent-active"],
  ["--color-file-node", "surface-1"],
  ["--color-file-node-foreground", "ink-2"],
  ["--color-file-node-hover", "hover-plate"],
  ["--color-plugin-node", "surface-1"],
  ["--color-plugin-node-foreground", "ink-2"],
  ["--color-plugin-node-hover", "hover-plate"],
  ["--color-session-node", "surface-1"],
  ["--color-session-node-foreground", "ink-2"],
  ["--color-session-node-hover", "hover-plate"],
  ["--color-skill-node", "surface-1"],
  ["--color-skill-node-foreground", "ink-2"],
  ["--color-skill-node-hover", "hover-plate"],
  ["--color-subagent-node", "surface-1"],
  ["--color-subagent-node-foreground", "ink-2"],
  ["--color-subagent-node-hover", "hover-plate"],
  // terminal follows the canvas rather than a cold stone ramp
  ["--color-terminal-bg", "canvas"],
  ["--color-terminal-fg", "ink"],
  ["--color-terminal-black", "ink-2"],
  ["--color-terminal-white", "ink-3"],
  ["--color-terminal-cursor", "ink"],
  ["--color-terminal-cursor-accent", "canvas"],
  ["--color-terminal-selection", "accent-active"],
  ["--color-terminal-selection-inactive", "accent-tint"],
];

function proseBlock(t) {
  const map = {
    body: t.ink,
    headings: t.ink,
    lead: t["ink-2"],
    links: t.link,
    bold: t.ink,
    counters: t["ink-3"],
    bullets: t["ink-4"],
    hr: t["border-1"],
    quotes: t["ink-2"],
    "quote-borders": t["border-2"],
    captions: t["ink-3"],
    kbd: t.ink,
    code: t["inline-code-fg"],
    "pre-bg": t["code-block"],
    "pre-code": t.ink,
    "th-borders": t["border-2"],
    "td-borders": t["border-1"],
    "kbd-shadows": "0 0 0 1px rgba(0, 0, 0, 0.08) inset",
  };
  const lines = [];
  for (const [key, value] of Object.entries(map)) {
    lines.push(`  --tw-prose-${key}: ${value} !important;`);
    lines.push(`  --tw-prose-invert-${key}: ${value} !important;`);
  }
  // Declared on .prose itself: a custom property on the element beats one
  // inherited from html no matter the ancestor's !important.
  return `.prose, .prose-invert, [class*="prose"] {\n${lines.join("\n")}\n}`;
}

function alpha(hex, a) {
  const m = /^#([0-9a-f]{6})$/i.exec(hex);
  if (!m) return hex;
  const n = parseInt(m[1], 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
}

function extraTokens(t, scheme) {
  const schemeInk = (defs) => (scheme === "dark" ? defs.dark : defs.light);
  const ctx = Object.fromEntries(
    Object.entries(CONTEXT).map(([k, v]) => [`--zds-context-${k}`, schemeInk(v)])
  );
  return {
    ...ctx,
    "--color-context-breakdown-1": CONTEXT.messages[scheme],
    "--color-context-breakdown-2": CONTEXT.assistant[scheme],
    "--color-context-breakdown-3": CONTEXT["tool-call"][scheme],
    "--color-context-breakdown-4": CONTEXT["tool-result"][scheme],
    "--color-context-breakdown-5": CONTEXT.tools[scheme],
    "--color-context-breakdown-6": CONTEXT.attachment[scheme],
    "--color-context-breakdown-7": CONTEXT.system[scheme],
    "--color-trajectory-user": CONTEXT.messages[scheme],
    "--color-trajectory-assistant": CONTEXT.assistant[scheme],
    "--color-trajectory-reasoning": CONTEXT.assistant[scheme],
    "--color-trajectory-tool-call": CONTEXT["tool-call"][scheme],
    "--color-trajectory-tool-result": CONTEXT["tool-result"][scheme],
    "--color-workflow-rule": t["border-1"],
    "--color-workflow-trace": t["ink-4"],
    "--color-workflow-trace-strong": t["ink-3"],
    "--color-find-highlight":
      scheme === "dark" ? "rgba(250, 178, 25, 0.28)" : "#fde68a",
    "--color-find-highlight-active":
      scheme === "dark" ? "rgba(250, 178, 25, 0.45)" : "#facc15",
    // Private tokens: surfaces the skin owns (mascot plate, settings page).
    "--zds-canvas": t.canvas,
    "--zds-card": t.card,
    "--zds-sidebar": t.sidebar,
    "--zds-divider": t.divider,
    "--zds-hover-plate": t["hover-plate"],
    "--zds-bubble": t.bubble,
    "--zds-ink": t.ink,
    "--zds-ink-2": t["ink-2"],
    "--zds-ink-3": t["ink-3"],
    "--zds-ink-4": t["ink-4"],
    "--zds-link": t.link,
    "--zds-link-underline": t["link-underline"],
    "--zds-ui-link": t["ui-link"],
    "--zds-code-wash": t["code-wash"],
    "--zds-code-block": t["code-block"],
    "--zds-inline-code-fg": t["inline-code-fg"],
    "--zds-shadow": t["shadow-lv2"],
    "--zds-scrollbar": t.scrollbar,
    "--zds-scrollbar-hover": t["scrollbar-hover"],
    "--zds-accent": t.accent,
    "--zds-accent-hover": t["accent-hover"],
    "--zds-accent-active": t["accent-active"],
    "--zds-accent-tint": t["accent-tint"],
    "--zds-on-accent": t["on-accent"],
    "--zds-status-unread": LITERAL["status-unread"],
    "--zds-status-awaiting": LITERAL["status-awaiting"],
    "--zds-status-running": LITERAL["status-running"],
    "--zds-field-ring": LITERAL["field-ring"],
    "--zds-meter-peak": schemeInk({
      light: LITERAL["meter-peak-light"],
      dark: LITERAL["meter-peak-dark"],
    }),
    "--zds-meter-valley": schemeInk({
      light: LITERAL["meter-valley-light"],
      dark: LITERAL["meter-valley-dark"],
    }),
    "--zds-focus-ring": schemeInk({
      light: LITERAL["focus-ring-light"],
      dark: LITERAL["focus-ring-dark"],
    }),
    "--zds-duration-instant": DURATION.instant,
    "--zds-duration-feedback": DURATION.feedback,
    "--zds-duration-reveal": DURATION.reveal,
    "--zds-duration-enter": DURATION.enter,
    "--zds-duration-surface": DURATION.surface,
    "--zds-duration-exit": DURATION.exit,
    "--zds-duration-slide": DURATION.slide,
    "--zds-duration-fade": DURATION.fade,
    "--zds-duration-bounce": DURATION.bounce,
    "--zds-ease-standard": "cubic-bezier(0.25, 0.1, 0.25, 1)",
    "--zds-ease-settle": "cubic-bezier(0.22, 1, 0.36, 1)",
    "--zds-ease-spring": "cubic-bezier(0.34, 1.45, 0.64, 1)",
    "--zds-ease-enter": "cubic-bezier(0.34, 1.3, 0.64, 1)",
    "--zds-shimmer-soft": alpha(t.accent, scheme === "dark" ? 0.52 : 0.4),
    "--zds-shimmer-glow": alpha(t.accent, scheme === "dark" ? 0.45 : 0.3),
  };
}

/** Raw Tailwind ramps: hard-coded utilities follow the card instead of staying cold gray. */
function rampTokens(t, scheme) {
  const dark = scheme === "dark";
  return {
    "--color-neutral-50": dark ? t.ink : t.canvas,
    "--color-neutral-100": dark ? t["surface-3"] : t.sidebar,
    "--color-neutral-200": dark ? t["surface-3"] : t["hover-plate"],
    "--color-neutral-300": dark ? t["ink-2"] : t["border-2"],
    "--color-neutral-500": t["ink-3"],
    "--color-neutral-700": dark ? t["surface-2"] : t.ink,
    "--color-neutral-800": dark ? t["surface-2"] : t.ink,
    "--color-neutral-900": dark ? t.canvas : t["inverse-fill"],
    "--color-neutral-950": t.ink,
    "--color-zinc-950": t.ink,
    "--color-zinc-800": dark ? t["surface-2"] : t["ink-2"],
    "--color-zinc-500": t["ink-3"],
    "--color-zinc-400": t["ink-3"],
    "--color-zinc-300": dark ? t["ink-2"] : t["border-2"],
    "--color-zinc-100": dark ? t["surface-2"] : t.sidebar,
    "--color-gray-900": t.ink,
    "--color-gray-700": t["ink-2"],
    "--color-gray-400": t["ink-3"],
    "--color-gray-100": dark ? t["surface-2"] : t.sidebar,
    "--color-slate-900": t.ink,
    "--color-slate-700": t["ink-2"],
    "--color-slate-300": dark ? t["ink-2"] : t["border-2"],
    "--color-slate-200": dark ? t["surface-3"] : t["border-1"],
    "--color-slate-500": t["ink-3"],
    "--color-slate-50": dark ? t["surface-1"] : t.canvas,
    "--color-white": dark ? t.ink : "#fff",
    "--color-black": dark ? t.canvas : t.ink,
    "--zds-scratch": dark ? t["surface-1"] : t["table-head"],
  };
}

function declarations(map) {
  return Object.entries(map)
    .filter(([, v]) => typeof v === "string" && v.length > 0)
    .map(([k, v]) => `${k}: ${v} !important;`)
    .join("\n  ");
}

function tokenBlock(card, scheme) {
  const entry = CARDS[card] ?? CARDS.claude;
  const t = tones(card, scheme);
  const map = {
    ...Object.fromEntries(TOKEN_MAP.map(([token, key]) => [token, t[key]])),
    ...extraTokens(t, scheme),
    ...rampTokens(t, scheme),
    "--zds-card-name": `"${entry.label}"`,
    "--zds-card-accent": entry.accent,
  };
  return `html {
  color-scheme: ${scheme};
  ${declarations(map)}
}`;
}

/** @font-face block; emitted once per injection, independent of the card. */
export function buildFontFaceCss(fonts) {
  if (!fonts) return "";
  const faces = [];
  if (fonts.sans) {
    faces.push(`@font-face {
  font-family: "ZDS Sans";
  src: url(${fonts.sans}) format("woff2");
  font-weight: 100 900;
  font-display: swap;
}`);
  }
  if (fonts.serif) {
    faces.push(`@font-face {
  font-family: "ZDS Serif";
  src: url(${fonts.serif}) format("woff2");
  font-weight: 200 900;
  font-display: swap;
}`);
  }
  if (fonts.mono) {
    faces.push(`@font-face {
  font-family: "ZDS Mono";
  src: url(${fonts.mono}) format("woff2");
  font-weight: 100 800;
  font-display: swap;
}`);
  }
  return faces.join("\n");
}

function typography(useFonts) {
  const sans = useFonts
    ? `"ZDS Sans", ui-sans-serif, system-ui, -apple-system, "Segoe UI", "Microsoft YaHei UI", "PingFang SC", "Noto Sans SC", sans-serif`
    : `ui-sans-serif, system-ui, -apple-system, "Segoe UI", "Microsoft YaHei UI", "PingFang SC", "Noto Sans SC", sans-serif`;
  const mono = useFonts
    ? `"ZDS Mono", ui-monospace, SFMono-Regular, "SF Mono", Menlo, Consolas, "Liberation Mono", monospace`
    : `ui-monospace, SFMono-Regular, "SF Mono", Menlo, Consolas, "Liberation Mono", monospace`;
  const serif = useFonts
    ? `"ZDS Serif", "Noto Serif SC", "Source Han Serif SC", "Songti SC", "STSong", serif`
    : `"Noto Serif SC", "Source Han Serif SC", "Songti SC", "STSong", Georgia, serif`;

  return `html {
  --font-sans: ${sans} !important;
  --font-mono: ${mono} !important;
  --zds-font-serif: ${serif};
  --font-weight-normal: 400 !important;
  --font-weight-medium: 500 !important;
  --font-weight-semibold: 600 !important;
  --font-weight-bold: 620 !important;
  /* shape ladder: 4 / 6 / 8 / 12 / 16, flatter than the host's dashboard */
  --radius-xs: ${RADII.xs} !important;
  --radius-sm: ${RADII.sm} !important;
  --radius-md: ${RADII.md} !important;
  --radius-lg: ${RADII.lg} !important;
  --radius-xl: ${RADII.lg} !important;
  --radius-2xl: ${RADII.lg} !important;
  --radius-3xl: 24px !important;
  --shadow-composer-soft: none !important;
  --shadow-sm: 0 1px 2px rgba(0, 0, 0, 0.04) !important;
  --shadow-md: 0 2px 6px rgba(0, 0, 0, 0.05) !important;
  --shadow-lg: var(--zds-shadow) !important;
}

html[data-zds-typeface="system"] {
  --font-sans: ui-sans-serif, system-ui, -apple-system, "Segoe UI", "Microsoft YaHei UI", "PingFang SC", sans-serif !important;
}
html[data-zds-typeface="host"] {
  --font-sans: ${""}ui-sans-serif, system-ui, -apple-system, "Segoe UI", "Microsoft YaHei UI", "PingFang SC", sans-serif !important;
}

/* Heading voice: weight plus slightly negative tracking; the face comes from the
   serif sheet when it is mounted. */
.prose :is(h1, h2, h3, h4, h5, h6),
[class*="prose-h"] {
  font-weight: 600 !important;
  letter-spacing: -0.011em;
}

/* Warm bloom compensation: white text on a dark ground reads heavier, so the
   reading weight drops one notch in the dark scheme. */
html.dark,
html.theme-zai-dark {
  --font-weight-normal: 360 !important;
  --font-weight-medium: 460 !important;
  --font-weight-semibold: 550 !important;
}
html.dark .prose,
html.dark .prose :is(p, li, dd, td, blockquote),
html.theme-zai-dark .prose,
html.theme-zai-dark .prose :is(p, li, dd, td, blockquote) {
  font-weight: var(--font-weight-normal) !important;
}

/* Claude typeface's prose role is serif (upstream FONT_PRESET_PRIMARY_LABEL.claude.prose). */
html[data-zds-typeface="claude"] .prose {
  font-family: var(--zds-font-prose, var(--zds-font-serif)) !important;
}
html[data-zds-typeface="claude"] .prose :is(pre, code, kbd) {
  font-family: var(--font-mono) !important;
}`;
}

/** Serif display face, mounted as its own <style id="zds-serif"> so toggling is live. */
export function serifCss() {
  return `/* Serif display: headings, display numerals and prose titles read Claude's
   editorial voice; body copy and chrome stay on the UI sans so labels keep
   their crispness at 12–13px. */
h1, h2, h3,
.prose :is(h1, h2, h3, h4, h5, h6),
[class*="prose-h"],
[data-hero-title],
[class*="welcome-title"],
[class*="hero-title"] {
  font-family: var(--zds-font-serif) !important;
  font-optical-sizing: auto;
  letter-spacing: -0.014em;
}
h1, [data-hero-title], [class*="welcome-title"], [class*="hero-title"] {
  font-weight: 560 !important;
}
.prose :is(h1, h2, h3, h4, h5, h6) {
  font-weight: 580 !important;
}`;
}

function surfaces() {
  return `/* Hairline composer plate — only where composerScope applies (set on html). */
html[data-zds-composer-scope="all"] .chat-composer-input-surface,
html[data-zds-composer-scope="all"] .highspeed-composer-surface,
html[data-zds-composer-scope="hero"][data-zds-page-kind="draft"] .chat-composer-input-surface,
html[data-zds-composer-scope="conversation"][data-zds-page-kind="chat"] .chat-composer-input-surface {
  border-color: var(--zds-divider) !important;
  box-shadow: none !important;
  background-color: var(--color-input) !important;
}
html[data-zds-composer-scope="off"] .chat-composer-input-surface,
html[data-zds-composer-scope="hero"][data-zds-page-kind="chat"] .chat-composer-input-surface,
html[data-zds-composer-scope="conversation"][data-zds-page-kind="draft"] .chat-composer-input-surface {
  /* composerScope off: leave the host card alone */
}
/* Bottom gap tuning on the dock (composerBottomGap). */
html[data-zds-gap="compact"] [data-v4-composer-dock] {
  margin-bottom: -6px !important;
}
html[data-zds-gap="roomy"] [data-v4-composer-dock] {
  margin-bottom: 8px !important;
}

/* Inline code reads as a wash with the card's own ink, never a gray chip. */
.prose code:not(pre code) {
  background-color: var(--zds-code-wash) !important;
  color: var(--zds-inline-code-fg) !important;
  border-radius: ${RADII.xs} !important;
  padding: 0.1em 0.32em;
}

/* Fenced blocks sit on the card's code rung with a hairline. */
.prose pre {
  background-color: var(--zds-code-block, var(--zds-scratch)) !important;
  border: 1px solid var(--color-border) !important;
  border-radius: ${RADII.md} !important;
}

/* Markdown links: the card's link ink with a soft underline, not the accent. */
.prose a {
  color: var(--zds-link) !important;
  text-decoration-color: var(--zds-link-underline);
  text-underline-offset: 0.18em;
}
.prose a:hover {
  color: var(--zds-ui-link) !important;
  text-decoration-color: color-mix(in srgb, var(--zds-link) 80%, transparent);
}

hr {
  border-color: var(--zds-divider) !important;
}

/* Thin, self-effacing scrollbars. */
* {
  scrollbar-width: thin;
  scrollbar-color: var(--zds-scrollbar) transparent;
}
*::-webkit-scrollbar {
  width: 10px;
  height: 10px;
}
*::-webkit-scrollbar-track {
  background: transparent;
}
*::-webkit-scrollbar-thumb {
  background-color: var(--zds-scrollbar);
  border: 3px solid transparent;
  background-clip: content-box;
  border-radius: ${RADII.pill};
}
*::-webkit-scrollbar-thumb:hover {
  background-color: var(--zds-scrollbar-hover);
}

::selection {
  background: var(--zds-accent-active);
  color: var(--color-foreground);
}

/* Keyboard focus uses the host ring at the card's ink weight, never the brand accent. */
:focus-visible {
  outline-color: var(--zds-focus-ring) !important;
}

/* Waiting / unread / running stay literal across cards. */
[data-zds-status="unread"] {
  background-color: var(--zds-status-unread) !important;
}
[data-zds-status="awaiting"] {
  background-color: var(--zds-status-awaiting) !important;
}
[data-zds-status="running"] {
  background-color: var(--zds-status-running) !important;
}`;
}

function navRowCss() {
  return `[data-zds-nav][data-zds-active="1"] {
  background-color: var(--color-hover) !important;
  color: var(--color-foreground) !important;
}`;
}

function mascotCss() {
  return `#zds-mascot {
  position: fixed;
  left: auto;
  right: 62px;
  top: calc(100vh - 210px);
  z-index: 2147483000;
  pointer-events: none;
  user-select: none;
  transition: opacity var(--zds-duration-surface) var(--zds-ease-standard);
  opacity: 0;
}
#zds-mascot[data-visible="1"] {
  opacity: 1;
}
.zds-mascot-visual {
  position: absolute;
  left: 0;
  top: 0;
  pointer-events: none;
}
#zds-mascot img.deepy {
  display: block;
  width: 74px;
  height: 74px;
  object-fit: contain;
  image-rendering: auto;
  filter: drop-shadow(0 4px 10px rgba(0, 0, 0, 0.10));
}
#zds-mascot canvas {
  display: block;
  image-rendering: pixelated;
}
/* Dedicated pointer window on the character (upstream .crab-hit): root stays pointer-events:none. */
.zds-mascot-hit {
  position: absolute;
  inset: 0;
  pointer-events: auto;
  cursor: grab;
  touch-action: none;
  user-select: none;
}
#zds-mascot[data-lifted="1"] .zds-mascot-hit {
  cursor: grabbing;
}
/* Pixel speech bubble from upstream mascot-bubble.css (accent 2px open-corner outline + stepped tail). */
#zds-mascot .zds-mascot-bubble {
  position: absolute;
  right: 0;
  bottom: calc(100% + 8px);
  display: none;
  grid-template-columns: auto auto;
  column-gap: 8px;
  row-gap: 4px;
  padding: 6px 8px;
  background: var(--zds-card, #ffffff);
  box-shadow:
    0 -2px 0 0 var(--zds-card-accent, #d97757),
    0 2px 0 0 var(--zds-card-accent, #d97757),
    -2px 0 0 0 var(--zds-card-accent, #d97757),
    2px 0 0 0 var(--zds-card-accent, #d97757);
  color: var(--zds-ink, #161616);
  font-family: var(--font-mono, ui-monospace, monospace);
  font-size: 12px;
  line-height: 14px;
  font-weight: 500;
  white-space: nowrap;
  pointer-events: none;
  z-index: 3;
}
#zds-mascot .zds-mascot-bubble[data-open="1"] {
  display: grid;
}
#zds-mascot .zds-mascot-bubble::after {
  content: "";
  position: absolute;
  top: calc(100% + 2px);
  right: 14px;
  width: 2px;
  height: 2px;
  background: var(--zds-card-accent, #d97757);
  box-shadow: -2px 0 0 0 var(--zds-card-accent, #d97757), -4px 0 0 0 var(--zds-card-accent, #d97757), -2px 2px 0 0 var(--zds-card-accent, #d97757);
}
#zds-mascot .zds-mascot-bubble .zds-b-sub {
  color: var(--zds-ink-3, #91888a);
  font-weight: 400;
}
@media (prefers-reduced-motion: reduce) {
  #zds-mascot { transition: none; }
}`;
}

/**
 * @param {object} opts
 * @param {keyof typeof CARDS} opts.card
 * @param {"light"|"dark"} opts.scheme
 * @param {boolean} [opts.mascot]
 * @param {boolean} [opts.panel]
 * @param {boolean} [opts.useFonts]
 */
export function buildCss(opts) {
  const {
    card = "claude",
    scheme = "light",
    mascot = true,
    panel = true,
    useFonts = false,
  } = opts;
  return [
    tokenBlock(card, scheme),
    proseBlock(tones(card, scheme)),
    typography(useFonts),
    surfaces(),
    mascot ? mascotCss() : "",
    panel ? navRowCss() : "",
  ]
    .filter(Boolean)
    .join("\n\n");
}

export function buildCssNoFonts(opts) {
  return buildCss({ ...opts, useFonts: false });
}

export { TOKEN_MAP };
