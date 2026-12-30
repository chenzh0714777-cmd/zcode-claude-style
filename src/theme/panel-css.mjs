/**
 * Shadow-DOM stylesheet for the settings page — modelled on upstream
 * dsh-claude-style's settings-cards.css, caret.css and settings page tabs
 * (外观 / 输入 / 动效). Scoped to the shadow root, so host Tailwind classes
 * and our skin's own rules cannot clash with it.
 */

export function buildPanelCss() {
  return `
    :host {
      all: initial;
      position: fixed;
      left: 264px; top: 0; right: 0; bottom: 0;
      z-index: 2147483000;
      display: block;
      background: var(--color-background, #fff);
      color: var(--color-foreground, #161616);
      font-family: var(--font-sans, system-ui, -apple-system, "Microsoft YaHei UI", sans-serif);
      font-size: 13px; line-height: 1.55;
      border-left: 1px solid var(--zds-divider);
    }
    * { box-sizing: border-box; }
    [hidden] { display: none !important; }
    .page { display: flex; flex-direction: column; height: 100%; }

    header {
      display: flex; align-items: center; gap: 10px;
      padding: 14px 22px 10px;
    }
    .back {
      width: 26px; height: 26px; border-radius: 8px; flex: none;
      border: 1px solid transparent; background: transparent;
      color: var(--zds-ink-2); cursor: pointer; font-size: 15px; line-height: 1;
      display: grid; place-items: center;
      transition: background-color 120ms ease, color 120ms ease;
    }
    .back:hover { background: var(--zds-hover-plate); color: var(--zds-ink); }
    header h1 {
      margin: 0; font-family: inherit;
      font-size: 15px; font-weight: 600; letter-spacing: -0.01em; color: var(--zds-ink);
    }
    .tag { margin-left: auto; font-size: 11px; color: var(--zds-ink-3); }

    .tabs {
      display: flex; align-items: center; gap: 4px;
      padding: 0 22px; border-bottom: 1px solid var(--zds-divider);
    }
    .tab-btn {
      appearance: none; border: 0; background: transparent; cursor: pointer;
      padding: 8px 12px; font: inherit; font-size: 12.5px; color: var(--zds-ink-3);
      border-bottom: 2px solid transparent; margin-bottom: -1px;
      transition: color 120ms ease, border-color 120ms ease;
    }
    .tab-btn:hover { color: var(--zds-ink); }
    .tab-btn[data-active="1"] { color: var(--zds-ink); border-bottom-color: var(--zds-card-accent); font-weight: 600; }

    .body { flex: 1; overflow: auto; padding: 22px 22px 48px; }
    .body::-webkit-scrollbar { width: 10px; }
    .body::-webkit-scrollbar-thumb {
      background-color: var(--zds-scrollbar); border: 3px solid transparent;
      background-clip: content-box; border-radius: 999px;
    }

    .sec { max-width: 760px; margin: 0 auto 28px; }
    .sec-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 16px; }
    .sec-title { font-size: 13.5px; font-weight: 600; color: var(--zds-ink); }
    .sec-desc { margin-top: 3px; font-size: 12px; color: var(--zds-ink-3); line-height: 1.5; }
    .sec-body { margin-top: 12px; }

    .row {
      display: flex; align-items: center; justify-content: space-between;
      gap: 16px; padding: 12px 0; border-top: 1px solid var(--zds-divider);
    }
    .row:last-child { border-bottom: 1px solid var(--zds-divider); }
    .row-text { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
    .t { font-size: 12.5px; color: var(--zds-ink); font-weight: 500; }
    .s { font-size: 11.5px; color: var(--zds-ink-3); }
    .value { font-size: 11.5px; color: var(--zds-ink-2); flex: none; }

    .p-cards { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; }
    .p-cards[data-cols="2"] { grid-template-columns: repeat(2, minmax(0, 1fr)); max-width: 520px; }
    .pcard {
      display: flex; flex-direction: column; align-items: center; box-sizing: border-box;
      border: 1px solid var(--color-card-border, var(--zds-divider));
      border-radius: 12px; background: var(--zds-card);
      color: var(--zds-ink); font: inherit; cursor: pointer;
      padding: 14px 12px 10px; text-align: center;
      transition: border-color 120ms ease, box-shadow 120ms ease;
    }
    .pcard:hover { border-color: var(--color-border-hover, var(--zds-ink-3)); }
    .pcard[data-active="1"] {
      border-color: var(--zds-card-accent);
      box-shadow: 0 0 0 1px var(--zds-card-accent);
    }
    .pcard-label { margin-top: 10px; font-size: 12.5px; font-weight: 500; color: var(--zds-ink); }
    .pcard-actions { display: flex; align-items: center; justify-content: center; min-height: 18px; margin-top: 4px; }
    .mini-btn {
      border: 0; background: none; color: var(--zds-ink-3); font: inherit; font-size: 11.5px;
      cursor: pointer; padding: 0;
    }
    .mini-btn:hover { color: var(--zds-ink); }
    .mini-tag { font-size: 11px; color: var(--zds-card-accent); }

    /* Home layout miniature previews (关闭 / 对话 / 编程), drawn like upstream's cards. */
    .mock {
      position: relative; width: 100%; height: 116px; overflow: hidden;
      border-radius: 8px; border: 1px solid var(--zds-divider);
      background: var(--color-background, #fff);
      display: flex; flex-direction: column; align-items: center;
      font-family: var(--font-sans, system-ui, sans-serif);
    }
    .mock-row-center { flex: 1; display: flex; flex-direction: column; justify-content: center; align-items: center; width: 100%; }
    .mock-greet { font-size: 10px; color: var(--zds-ink-2); display: flex; align-items: center; gap: 4px; line-height: 14px; }
    .mock-greet img { width: 11px; height: 11px; display: block; }
    .mock-greet-strong { color: var(--zds-ink); font-weight: 500; }
    .mock-mini-bar {
      width: 76%; height: 20px; margin-top: 6px; border-radius: 4px;
      border: 1px solid var(--zds-divider); background: var(--color-input, var(--color-background));
      padding: 4px 5px; display: flex; justify-content: space-between;
    }
    .mock-mini-bar i { display: block; width: 26%; height: 3px; margin-top: 1px; border-radius: 2px; background: var(--color-border-hover); }
    .mock-mini-bar em { display: block; width: 18%; height: 4px; border-radius: 3px; background: var(--color-border); }
    .mock-panel {
      width: 82%; margin-top: 5px; border-radius: 5px; padding: 4px;
      background: color-mix(in srgb, var(--color-foreground, #161616) 5%, var(--color-card, #fff));
    }
    .mock-panel-head { display: flex; justify-content: space-between; margin-bottom: 3px; }
    .mock-panel-head b { display: block; width: 16px; height: 4px; border-radius: 2px; background: var(--color-border-hover); }
    .mock-stats { display: grid; grid-template-columns: repeat(3, 1fr); gap: 2px; margin-bottom: 3px; }
    .mock-stats i { height: 6px; border-radius: 2px; background: color-mix(in srgb, var(--color-foreground, #161616) 13%, var(--color-card, #fff)); }
    .mock-heat { display: grid; grid-template-rows: repeat(3, 3px); grid-auto-flow: column; grid-auto-columns: 3px; justify-content: space-between; gap: 2px; }
    .mock-heat i { background: color-mix(in srgb, #3b6ecf var(--mheat, 0%), transparent); border-radius: 1px; }
    .mock-bottom { width: 100%; padding: 0 12% 12px; margin-top: auto; }
    .mock-bar-wide { width: 88% !important; margin-left: auto !important; margin-right: auto !important; }
    .mock-bar-full { width: 100%; margin: 0; }
    .mock-studio-inner { width: 100%; padding: 8px 9px 0; display: flex; flex-direction: column; }
    .spacer { height: 14px; }

    /* Palette swatch cards. */
    .pal-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px; }
    .swatch {
      display: flex; flex-direction: column; gap: 9px; padding: 12px;
      border-radius: 12px; border: 1px solid var(--color-card-border, var(--zds-divider));
      background: var(--zds-card); cursor: pointer; text-align: left;
      transition: border-color 120ms ease, box-shadow 120ms ease;
    }
    .swatch:hover { border-color: var(--zds-ink-3); }
    .swatch[data-on="1"] { border-color: var(--zds-card-accent); box-shadow: 0 0 0 1px var(--zds-card-accent); }
    .sw-name { font-size: 12.5px; font-weight: 600; color: var(--zds-ink); }
    .sw-row { display: flex; gap: 6px; }
    .sw-chip { width: 22px; height: 22px; border-radius: 6px; border: 1px solid var(--zds-divider); }
    .sw-chip[data-chip="canvas"] { background: var(--chip-canvas, transparent); }
    .sw-chip[data-chip="sidebar"] { background: var(--chip-sidebar, transparent); }
    .sw-chip[data-chip="accent"] { background: var(--chip-accent, transparent); }
    .sw-chip[data-chip="ink"] { background: var(--chip-ink, transparent); }

    /* Mascot preview stage: live crab / whalegirl canvas or Deepy gif. */
    .mascot-stage {
      width: 100%; height: 86px; display: flex; align-items: flex-end; justify-content: center;
      padding-bottom: 4px; border-radius: 8px; overflow: hidden;
      background: color-mix(in srgb, var(--color-foreground, #161616) 3%, var(--color-card, #fff));
    }
    .mascot-stage canvas { display: block; image-rendering: pixelated; }
    .mascot-stage img.deepy { width: 74px; height: 74px; object-fit: contain; display: block; }

    /* Caret & reveal preview samples (ported from upstream). */
    .sample-box { width: 100%; height: 44px; display: flex; align-items: center; justify-content: flex-start; padding-left: 8px; }
    .caret-sample { position: relative; display: inline-block; font-size: 13.5px; line-height: 24px; white-space: nowrap; color: var(--zds-ink-2); }
    .caret-sample-text { padding-left: 6px; }
    .caret-piece { visibility: hidden; }
    .caret-piece[data-in] { visibility: visible; }
    .caret-bar {
      position: absolute; top: 3px; bottom: 3px; left: 0; width: 2px; border-radius: 1px;
      background: currentColor; transform: translateX(var(--zds-caret-x, 0px));
      animation: zds-panel-blink 1000ms step-end infinite;
    }
    .caret-bar[data-typing] { animation: none; }
    .caret-bar.caret-glide { transition: transform 80ms ease; }
    .caret-bar.caret-jump { transition: none; }
    @keyframes zds-panel-blink { 50% { opacity: 0; } }

    .reveal-sample { font-size: 13px; line-height: 24px; color: var(--zds-ink-2); white-space: nowrap; }
    .reveal-piece { opacity: 0; }
    .reveal-piece[data-in] { opacity: 1; transition: opacity 240ms ease-out; }
    .reveal-card-plain .reveal-piece[data-in] { transition: none; }

    .seg { display: inline-flex; padding: 2px; gap: 2px; background: var(--zds-bubble); border-radius: 8px; flex: none; }
    .seg button {
      border: 0; background: transparent; font: inherit; font-size: 12px; color: var(--zds-ink-2);
      padding: 4px 10px; border-radius: 6px; cursor: pointer;
      transition: background-color 120ms ease, color 120ms ease;
    }
    .seg button[data-on="1"] { background: var(--color-card, #fff); color: var(--zds-ink); font-weight: 500; box-shadow: 0 1px 2px rgba(0,0,0,0.06); }

    .sw {
      width: 34px; height: 19px; border-radius: 999px; flex: none;
      border: 1px solid var(--zds-divider); background: transparent;
      cursor: pointer; position: relative;
      transition: background-color 120ms ease;
    }
    .sw::after {
      content: ''; position: absolute; top: 2px; left: 2px; width: 13px; height: 13px;
      border-radius: 999px; background: var(--zds-ink-3);
      transition: transform 260ms cubic-bezier(0.34, 1.45, 0.64, 1), background-color 120ms ease;
    }
    .sw[data-on="1"] { background: var(--zds-card-accent); border-color: transparent; }
    .sw[data-on="1"]::after { transform: translateX(15px); background: #fff; }

    .text-btn {
      border: 0; background: transparent; color: var(--zds-ui-link);
      font: inherit; font-size: 12px; cursor: pointer; padding: 0; flex: none;
    }
    .text-btn:hover { text-decoration: underline; }
    .name-input {
      border: 1px solid var(--color-input-border); border-radius: 6px; background: var(--color-input);
      color: var(--zds-ink); font: inherit; font-size: 12px; padding: 4px 8px; width: 96px;
    }


    /* Upstream segmented tab strip with sliding highlight. */
    .seg-strip {
      position: relative; display: flex; align-items: center; gap: 2px;
      margin: 4px 22px 0; padding: 3px; border-radius: 9px;
      background: var(--zds-bubble, var(--color-surface)); width: fit-content;
    }
    .seg-strip .seg-glide {
      position: absolute; top: 3px; bottom: 3px; left: 0; width: 80px;
      border-radius: 7px; background: var(--color-card, #fff);
      box-shadow: 0 1px 3px rgba(0,0,0,0.10);
      transition: transform 200ms cubic-bezier(0.22, 1, 0.36, 1), width 200ms cubic-bezier(0.22, 1, 0.36, 1);
      pointer-events: none;
    }
    .seg-strip button {
      position: relative; z-index: 1; appearance: none; border: 0; background: transparent;
      font: inherit; font-size: 12px; color: var(--zds-ink-3); padding: 4px 12px;
      border-radius: 7px; cursor: pointer; transition: color 150ms ease;
    }
    .seg-strip button[data-active="1"] { color: var(--zds-ink); font-weight: 600; }

    .row-block { flex-direction: column; align-items: stretch; gap: 12px; }
    .row-sub { border-top: 0 !important; padding-top: 2px; }
    .row-off { opacity: 0.55; }
    .row-seg-right { display: flex; align-items: center; justify-content: space-between; gap: 14px; flex-wrap: wrap; }
    .group-h {
      font-size: 11.5px; font-weight: 500; letter-spacing: 0.04em;
      color: var(--zds-ink-3); margin: 20px 0 4px;
    }
    .sec { margin-bottom: 16px; }
    .sec-title { font-size: 12.5px; font-weight: 500; }
    .tag-exp {
      display: inline-block; margin-left: 6px; padding: 0 6px; border-radius: 4px;
      font-size: 10px; font-weight: 500; vertical-align: middle;
      background: color-mix(in srgb, var(--zds-accent) 13%, transparent); color: var(--zds-ui-link);
    }

    /* Brand cards (Claude mark+word / DeepSeek lockup) & settings brand seat card. */
    .brand-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
    .brand-card {
      display: flex; align-items: center; justify-content: center; gap: 10px;
      min-height: 76px; padding: 14px 12px;
    }
    .brand-lockup { display: flex; align-items: center; gap: 9px; min-height: 36px; }
    .brand-lockup .bl-m, .brand-lockup .bl-w {
      display: block; background-color: var(--zds-ink);
      -webkit-mask-repeat: no-repeat; mask-repeat: no-repeat;
      -webkit-mask-position: center; mask-position: center; -webkit-mask-size: contain; mask-size: contain;
    }

    /* Typeface role cards (正文字体 / 界面字体 / 代码字体). */
    .tf-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; }
    .tf-card { align-items: stretch; gap: 8px; padding: 8px; }
    .tf-sample {
      display: flex; flex-direction: column; justify-content: center; gap: 6px;
      height: 84px; padding: 12px 12px; border: 0.5px solid var(--zds-divider);
      border-radius: 7px; background: var(--color-background, #fff); overflow: hidden;
    }
    .tf-title { font-size: 16px; font-weight: 500; line-height: 1.3; color: var(--zds-ink); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .tf-sub { font-size: 14.5px; line-height: 1.4; color: var(--zds-ink-2); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .tf-meta { display: flex; flex-direction: column; gap: 2px; padding: 0 2px; }
    .tf-role { font-size: 12px; font-weight: 500; color: var(--zds-ink); }
    .tf-family { font-size: 11px; color: var(--zds-ink-3); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }

    /* Round colour discs. */
    .discs { display: flex; align-items: center; gap: 8px; }
    .disc { width: 22px; height: 22px; border-radius: 999px; border: 1px solid var(--zds-divider); }
    .disc.d1 { background: var(--chip-canvas, transparent); }
    .disc.d2 { background: var(--chip-sidebar, transparent); }
    .disc.d3 { background: var(--chip-accent, transparent); }
    .disc.d4 { background: var(--chip-ink, transparent); }

    /* Percent slider row. */
    .pct-wrap { display: flex; align-items: center; gap: 10px; flex: none; }
    .pct-wrap input[type="range"] { width: 140px; accent-color: var(--zds-card-accent); }

    /* Ongoing conversation preview sample. */
    .og-sample {
      width: 100%; height: 56px; border-radius: 8px; padding: 0 12px;
      display: flex; align-items: center; justify-content: space-between;
      background: color-mix(in srgb, var(--color-foreground) 4%, var(--color-card));
      font-size: 12.5px; color: var(--zds-ink-2);
    }
    .og-dot { width: 10px; height: 10px; border-radius: 999px; background: #898781; display: block; }
    .og-dot[data-look="breathe"] { animation: zds-og-breathe 1200ms ease-in-out infinite; }
    .og-dot[data-look="ring"] {
      background: transparent; border: 2px solid var(--zds-card-accent); border-top-color: transparent;
      animation: zds-og-spin 850ms linear infinite;
    }
    .og-dot[data-look="shimmer"] { opacity: 0.4; }
    @keyframes zds-og-breathe { 0%, 100% { opacity: 0.3; } 50% { opacity: 1; } }
    @keyframes zds-og-spin { to { transform: rotate(360deg); } }
    .og-title[data-look="shimmer"] {
      background-image: linear-gradient(100deg, var(--zds-ink-2) 0%, var(--zds-ink-2) 38%, var(--zds-card-accent) 50%, var(--zds-ink-2) 62%);
      background-size: 220% 100%; -webkit-background-clip: text; background-clip: text; color: transparent;
      animation: zds-og-sweep 1500ms steps(24, end) infinite;
    }
    @keyframes zds-og-sweep { from { background-position: 120% 0; } to { background-position: -120% 0; } }

    .notice-bar {
      margin-top: 10px; padding: 8px 10px; border-radius: 8px; font-size: 12px;
      background: var(--zds-accent-tint); color: var(--zds-ink);
      display: flex; align-items: center; justify-content: space-between; gap: 10px;
    }

    @media (max-width: 760px) {
      .p-cards, .pal-grid { grid-template-columns: 1fr; }
    }
  `;
}
