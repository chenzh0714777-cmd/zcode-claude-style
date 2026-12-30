/**
 * Builds the payload and pushes it into the ZCode renderer.
 *
 * The payload carries every card × scheme stylesheet, the face block, the
 * motion/serif sheets and the mascot frames, so the settings page can switch
 * anything at runtime without another injection.
 */

import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { buildCss, buildFontFaceCss, buildPanelCss, serifCss, motionCss } from "../theme/css.mjs";
import { CARDS } from "../theme/palette.mjs";
import { homeCss, caretCss, revealCss, markdownPaletteCss, chromeExtraCss } from "../theme/extra.mjs";
import { CRAB_SHEETS, WHALE_GIRL_SHEETS, CRAB_FRAME_MS, WHALE_GIRL_FRAME_MS } from "../theme/mascot-sheets.mjs";
import { HOME_BOOKS } from "../theme/books.mjs";
import { buildHomeStats } from "./home-stats.mjs";
import {
  listTargets,
  resolvePort,
  pickRendererTargets,
  evaluateInTarget,
  probeInTarget,
  CdpConnection,
} from "./cdp.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
export const ROOT = path.resolve(here, "..", "..");

const MASCOT_STATES = [
  "idle",
  "thinking",
  "typing",
  "conducting",
  "notification",
  "error",
  "happy",
  "sleeping",
];

const PREFIX = "zds";

async function targetsFor(config) {
  const port = await resolvePort(config.port);
  if (port === null) {
    throw new Error(
      `连不上 CDP（试过 ${[config.port, 9222, 9229].join(" / ")}）—— ZCode 需要以 --remote-debugging-port 启动`
    );
  }
  return pickRendererTargets(await listTargets(port));
}

function packageVersion() {
  try {
    const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, "package.json"), "utf8"));
    return pkg.version || "0.1.0";
  } catch {
    return "0.1.0";
  }
}

function dataUri(file, mime) {
  return `data:${mime};base64,${fs.readFileSync(file).toString("base64")}`;
}

function asset(rel) {
  return path.join(ROOT, "assets", rel);
}

function readFonts() {
  const out = {};
  const sans = asset("fonts/InterVariable.woff2");
  const serif = asset("fonts/NotoSerifVariable.woff2");
  const mono = asset("fonts/JetBrainsMonoVariable.woff2");
  if (fs.existsSync(sans)) out.sans = dataUri(sans, "font/woff2");
  if (fs.existsSync(serif)) out.serif = dataUri(serif, "font/woff2");
  if (fs.existsSync(mono)) out.mono = dataUri(mono, "font/woff2");
  return out;
}

function readMascot() {
  const out = {};
  for (const state of [...MASCOT_STATES, "react-left", "react-right", "react-double", "react-drag"]) {
    const file = asset(`mascot/${state}.gif`);
    if (fs.existsSync(file)) out[state] = dataUri(file, "image/gif");
  }
  return out;
}

function readCrabSources() {
  const out = {};
  for (const key of Object.keys(CRAB_SHEETS)) {
    const body = asset(`mascot/crab/${key}.png`);
    const ink = asset(`mascot/crab/${key}-ink.png`);
    if (fs.existsSync(body)) {
      out[key] = { body: dataUri(body, "image/png") };
      if (fs.existsSync(ink)) out[key].ink = dataUri(ink, "image/png");
    }
  }
  return out;
}

function readWgSources() {
  const out = {};
  for (const key of Object.keys(WHALE_GIRL_SHEETS)) {
    const body = asset(`mascot/whalegirl/${key}.png`);
    if (fs.existsSync(body)) out[key] = { body: dataUri(body, "image/png") };
  }
  return out;
}

/** Every card × scheme stylesheet, no faces (those ride separately). */
export function buildStylesheets() {
  const css = {};
  for (const card of Object.keys(CARDS)) {
    css[card] = {
      light: buildCss({ card, scheme: "light", useFonts: true }),
      dark: buildCss({ card, scheme: "dark", useFonts: true }),
    };
  }
  return css;
}

/**
 * When this process assembled its build. Fixed per process so the resident host
 * and the CLI can agree on which one carries the newer skin (timestamp guard).
 */
const BUILD_AT = Date.now();

export function buildAt() {
  return BUILD_AT;
}

export function buildPayload(config = {}) {
  const fonts = config.fonts === false ? null : readFonts();
  return {
    version: 1,
    runtimeId: runtimeId(),
    builtAt: BUILD_AT,
    styleId: styleId(),
    css: buildStylesheets(),
    panelCss: buildPanelCss(),
    serifCss: serifCss(),
    motionCss: motionCss(),
    build: packageVersion(),
    swatches: Object.fromEntries(
      Object.entries(CARDS).map(([key, card]) => [
        key,
        {
          canvas: card.tones.light.canvas,
          sidebar: card.tones.light.sidebar,
          accent: card.accent,
          ink: card.tones.light.ink,
        },
      ])
    ),
    cardList: Object.entries(CARDS).map(([key, card]) => ({
      key,
      label: card.label,
      accent: card.accent,
    })),
    accent: Object.fromEntries(Object.entries(CARDS).map(([key, card]) => [key, card.accent])),
    fonts: buildFontFaceCss(fonts || undefined),
    mascot: readMascot(),
    books: HOME_BOOKS.map((b) => ({ zh: b.zh, tokens: b.tokens })),
    homeCss: homeCss(),
    caretCss: caretCss(),
    revealCss: revealCss(),
    markdownCss: markdownPaletteCss(),
    markSvg: (() => {
      const f = asset("claude-mark-clay.svg");
      return fs.existsSync(f) ? dataUri(f, "image/svg+xml") : "";
    })(),
    homeStats: buildHomeStats(),
    crabSheets: CRAB_SHEETS,
    wgSheets: WHALE_GIRL_SHEETS,
    crabFrameMs: CRAB_FRAME_MS,
    wgFrameMs: WHALE_GIRL_FRAME_MS,
    crabSources: readCrabSources(),
    wgSources: readWgSources(),
    chromeCss: chromeExtraCss(),
    brandArt: (() => {
      const read = (name) => {
        const f = asset(name);
        return fs.existsSync(f) ? dataUri(f, "image/svg+xml") : "";
      };
      return {
        claude: { mark: read("claude-mark.svg"), word: read("claude-word.svg") },
        deepseek: { mark: read("deepseek-mark.svg"), word: read("deepseek-word.svg") },
      };
    })(),
    defaults: {
      brand: config.brand || "claude",
      paletteColors: config.paletteColors || "brand",
      skinPalette: config.skinPalette !== false,
      mascot: config.mascot !== false,
      mascotId: config.mascotId || "brand",
      mascotScope: config.mascotScope || "all",
      homeLayout: config.homeLayout || "studio",
      homeRipple: config.homeRipple === true,
      homeSessionScope: config.homeSessionScope || "all",
      typeface: config.typeface || "claude",
      fonts: config.fonts !== false,
      serif: config.serif !== false,
      motion: config.motion !== false,
      motionFull: config.motionFull === true,
      mascotBubble: config.mascotBubble !== false,
      caretMotion: config.caretMotion || "typing",
      chatReveal: config.chatReveal !== false,
      username: config.username || "",
      markdownPalette: config.markdownPalette === true,
      tokenUnit: config.tokenUnit || "compact",
      interfaceFontSize: Number(config.interfaceFontSize) || 100,
      composerScope: config.composerScope || "all",
      composerBottomGap: config.composerBottomGap || "theme",
      sidebarLayout: config.sidebarLayout || "relaxed",
      sidebarBrand: config.sidebarBrand !== false,
      brandInk: config.brandInk || "original",
      turnNav: config.turnNav !== false,
      turnNavPosition: config.turnNavPosition || "left-top",
      ongoingIndicator: config.ongoingIndicator || "breathe",
      ongoingIndicatorSide: config.ongoingIndicatorSide || "left",
    },
    resetState: config.resetState === true,
  };
}

let cachedRuntime = null;

export function runtimeSource() {
  if (cachedRuntime === null) {
    const parts = ["sprites.js", "caret.js", "reveal.js", "ripple.js", "turn-nav.js", "brand-chrome.js", "home.js", "settings-page.js", "client.js"].map((f) =>
      fs.readFileSync(path.join(here, "..", "runtime", f), "utf8")
    );
    cachedRuntime = "(() => {\n\"use strict\";\n" + parts.join("\n\n") + "\n})();";
  }
  return cachedRuntime;
}

let cachedRuntimeId = null;

export function runtimeId() {
  if (cachedRuntimeId === null) {
    cachedRuntimeId = crypto.createHash("sha1").update(runtimeSource()).digest("hex").slice(0, 12);
  }
  return cachedRuntimeId;
}

let cachedStyleId = null;

/** Fingerprint of everything that ends up in a style element. */
export function styleId() {
  if (cachedStyleId === null) {
    const parts = [
      JSON.stringify(buildStylesheets()),
      buildPanelCss(),
      homeCss(),
      caretCss(),
      revealCss(),
      motionCss(),
      serifCss(),
    ];
    cachedStyleId = crypto.createHash("sha1").update(parts.join("\u0000")).digest("hex").slice(0, 12);
  }
  return cachedStyleId;
}

export function buildInjectionSource(config = {}) {
  const payload = buildPayload(config);
  return "/* zcode-claude-style */\nwindow.__ZDS_PAYLOAD__ = " + JSON.stringify(payload) + ";\n" + runtimeSource();
}

export async function applyToRunning(config) {
  const targets = await targetsFor(config);
  if (targets.length === 0) throw new Error("在调试端口上没找到 ZCode 的聊天渲染进程");
  const source = buildInjectionSource(config);
  let applied = 0;
  const errors = [];
  for (const target of targets) {
    try {
      await evaluateInTarget(target, source);
      applied += 1;
    } catch (err) {
      errors.push(`${target.title || target.id}: ${err.message}`);
    }
  }
  return { applied, total: targets.length, errors, bytes: source.length };
}

const RESET_SOURCE = `(() => {
  if (window.__zds && window.__zds.reset) { window.__zds.reset(); return "reset"; }
  for (const id of ["zds-theme","zds-fonts","zds-serif","zds-motion","zds-mascot","zds-page-host"]) {
    document.getElementById(id)?.remove();
  }
  document.querySelector("[data-zds-nav]")?.remove();
  const root = document.documentElement;
  root.removeAttribute("data-zds-skin");
  root.removeAttribute("data-zds-fonts");
  root.removeAttribute("data-zds-style-id");
  root.removeAttribute("data-zds-style-at");
  try { localStorage.removeItem("zds:state"); localStorage.removeItem("zds:payload"); } catch {}
  return "reset";
})()`;

const STATUS_SOURCE = `(() => {
  const style = document.getElementById("zds-theme");
  const root = document.documentElement;
  const scheme = root.classList.contains("dark") || root.classList.contains("theme-zai-dark") ? "dark" : "light";
  return JSON.stringify({
    skin: root.getAttribute("data-zds-skin") || null,
    scheme,
    stylesheetBytes: style ? style.textContent.length : 0,
    styleId: root.getAttribute("data-zds-style-id") || null,
    styleAt: Number(root.getAttribute("data-zds-style-at")) || 0,
    serif: Boolean(document.getElementById("zds-serif")),
    motion: Boolean(document.getElementById("zds-motion")),
    mascot: document.getElementById("zds-mascot")?.dataset.state || null,
    navRow: Boolean(document.querySelector("[data-zds-nav]")),
    page: Boolean(document.getElementById("zds-page-host")),
    state: (() => { try { return JSON.parse(localStorage.getItem("zds:state") || "null"); } catch { return null; } })(),
  });
})()`;

export async function resetRunning(config) {
  const targets = await targetsFor(config);
  for (const target of targets) {
    await evaluateInTarget(target, RESET_SOURCE);
  }
  return targets.length;
}

export async function readStatus(config) {
  const targets = await targetsFor(config);
  if (targets.length === 0) return null;
  const raw = await probeInTarget(targets[0], STATUS_SOURCE);
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

/** Screenshots the live window over CDP. */
export async function captureScreenshot(config, outFile) {
  const targets = await targetsFor(config);
  if (targets.length === 0) throw new Error("没有可截图的 ZCode 窗口");
  const conn = await CdpConnection.connect(targets[0].webSocketDebuggerUrl);
  try {
    await conn.send("Page.enable");
    const { data } = await conn.send("Page.captureScreenshot", {
      format: "png",
      captureBeyondViewport: false,
    });
    const buffer = Buffer.from(data, "base64");
    fs.mkdirSync(path.dirname(path.resolve(outFile)), { recursive: true });
    fs.writeFileSync(path.resolve(outFile), buffer);
    return { bytes: buffer.length, file: path.resolve(outFile), title: targets[0].title };
  } finally {
    conn.close();
  }
}
