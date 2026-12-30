/**
 * Colour cards for zcode-claude-style.
 *
 * Ported from Nwflower/dsh-claude-style's design tokens (docs/STYLE.md):
 * six built-in presets (claude, deepseek, parchment, forest, dusk, rose) share
 * one five-seed model (accent, canvas, text, code, link) plus optional sidebar
 * and bubble seeds. The `claude` and `deepseek` cards carry the exact literal
 * values from the upstream generated table; the other four are derived at
 * module load from their seeds through the same OKLCH tone ladder.
 *
 * Rules kept from upstream:
 *  - never pure #000000 and never cold untinted grays;
 *  - light chips are darkened from canvas, dark chips are alpha washes of ink;
 *  - the accent is taken straight from the seed and never re-tinted.
 */

const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));

function hexToRgb(hex) {
  let h = String(hex || "").trim().replace(/^#/, "");
  if (h.length === 3) h = h.split("").map((c) => c + c).join("");
  if (h.length !== 6) return null;
  const n = parseInt(h, 16);
  if (Number.isNaN(n)) return null;
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}

const toLinear = (v) => {
  const c = v / 255;
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
};
const fromLinear = (v) => {
  const c = clamp(v);
  return c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055;
};

function rgbToOklch({ r, g, b }) {
  const lr = toLinear(r), lg = toLinear(g), lb = toLinear(b);
  const l = 0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb;
  const m = 0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb;
  const s = 0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb;
  const l_ = Math.cbrt(l), m_ = Math.cbrt(m), s_ = Math.cbrt(s);
  const L = 0.2104542553 * l_ + 0.793617785 * m_ - 0.0040720468 * s_;
  const A = 1.9779984951 * l_ - 2.428592205 * m_ + 0.4505937099 * s_;
  const B = 0.0259040371 * l_ + 0.7827717662 * m_ - 0.808675766 * s_;
  return { l: L, c: Math.hypot(A, B), h: (Math.atan2(B, A) * 180) / Math.PI };
}

function oklchToHex({ l, c, h }) {
  const hr = (h * Math.PI) / 180;
  const A = c * Math.cos(hr);
  const B = c * Math.sin(hr);
  const l_ = l + 0.3963377774 * A + 0.2158037573 * B;
  const m_ = l - 0.1055613458 * A - 0.0638541728 * B;
  const s_ = l - 0.0894841775 * A - 1.291485548 * B;
  const L = l_ ** 3, M = m_ ** 3, S = s_ ** 3;
  const lr = 4.0767416621 * L - 3.3077115913 * M + 0.2309699292 * S;
  const lg = -1.2684380046 * L + 2.6097574011 * M - 0.3413193965 * S;
  const lb = -0.0041960863 * L - 0.7034186147 * M + 1.707614701 * S;
  const to255 = (v) => Math.round(clamp(fromLinear(v)) * 255);
  const hex = (n) => n.toString(16).padStart(2, "0");
  // Out-of-gamut: desaturate towards the L axis until every channel fits.
  if (lr < -0.0001 || lr > 1.0001 || lg < -0.0001 || lg > 1.0001 || lb < -0.0001 || lb > 1.0001) {
    let lo = 0, hi = c;
    for (let i = 0; i < 14; i++) {
      const mid = (lo + hi) / 2;
      const A2 = mid * Math.cos(hr), B2 = mid * Math.sin(hr);
      const l2 = l + 0.3963377774 * A2 + 0.2158037573 * B2;
      const m2 = l - 0.1055613458 * A2 - 0.0638541728 * B2;
      const s2 = l - 0.0894841775 * A2 - 1.291485548 * B2;
      const L2 = l2 ** 3, M2 = m2 ** 3, S2 = s2 ** 3;
      const r2 = 4.0767416621 * L2 - 3.3077115913 * M2 + 0.2309699292 * S2;
      const g2 = -1.2684380046 * L2 + 2.6097574011 * M2 - 0.3413193965 * S2;
      const b2 = -0.0041960863 * L2 - 0.7034186147 * M2 + 1.707614701 * S2;
      if (r2 < 0 || r2 > 1 || g2 < 0 || g2 > 1 || b2 < 0 || b2 > 1) hi = mid; else lo = mid;
    }
    return oklchToHex({ l, c: lo, h });
  }
  return `#${hex(to255(lr))}${hex(to255(lg))}${hex(to255(lb))}`;
}

/** All tone arithmetic happens in OKLCH so cards derive consistently. */
function shift(color, { dl = 0, dc = 0, cMul = 1, cSet, hAdd = 0 } = {}) {
  const rgb = hexToRgb(color);
  if (!rgb) return color;
  const lch = rgbToOklch(rgb);
  return oklchToHex({
    l: clamp(lch.l + dl),
    c: clamp(cSet !== undefined ? cSet : Math.max(0, lch.c * cMul + dc)),
    h: lch.h + hAdd,
  });
}

/** `#rrggbb` → `rgba(r, g, b, a)`; other strings pass through. */
function alpha(hex, a) {
  const rgb = hexToRgb(hex);
  if (!rgb) return hex;
  return `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${a})`;
}

/**
 * Seeds. Canvas/text/sidebar/bubble/link/code pairs come from upstream's
 * generated card table (docs/STYLE.md); `edges`, `logoInk` are card metadata.
 */
export const SEEDS = {
  claude: {
    label: "Claude",
    accent: "#d97757",
    canvasLight: "#ffffff", canvasDark: "#191919",
    textLight: "#161616", textDark: "#fdfdfd",
    sidebarLight: "#fafafa", sidebarDark: "#1f1f1f",
    bubbleLight: "#f4f2f3", bubbleDark: "rgba(255, 255, 255, 0.06)",
    linkLight: "#184f95", linkDark: "#8ab4f8",
    codeLight: "#161616", codeDark: "#fdfdfd",
    edges: "highlight", logoInk: "ink",
  },
  deepseek: {
    label: "DeepSeek",
    accent: "#4d6bfe",
    canvasLight: "#fbfcff", canvasDark: "#13161d",
    textLight: "#131416", textDark: "#f4f9ff",
    sidebarLight: "#f7f9ff", sidebarDark: "#13161d",
    bubbleLight: "#ecf0ff", bubbleDark: "#262b36",
    linkLight: "#3b56d9", linkDark: "#8fa4ff",
    codeLight: "#0f1115", codeDark: "#eef1f8",
    edges: "surface", logoInk: "accent",
  },
  parchment: {
    label: "羊皮纸",
    accent: "#b5673a",
    canvasLight: "#f7f1e3", canvasDark: "#1d1a16",
    textLight: "#100c04", textDark: "#fffef9",
    sidebarLight: "#f7f0e1", sidebarDark: "#1d1a16",
    bubbleLight: "#ebe5d5", bubbleDark: "rgba(255, 255, 250, 0.06)",
    linkLight: "#8f4a1c", linkDark: "#e3a676",
    codeLight: "#2a241c", codeDark: "#f3ecdf",
    edges: "highlight", logoInk: "ink",
  },
  forest: {
    label: "森林",
    accent: "#3f8f6f",
    canvasLight: "#f7fbf7", canvasDark: "#151a17",
    textLight: "#101310", textDark: "#f7fffa",
    sidebarLight: "#f6fbf6", sidebarDark: "#151a17",
    bubbleLight: "#eaefea", bubbleDark: "rgba(249, 255, 252, 0.06)",
    linkLight: "#256b50", linkDark: "#7fcfae",
    codeLight: "#14201a", codeDark: "#e9f2ec",
    edges: "surface", logoInk: "ink",
  },
  dusk: {
    label: "暮色",
    accent: "#8a6ae6",
    canvasLight: "#faf8ff", canvasDark: "#18161f",
    textLight: "#121116", textDark: "#fcf9ff",
    sidebarLight: "#faf7ff", sidebarDark: "#18161f",
    bubbleLight: "#eeebf4", bubbleDark: "rgba(255, 254, 255, 0.06)",
    linkLight: "#5b3fc4", linkDark: "#b3a1ff",
    codeLight: "#17132a", codeDark: "#efecfa",
    edges: "surface", logoInk: "ink",
  },
  rose: {
    label: "蔷薇",
    accent: "#d4577c",
    canvasLight: "#fdf1f2", canvasDark: "#1d1618",
    textLight: "#140c0d", textDark: "#fff9fc",
    sidebarLight: "#fef0f1", sidebarDark: "#1d1618",
    bubbleLight: "#f2e4e5", bubbleDark: "rgba(255, 253, 255, 0.06)",
    linkLight: "#a8325a", linkDark: "#f29bb4",
    codeLight: "#24141a", codeDark: "#f8ecef",
    edges: "highlight", logoInk: "ink",
  },
};

const SHADOW_LIGHT = "0 4px 18px rgba(20, 20, 19, 0.10), 0 1px 3px rgba(20, 20, 19, 0.05)";
const SHADOW_DARK = "0 4px 16px rgba(0, 0, 0, 0.30), 0 1px 3px rgba(0, 0, 0, 0.14)";

/** The upstream tone ladder, applied to a seed card. */
function deriveTones(seed, scheme) {
  const dark = scheme === "dark";
  const canvas = dark ? seed.canvasDark : seed.canvasLight;
  const ink = dark ? seed.textDark : seed.textLight;
  const accent = seed.accent;
  const sidebar = dark ? seed.sidebarDark : seed.sidebarLight;
  const bubble = dark ? seed.bubbleDark : seed.bubbleLight;
  const link = dark ? seed.linkDark : seed.linkLight;
  const codeInk = dark ? seed.codeDark : seed.codeLight;

  const base = {
    canvas,
    "surface-1": dark ? shift(canvas, { dl: 0.036 }) : canvas,
    "surface-2": dark ? shift(canvas, { dl: 0.065 }) : canvas,
    "surface-3": dark ? shift(canvas, { dl: 0.104 }) : shift(canvas, { dl: 0.002 }),
    overlay: dark ? shift(canvas, { dl: 0.065 }) : shift(canvas, { dl: 0.01, cSet: 0 }),
    "code-block": dark ? shift(canvas, { dl: 0.036 }) : shift(canvas, { dl: -0.036 }),
    "code-block-banner": dark ? shift(canvas, { dl: 0.065 }) : shift(canvas, { dl: -0.036 }),
    inset: dark ? shift(canvas, { dl: -0.024 }) : shift(canvas, { dl: 0.01, cMul: 0.75 }),
    "hover-plate": dark ? shift(canvas, { dl: 0.104 }) : shift(canvas, { dl: -0.034 }),
    "table-head": dark ? shift(canvas, { dl: 0.065 }) : shift(canvas, { dl: -0.034 }),
    chip: dark ? canvas : shift(canvas, { dl: -0.019 }),
    card: dark ? shift(canvas, { dl: 0.044 }) : canvas,
    sidebar,
    bubble,
    accent,
    "accent-hover": dark
      ? shift(accent, { dl: 0.071, cMul: 0.91, hAdd: 2 })
      : shift(accent, { dl: -0.063, cMul: 1.01 }),
    "accent-active": dark
      ? alpha(accent, 0.3)
      : (() => {
          const rgb = hexToRgb(shift(accent, { dl: 0.068, cMul: 1.1, hAdd: 1 }));
          return rgb ? `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0.26)` : accent;
        })(),
    "accent-tint": shift(accent, { cSet: dark ? 0.055 : 0.028 }),
    "on-accent": dark ? shift(canvas, { dl: 0.775, cSet: 0 }) : canvas,
    "hover-wash": dark ? alpha(ink, 0.08) : alpha(ink, 0.08),
    "code-wash": dark ? alpha(ink, 0.05) : alpha(ink, 0.05),
    divider: alpha(ink, dark ? 0.06 : 0.05),
    ink,
    "ink-2": dark
      ? shift(ink, { dl: -0.21, dc: 0.009 })
      : shift(ink, { dl: 0.327, dc: 0.01 }),
    "ink-3": dark
      ? shift(ink, { dl: -0.323, dc: 0.012 })
      : shift(ink, { dl: 0.436, dc: 0.011 }),
    "ink-4": dark
      ? shift(ink, { dl: -0.445, dc: 0.01 })
      : shift(ink, { dl: 0.55, dc: 0.007 }),
    shimmer: ink,
    "inverse-ink": dark ? shift(canvas, { dl: -0.011 }) : shift(canvas, { dl: 0.011 }),
    "inverse-fill": ink,
    "inline-code-fg": codeInk,
    link,
    "link-underline": alpha(link, 0.6),
    "ui-link": dark ? shift(accent, { dl: 0.1, cMul: 0.72 }) : shift(accent, { dl: -0.069, cMul: 0.95 }),
    "ui-link-hover": dark ? shift(accent, { dl: 0.19, cMul: 0.7 }) : shift(accent, { dl: -0.143, cMul: 0.9 }),
    "logo-ink": seed.logoInk === "accent" ? accent : ink,
    "shadow-lv2": dark ? SHADOW_DARK : SHADOW_LIGHT,
  };

  if (dark) {
    base["border-1"] = seed.edges === "surface" ? shift(canvas, { dl: 0.069 }) : alpha(ink, 0.09);
    base["border-2"] = seed.edges === "surface" ? shift(canvas, { dl: 0.108 }) : alpha(ink, 0.18);
    base["border-3"] = seed.edges === "surface" ? shift(canvas, { dl: 0.161 }) : alpha(ink, 0.3);
    base.scrollbar = alpha(shift(canvas, { dl: 0.1 }), 0.9);
    base["scrollbar-hover"] = alpha(shift(canvas, { dl: 0.24 }), 0.9);
  } else {
    base["border-1"] = shift(canvas, { dl: -0.067 });
    base["border-2"] = shift(canvas, { dl: -0.098 });
    base["border-3"] = shift(canvas, { dl: -0.144 });
    base.scrollbar = alpha(shift(canvas, { dl: -0.128 }), 0.9);
    base["scrollbar-hover"] = alpha(shift(canvas, { dl: -0.368 }), 0.8);
  }
  return base;
}

/**
 * Literal values from upstream's generated token table for the two fully
 * specified cards. Anything not listed falls back to the ladder derivation.
 */
const EXACT = {
  claude: {
    light: {
      canvas: "#ffffff", "surface-1": "#ffffff", "surface-2": "#ffffff", "surface-3": "#ffffff",
      overlay: "#ffffff", "border-1": "#e9e9e9", "border-2": "#dedede", "border-3": "#cfcfcf",
      divider: "rgba(22, 22, 22, 0.05)", accent: "#d97757", "accent-hover": "#c46343",
      "accent-active": "rgba(246, 136, 98, 0.26)", "accent-tint": "#f6ded7", "on-accent": "#ffffff",
      "hover-wash": "rgba(6, 6, 6, 0.08)", "code-wash": "rgba(6, 6, 6, 0.05)",
      "code-block": "#f3f3f3", "code-block-banner": "#f3f3f3", inset: "#ffffff",
      "hover-plate": "#f4f4f4", chip: "#f9f9f9", "table-head": "#f4f4f4", card: "#ffffff",
      sidebar: "#fafafa", bubble: "#f4f2f3", ink: "#161616", "ink-2": "#70696b",
      "ink-3": "#91888b", "ink-4": "#b2acae", shimmer: "#161616", "inverse-ink": "#ffffff",
      "inverse-fill": "#161616", "inline-code-fg": "#161616", link: "#184f95",
      "link-underline": "rgba(24, 79, 149, 0.6)", "ui-link": "#bf6446",
      "ui-link-hover": "#a35035", "logo-ink": "#161616",
      scrollbar: "rgba(213, 213, 213, 0.9)", "scrollbar-hover": "rgba(138, 138, 138, 0.8)",
      "shadow-lv2": SHADOW_LIGHT,
    },
    dark: {
      canvas: "#191919", "surface-1": "#212121", "surface-2": "#282828", "surface-3": "#323232",
      overlay: "#282828", "border-1": "rgba(255, 255, 255, 0.09)",
      "border-2": "rgba(255, 255, 255, 0.18)", "border-3": "rgba(255, 255, 255, 0.30)",
      divider: "rgba(255, 255, 255, 0.06)", accent: "#d97757", "accent-hover": "#eb9170",
      "accent-active": "rgba(217, 119, 87, 0.30)", "accent-tint": "#48261b", "on-accent": "#fbfbfb",
      "hover-wash": "rgba(255, 255, 255, 0.08)", "code-wash": "rgba(255, 255, 255, 0.05)",
      "code-block": "#212121", "code-block-banner": "#282828", inset: "#141414",
      "hover-plate": "#323232", chip: "#212121", "table-head": "#282828", card: "#232323",
      sidebar: "#1f1f1f", bubble: "rgba(255, 255, 255, 0.06)", ink: "#fdfdfd",
      "ink-2": "#beb6b8", "ink-3": "#9c9395", "ink-4": "#776f71", shimmer: "#fdfdfd",
      "inverse-ink": "#171717", "inverse-fill": "#fdfdfd", "inline-code-fg": "#fdfdfd",
      link: "#8ab4f8", "link-underline": "rgba(138, 180, 248, 0.6)", "ui-link": "#eaa088",
      "ui-link-hover": "#ffbea6", "logo-ink": "#fdfdfd",
      scrollbar: "rgba(62, 62, 62, 0.9)", "scrollbar-hover": "rgba(113, 113, 113, 0.9)",
      "shadow-lv2": SHADOW_DARK,
    },
  },
  deepseek: {
    light: {
      canvas: "#fbfcff", "surface-1": "#fbfcff", "surface-2": "#fbfcff", "surface-3": "#fcfdff",
      overlay: "#ffffff", "border-1": "#e5e6e9", "border-2": "#dbdcde", "border-3": "#cccdcf",
      divider: "rgba(19, 20, 22, 0.05)", accent: "#4d6bfe", "accent-hover": "#3d56e9",
      "accent-active": "rgba(95, 124, 255, 0.26)", "accent-tint": "#dce4f7", "on-accent": "#fbfcff",
      "hover-wash": "rgba(4, 4, 6, 0.08)", "code-wash": "rgba(4, 4, 6, 0.05)",
      "code-block": "#eff0f3", "code-block-banner": "#eff0f3", inset: "#feffff",
      "hover-plate": "#f0f1f4", chip: "#f5f6f9", "table-head": "#f0f1f4", card: "#fbfcff",
      sidebar: "#f7f9ff", bubble: "#ecf0ff", ink: "#131416", "ink-2": "#646871",
      "ink-3": "#848892", "ink-4": "#a7abb3", shimmer: "#131416", "inverse-ink": "#feffff",
      "inverse-fill": "#131416", "inline-code-fg": "#0f1115", link: "#3b56d9",
      "link-underline": "rgba(59, 86, 217, 0.6)", "ui-link": "#3e57e0",
      "ui-link-hover": "#2e41c0", "logo-ink": "#4d6bfe",
      scrollbar: "rgba(209, 210, 213, 0.9)", "scrollbar-hover": "rgba(134, 135, 138, 0.8)",
      "shadow-lv2": SHADOW_LIGHT,
    },
    dark: {
      canvas: "#13161d", "surface-1": "#1b1e26", "surface-2": "#22252d", "surface-3": "#2b2f37",
      overlay: "#22252d", "border-1": "#23262e", "border-2": "#2c3038", "border-3": "#3a3d46",
      divider: "rgba(251, 255, 255, 0.06)", accent: "#4d6bfe", "accent-hover": "#6a84ff",
      "accent-active": "rgba(77, 107, 254, 0.30)", "accent-tint": "#252f4c", "on-accent": "#f2f7ff",
      "hover-wash": "rgba(251, 255, 255, 0.08)", "code-wash": "rgba(251, 255, 255, 0.05)",
      "code-block": "#1b1e26", "code-block-banner": "#22252d", inset: "#0e1117",
      "hover-plate": "#2b2f37", chip: "#13161d", "table-head": "#22252d", card: "#1d2028",
      sidebar: "#13161d", bubble: "#262b36", ink: "#f4f9ff", "ink-2": "#acb5c0",
      "ink-3": "#88929f", "ink-4": "#656e79", shimmer: "#f4f9ff", "inverse-ink": "#11141a",
      "inverse-fill": "#f4f9ff", "inline-code-fg": "#eef1f8", link: "#8fa4ff",
      "link-underline": "rgba(143, 164, 255, 0.6)", "ui-link": "#7594fd",
      "ui-link-hover": "#91b1ff", "logo-ink": "#4d6bfe",
      scrollbar: "rgba(55, 59, 64, 0.9)", "scrollbar-hover": "rgba(105, 109, 115, 0.9)",
      "shadow-lv2": SHADOW_DARK,
    },
  },
};

export const CARD_KEYS = Object.keys(SEEDS);

/** @type {Record<string, {label: string, accent: string, tones: Record<'light'|'dark', Record<string,string>>}>} */
export const CARDS = Object.fromEntries(
  CARD_KEYS.map((key) => {
    const seed = SEEDS[key];
    const exact = EXACT[key] || { light: {}, dark: {} };
    return [
      key,
      {
        label: seed.label,
        accent: seed.accent,
        tones: {
          light: { ...deriveTones(seed, "light"), ...exact.light },
          dark: { ...deriveTones(seed, "dark"), ...exact.dark },
        },
      },
    ];
  })
);

export function tones(card, scheme) {
  const entry = CARDS[card] ?? CARDS.claude;
  return entry.tones[scheme === "dark" ? "dark" : "light"];
}

/** Literal inks that must not follow the brand accent (status, focus, meter). */
export const LITERAL = {
  "status-unread": "#2a78d6",
  "status-awaiting": "#fab219",
  "status-running": "#898781",
  "field-ring": "#2a78d6",
  "focus-ring-light": "rgba(20, 20, 19, 0.45)",
  "focus-ring-dark": "rgba(250, 249, 245, 0.60)",
  "meter-peak-light": "#a4621d",
  "meter-peak-dark": "#e2a45f",
  "meter-valley-light": "#3d7550",
  "meter-valley-dark": "#8cbf96",
};

/** Contrast-context inks for the context breakdown categories (D104). */
export const CONTEXT = {
  system: { light: "#b67800", dark: "#da950b" },
  tools: { light: "#df5200", dark: "#ff7333" },
  messages: { light: "#3783f0", dark: "#64a5ff" },
  assistant: { light: "#8a6ee2", dark: "#a88eff" },
  "tool-call": { light: "#c04f8e", dark: "#e07ab0" },
  "tool-result": { light: "#2695ac", dark: "#4db4cc" },
  attachment: { light: "#009e7d", dark: "#2bbe9b" },
  fixed: { light: "#8f8f8f", dark: "#8a8a8a" },
};

/** Motion durations (ms) from upstream's motion table, kept as CSS strings. */
export const DURATION = {
  instant: "80ms",
  feedback: "120ms",
  reveal: "120ms",
  enter: "320ms",
  surface: "150ms",
  exit: "120ms",
  hintExit: "50ms",
  hintDelay: "80ms",
  slide: "240ms",
  fade: "300ms",
  bounce: "350ms",
};

/** Radius ladder: 4 / 8 / 16, a 12px popover card with 6px rows, pills for CTAs. */
export const RADII = {
  xs: "4px",
  sm: "6px",
  md: "8px",
  card: "12px",
  lg: "16px",
  pill: "999px",
};
