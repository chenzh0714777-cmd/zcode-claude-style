/**
 * Extra stylesheet bundles:
 *  - caretCss(): the drawn composer caret (lives in document, follows a Range)
 *  - homeCss(): scoped inside the home panel's own Shadow Root (draft page)
 *  - markdownPaletteCss(): optional heading/quote tinting by the active card
 *
 * Reveal's `::highlight(...)` rules are also emitted here (8 alpha steps, curve
 * 2, matching upstream's feature-sheets.mjs).
 */

import { RADII } from "./palette.mjs";

export function caretCss() {
  return `/* Drawn caret: only active on surfaces the script explicitly marks. */
html [data-zds-caret="1"] {
  caret-color: transparent !important;
}
.zds-caret-layer {
  position: fixed;
  left: 0;
  top: 0;
  width: 2px;
  min-width: 2px;
  height: 20px;
  margin: 0;
  padding: 0;
  border: 0;
  border-radius: 1px;
  background: var(--zds-caret-color, var(--color-foreground, #161616));
  pointer-events: none;
  z-index: 2147483000;
  visibility: hidden;
  will-change: transform;
  transition: transform 80ms ease;
}
.zds-caret-layer[data-visible="1"] {
  visibility: visible;
  animation: zds-caret-blink 1000ms step-end infinite;
}
@keyframes zds-caret-blink {
  50% { opacity: 0; }
}
@media (prefers-reduced-motion: reduce) {
  html:not([data-zds-motion-full]) .zds-caret-layer { transition: none; animation: none; }
}`;
}

export function revealCss() {
  const steps = 8;
  const rules = [];
  for (let step = 0; step < steps; step++) {
    const name = `zds-tok-${step}`;
    const reached = step / (steps - 1);
    const alpha = ((1 - (1 - reached) ** 2) * 100).toFixed(2);
    rules.push(`html[data-zds-reveal="1"] [data-zds-reveal-owner]::highlight(${name}) {
  color: color-mix(in srgb, var(--zds-run-color, currentColor) ${alpha}%, transparent);
}`);
  }
  return rules.join("\n");
}

export function markdownPaletteCss() {
  return `html .prose h1,
html .prose h2 {
  color: color-mix(in srgb, var(--color-foreground) 88%, var(--zds-accent));
}
html .prose blockquote {
  border-left-color: color-mix(in srgb, var(--zds-accent) 55%, transparent);
}`;
}

/** Shadow-DOM stylesheet for the home greeting + usage panel (draft page). */
export function homeCss() {
  const heatRamp = [24, 44, 64, 82, 100];
  const heatRules = heatRamp
    .map(
      (share, i) =>
        `.zds-heat-cell[data-level="${i + 1}"] { background: color-mix(in srgb, var(--zds-heat-ink) ${share}%, var(--zds-heat-empty)); }`
    )
    .join("\n    ");

  return `
    :host { all: initial; }
    * { box-sizing: border-box; }
    :host {
      font-family: var(--font-sans, ui-sans-serif, system-ui, sans-serif);
      color: var(--color-foreground, #161616);
    }
    .zds-wrap {
      width: min(672px, 100%);
      margin: 0 auto;
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      gap: 12px;
      padding-top: 6px;
      padding-bottom: 8px;
      position: relative;
      z-index: 1;
    }
    .zds-wrap[data-layout="classic"] { align-items: center; }

    .zds-greet-row {
      display: flex; align-items: center; gap: 8px;
      font-family: var(--font-sans, ui-sans-serif, system-ui, sans-serif);
      font-size: 20px; font-weight: 500; line-height: 26px; letter-spacing: 0;
      color: var(--color-foreground, #161616);
      padding-left: 2px;
    }
    .zds-greet-row img { width: 22px; height: 22px; display: block; flex: none; }
    .zds-home-wmark { width: 28px; height: 21px; display: block; flex: none; background-color: #4d6bfe; -webkit-mask-repeat: no-repeat; mask-repeat: no-repeat; -webkit-mask-size: contain; mask-size: contain; }
    .zds-greet-text { font-family: inherit; font-size: inherit; font-weight: inherit; letter-spacing: inherit; }

    .zds-classic-greet {
      display: flex; align-items: center; justify-content: center; gap: 10px;
      font-family: var(--font-sans, ui-sans-serif, system-ui, sans-serif);
      font-size: 26px; font-weight: 500; line-height: 34px; color: var(--color-foreground, #161616);
      padding: 10px 0 4px;
    }
    .zds-classic-greet img { width: 28px; height: 28px; display: block; }

    .zds-panel {
      width: 480px; max-width: 100%;
      display: flex; flex-direction: column; gap: 12px;
      padding: 12px 12px 13px 15px;
      border-radius: ${RADII.card};
      background: color-mix(in srgb, var(--color-foreground, #161616) 4%, var(--color-card, #ffffff));
      color: var(--color-foreground, #161616);
      max-height: min(48vh, 430px);
      overflow-y: auto;
      scrollbar-width: thin;
      scrollbar-color: var(--zds-scrollbar, rgba(213,213,213,0.9)) transparent;
    }
    .zds-panel-head { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
    .zds-tabs, .zds-ranges { display: flex; align-items: center; gap: 2px; }
    .zds-tab, .zds-range {
      appearance: none; margin: 0; border: 0; background: transparent;
      color: var(--zds-ink-3, #91888b);
      font-family: inherit; font-size: 12px; font-weight: 400; line-height: 18px;
      padding: 1px 8px; border-radius: 5px; cursor: pointer;
      transition: background-color 120ms ease, color 120ms ease;
    }
    .zds-tab:hover:not([data-active]), .zds-range:hover:not([data-active]) {
      background: color-mix(in srgb, var(--color-foreground, #161616) 5%, transparent);
      color: var(--color-foreground, #161616);
    }
    .zds-tab[data-active="1"], .zds-range[data-active="1"] {
      background: color-mix(in srgb, var(--color-foreground, #161616) 11%, var(--color-card, #ffffff));
      color: var(--color-foreground, #161616);
    }

    .zds-stats { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 4px; }
    .zds-stat {
      display: flex; flex-direction: column; gap: 2px; min-width: 0;
      padding: 5px 8px; border-radius: 8px;
      background: color-mix(in srgb, var(--color-foreground, #161616) 15%, var(--color-card, #ffffff));
    }
    .zds-stat-label {
      color: var(--zds-ink-3, #91888b); font-size: 12px; line-height: 16px;
      white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
    }
    .zds-stat-value {
      color: var(--color-foreground, #161616); font-size: 13px; font-weight: 600; line-height: 18px;
      white-space: nowrap; overflow: hidden; text-overflow: ellipsis; font-variant-numeric: tabular-nums;
    }
    .zds-stat[data-stat="model"] .zds-stat-value { font-weight: 400; }

    .zds-heat {
      display: grid; grid-auto-flow: column; grid-template-rows: repeat(7, 1fr);
      grid-auto-columns: 1fr; gap: 3px; align-content: start; position: relative;
      contain: layout style;
      --zds-heat-ink: #3b6ecf;
      --zds-heat-empty: color-mix(in srgb, var(--color-foreground, #161616) 11%, transparent);
    }
    .zds-heat-cell { position: relative; aspect-ratio: 1; border-radius: 3px; background: var(--zds-heat-empty); }
    ${heatRules}
    .zds-heat-hint {
      position: absolute; z-index: 5; pointer-events: none; opacity: 0;
      background: var(--color-foreground, #161616);
      color: var(--color-background, #ffffff);
      font-size: 11px; font-weight: 500; line-height: 17px; padding: 2px 7px;
      border-radius: 6px; white-space: nowrap; font-variant-numeric: tabular-nums;
      transition: opacity 100ms ease;
    }
    .zds-heat-hint[data-on="1"] { opacity: 1; }

    .zds-fun { color: var(--zds-ink-3, #91888b); font-size: 12px; line-height: 16px; }

    .zds-models { display: flex; flex-direction: column; gap: 7px; }
    .zds-model-row { display: flex; flex-direction: column; gap: 4px; }
    .zds-model-line { display: flex; align-items: baseline; justify-content: space-between; gap: 10px; font-size: 12px; }
    .zds-model-name { color: var(--color-foreground); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .zds-model-meta { color: var(--zds-ink-3); font-size: 11.5px; font-variant-numeric: tabular-nums; flex: none; }
    .zds-model-bar { height: 4px; border-radius: 99px; background: var(--zds-heat-empty); overflow: hidden; }
    .zds-model-bar > i { display: block; height: 100%; background: var(--zds-heat-ink); border-radius: 99px; }
    .zds-empty { color: var(--zds-ink-3); font-size: 12px; padding: 6px 0; }
  `;
}

/** Host-DOM chrome rules: sidebar brand lockup, sidebar spacing, ongoing markers, turn rail. */
export function chromeExtraCss() {
  return `
/* Sidebar brand lockup (masked SVG art, upstream theme/sidebar.css technique). */
[data-zds-brand-row] {
  display: flex; align-items: center; gap: 9px;
  height: 40px; padding: 0 18px 4px; pointer-events: none; user-select: none;
  position: relative; z-index: 1;
}
[data-zds-brand-row] .zds-bm, [data-zds-brand-row] .zds-bw {
  display: block; flex: none;
  background-color: var(--zds-logo-ink, #161616);
  -webkit-mask-repeat: no-repeat; mask-repeat: no-repeat;
  -webkit-mask-position: center; mask-position: center;
  -webkit-mask-size: contain; mask-size: contain;
}
[data-zds-brand-row] .zds-bm {
  -webkit-mask-image: var(--zds-bm-mask); mask-image: var(--zds-bm-mask);
}
[data-zds-brand-row] .zds-bw {
  -webkit-mask-image: var(--zds-bw-mask); mask-image: var(--zds-bw-mask);
}

/* Sidebar layout spacing (左侧栏布局: relaxed / compact). */
html[data-zds-sidebar-layout="compact"] aside button:is([data-size="lg"], [data-size="default"]) {
  height: 26px !important;
}
html[data-zds-sidebar-layout="relaxed"] aside button:is([data-size="lg"], [data-size="default"]) {
  height: 36px !important;
}

/* Ongoing conversation marker (进行中对话的动效: breathe / ring / shimmer + side). */
@keyframes zds-status-breathe { 0%, 100% { opacity: 0.3; } 50% { opacity: 1; } }
@keyframes zds-ring-turn { to { transform: rotate(360deg); } }
@keyframes zds-ongoing-sweep { 0% { background-position: 120% 0; } 100% { background-position: -120% 0; } }
html[data-zds-ongoing] aside button:has(svg.animate-spin) { position: relative; }
html[data-zds-ongoing-side="right"] aside button:has(svg.animate-spin) { padding-right: 24px !important; }
html[data-zds-ongoing-side="right"] aside div:has(> svg.animate-spin) {
  position: absolute !important; right: 6px !important; left: auto !important; top: 50% !important; margin-top: -8px !important;
}
html[data-zds-ongoing="breathe"] aside svg.animate-spin {
  animation: zds-status-breathe 1200ms ease-in-out infinite !important;
  color: #898781 !important;
}
html[data-zds-ongoing="ring"] aside svg.animate-spin {
  animation: zds-ring-turn 850ms linear infinite !important;
  color: var(--zds-accent) !important;
}
html[data-zds-ongoing="shimmer"] aside svg.animate-spin {
  animation: none !important; opacity: 0.4; color: var(--zds-ink-3) !important;
}
html[data-zds-ongoing="shimmer"] aside button:has(svg.animate-spin) span.truncate,
html[data-zds-ongoing="shimmer"] aside button:has(svg.animate-spin) [class*="truncate"] {
  background-image: linear-gradient(100deg, var(--zds-ink-2) 0%, var(--zds-ink-2) 38%, var(--zds-accent) 50%, var(--zds-ink-2) 62%) !important;
  background-size: 220% 100% !important;
  -webkit-background-clip: text !important; background-clip: text !important;
  color: transparent !important;
  animation: zds-ongoing-sweep 1500ms steps(48, end) infinite !important;
}

/* Turn navigation rail (turn-nav). */
.zds-turn-rail {
  position: fixed; z-index: 60; display: flex; flex-direction: column; gap: 6px;
  padding: 6px 4px; pointer-events: auto;
}
.zds-turn-mark {
  display: block; width: 14px; height: 3px; padding: 0; border: 0; border-radius: 2px;
  background: var(--zds-ink-4); opacity: 0.45; cursor: pointer;
  transition: opacity 120ms ease, background-color 120ms ease, width 120ms ease;
}
.zds-turn-mark:hover { opacity: 1; width: 20px; background: var(--zds-accent); }

/* Ripple canvas host stacking (upstream home-ripple.css isolation approach). */
html[data-zds-ripple="1"] [data-zds-ripple-host] {
  isolation: isolate; position: relative;
}
html[data-zds-ripple="1"] [data-zds-ripple-host] > .zds-ripple-canvas {
  position: absolute; top: 0; left: 0; z-index: -1; pointer-events: none;
}
`;
}
