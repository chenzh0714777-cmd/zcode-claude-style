/**
 * zcode-claude-style · main renderer runtime (wrapped inside one IIFE by inject.mjs).
 * Assembles: brand + colour cards (paletteColors follow-brand or pinned), fonts /
 * role typeface stacks, multi-character mascot (crab / Deepy / whalegirl, brand
 * follow + mascotScope), caret motion, new-text fade, home layouts + glyph
 * ripple field, turn navigation rail, sidebar brand lockup and settings page.
 * Exposes window.__zds for in-place updates.
 */

const PREFIX = "zds";
const STATE_KEY = "zds:state";
const PAYLOAD_KEY = "zds:payload";
const MASCOT_STATES = ["idle", "thinking", "typing", "conducting", "notification", "error", "happy", "sleeping"];
const MASCOT_CHOICE = ["brand", "crab", "deepy", "whalegirl"];

// ------------------------------------------------------ font role presets

const FONT_ROLE_OPTIONS = {
  prose: [
    { label: "Noto Serif", css: '"ZDS Serif", "Noto Serif SC", "Source Han Serif SC", "Songti SC", serif' },
    { label: "Inter", css: '"ZDS Sans", ui-sans-serif, system-ui, -apple-system, "Microsoft YaHei UI", sans-serif' },
  ],
  ui: [
    { label: "Inter", css: '"ZDS Sans", ui-sans-serif, system-ui, -apple-system, "Microsoft YaHei UI", sans-serif' },
    { label: "System UI", css: 'ui-sans-serif, system-ui, -apple-system, "Segoe UI", "Microsoft YaHei UI", "PingFang SC", sans-serif' },
  ],
  code: [
    { label: "JetBrains Mono", css: '"ZDS Mono", ui-monospace, SFMono-Regular, Menlo, monospace' },
    { label: "Consolas", css: 'Consolas, "SF Mono", "Courier New", monospace' },
  ],
};

// ---------------------------------------------------------------- payload

let payload = window.__ZDS_PAYLOAD__ || null;
if (!payload) {
  try {
    const raw = localStorage.getItem(PAYLOAD_KEY);
    if (raw) payload = JSON.parse(raw);
  } catch {}
}
if (!payload || !payload.css) return;

const prior = window.__zds;
const runtimeId = payload.runtimeId || null;
if (prior) {
  if (runtimeId && prior.runtimeId === runtimeId) {
    prior.update(payload);
    return;
  }
  try {
    prior.teardown?.();
  } catch {}
}

function persistPayload() {
  try {
    localStorage.setItem(PAYLOAD_KEY, JSON.stringify(payload));
  } catch {
    try {
      const light = { ...payload, mascot: {}, crabSources: {}, wgSources: {}, homeStats: null, fonts: "" };
      localStorage.setItem(PAYLOAD_KEY, JSON.stringify(light));
    } catch {}
  }
}

// ------------------------------------------------------------------ state

const CARD_KEYS = Object.keys(payload.css || {});

function loadState() {
  const d = payload.defaults || {};
  let saved = {};
  if (!payload.resetState) {
    try {
      saved = JSON.parse(localStorage.getItem(STATE_KEY) || "{}");
    } catch {}
  }
  const typeface = ["claude", "system", "host"].includes(saved.typeface) ? saved.typeface : (d.typeface || "claude");
  const brand = saved.brand === "deepseek" || saved.brand === "claude" ? saved.brand : (d.brand || "claude");
  // Preserve a previously pinned colour card when upgrading state schema.
  const savedPc = saved.paletteColors !== undefined
    ? saved.paletteColors
    : (saved.card && saved.card !== (brand === "deepseek" ? "deepseek" : "claude") ? saved.card : (d.paletteColors || "brand"));
  const paletteColors = savedPc === "brand" || CARD_KEYS.includes(savedPc) ? savedPc : "brand";

  const fr = saved.fontRoles && typeof saved.fontRoles === "object" ? saved.fontRoles : {};
  const cleanFr = {
    prose: fr.prose === 1 ? 1 : 0,
    ui: fr.ui === 1 ? 1 : 0,
    code: fr.code === 1 ? 1 : 0,
  };

  const savedName = typeof saved.username === "string" ? saved.username : (d.username || "");
  return {
    brand,
    paletteColors,
    skinPalette: typeof saved.skinPalette === "boolean" ? saved.skinPalette : d.skinPalette !== false,
    brandInk: ["original", "accent", "text"].includes(saved.brandInk) ? saved.brandInk : (d.brandInk || "original"),
    sidebarBrand: typeof saved.sidebarBrand === "boolean" ? saved.sidebarBrand : d.sidebarBrand !== false,
    mascot: typeof saved.mascot === "boolean" ? saved.mascot : d.mascot !== false,
    mascotId: MASCOT_CHOICE.includes(saved.mascotId) ? saved.mascotId : (d.mascotId || "brand"),
    mascotScope: saved.mascotScope === "home" || saved.mascotScope === "all" ? saved.mascotScope : (d.mascotScope || "all"),
    typeface,
    fontRoles: cleanFr,
    serif: typeof saved.serif === "boolean" ? saved.serif : typeface === "claude",
    fonts: d.fonts !== false,
    motion: typeof saved.motion === "boolean" ? saved.motion : d.motion !== false,
    motionFull: typeof saved.motionFull === "boolean" ? saved.motionFull : d.motionFull === true,
    mascotBubble: typeof saved.mascotBubble === "boolean" ? saved.mascotBubble : d.mascotBubble !== false,
    caretMotion: saved.caretMotion === "off" || saved.caretMotion === "typing" ? saved.caretMotion : (d.caretMotion || "typing"),
    chatReveal: typeof saved.chatReveal === "boolean" ? saved.chatReveal : d.chatReveal !== false,
    homeLayout: ["off", "classic", "studio"].includes(saved.homeLayout) ? saved.homeLayout : (d.homeLayout || "studio"),
    homeRipple: typeof saved.homeRipple === "boolean" ? saved.homeRipple : d.homeRipple === true,
    homeSessionScope: saved.homeSessionScope === "workspace" || saved.homeSessionScope === "all" ? saved.homeSessionScope : (d.homeSessionScope || "all"),
    username: savedName.trim().slice(0, 24),
    markdownPalette: typeof saved.markdownPalette === "boolean" ? saved.markdownPalette : d.markdownPalette === true,
    tokenUnit: saved.tokenUnit === "exact" || saved.tokenUnit === "compact" ? saved.tokenUnit : (d.tokenUnit || "compact"),
    interfaceFontSize: Number.isFinite(Number(saved.interfaceFontSize)) ? Math.max(85, Math.min(120, Number(saved.interfaceFontSize))) : (d.interfaceFontSize || 100),
    composerScope: ["off", "hero", "conversation", "all"].includes(saved.composerScope) ? saved.composerScope : (d.composerScope || "all"),
    composerBottomGap: ["compact", "theme", "roomy"].includes(saved.composerBottomGap) ? saved.composerBottomGap : (d.composerBottomGap || "theme"),
    sidebarLayout: saved.sidebarLayout === "compact" || saved.sidebarLayout === "relaxed" ? saved.sidebarLayout : (d.sidebarLayout || "relaxed"),
    turnNav: typeof saved.turnNav === "boolean" ? saved.turnNav : d.turnNav !== false,
    turnNavPosition: ["left-top", "left-center", "right-center"].includes(saved.turnNavPosition) ? saved.turnNavPosition : (d.turnNavPosition || "left-top"),
    ongoingIndicator: ["breathe", "ring", "shimmer"].includes(saved.ongoingIndicator) ? saved.ongoingIndicator : (d.ongoingIndicator || "breathe"),
    ongoingIndicatorSide: saved.ongoingIndicatorSide === "right" || saved.ongoingIndicatorSide === "left" ? saved.ongoingIndicatorSide : (d.ongoingIndicatorSide || "left"),
    answerAnchor: Boolean(saved.answerAnchor),
    card: "claude", // derived; kept in sync by syncCard()
  };
}

function effectiveCard() {
  if (state.paletteColors && state.paletteColors !== "brand" && CARD_KEYS.includes(state.paletteColors)) return state.paletteColors;
  return state.brand === "deepseek" ? "deepseek" : "claude";
}

function syncCard() {
  state.card = effectiveCard();
}

function saveState() {
  try {
    localStorage.setItem(STATE_KEY, JSON.stringify(state));
  } catch {}
}

const root0 = document.documentElement;
const origUiFontSize = root0.style.getPropertyValue("--ui-font-size") || "14px";
const state = loadState();
syncCard();

// ---------------------------------------------------------- font helpers

function fontRoleInfo() {
  const idx = state.fontRoles || { prose: 0, ui: 0, code: 0 };
  const isClaude = (state.typeface || "claude") === "claude";
  const prose = FONT_ROLE_OPTIONS.prose[idx.prose ? 1 : 0];
  const ui = FONT_ROLE_OPTIONS.ui[idx.ui ? 1 : 0];
  const code = FONT_ROLE_OPTIONS.code[idx.code ? 1 : 0];
  return {
    prose: {
      label: isClaude || idx.prose ? (idx.prose ? "Inter" : "Noto Serif") : (state.typeface === "host" ? "默认字体" : "System UI"),
      css: isClaude || idx.prose ? prose.css : ui.css,
    },
    ui: {
      label: isClaude || idx.ui ? ui.label : (state.typeface === "host" ? "默认字体" : ui.label),
      css: ui.css,
    },
    code: { label: code.label, css: code.css },
  };
}

function rolesCss() {
  const idx = state.fontRoles || { prose: 0, ui: 0, code: 0 };
  const info = fontRoleInfo();
  const lines = [];
  const isClaude = (state.typeface || "claude") === "claude";
  if (isClaude || idx.prose) lines.push(`--zds-font-prose: ${info.prose.css} !important;`);
  if (isClaude || idx.ui) lines.push(`--font-sans: ${info.ui.css} !important;`);
  if (isClaude || idx.code) lines.push(`--font-mono: ${info.code.css} !important;`);
  let css = `html { ${lines.join("\n  ")} }`;
  if (idx.prose) css += `\nhtml .prose { font-family: ${info.prose.css} !important; }\nhtml .prose :is(pre, code, kbd) { font-family: var(--font-mono) !important; }`;
  return css;
}

function cycleFontRole(role) {
  if (!FONT_ROLE_OPTIONS[role]) return;
  const next = state.fontRoles && state.fontRoles[role] ? 0 : 1;
  state.fontRoles = { ...(state.fontRoles || {}), [role]: next };
  saveState();
  applyAll();
}

// ------------------------------------------------------------------ styles

function ensureStyle(id) {
  let el = document.getElementById(id);
  if (!el) {
    el = document.createElement("style");
    el.id = id;
    (document.head || document.documentElement).appendChild(el);
  }
  return el;
}

function currentScheme() {
  const cl = document.documentElement.classList;
  return cl.contains("dark") || cl.contains("theme-zai-dark") ? "dark" : "light";
}

function mountOrClear(id, css) {
  const el = ensureStyle(id);
  const text = css || "";
  if (el.textContent !== text) el.textContent = text;
}

function applyTheme() {
  syncCard();
  const card = payload.css[state.card] || payload.css.claude;
  const fullCss = card[currentScheme()] || card.light;
  if (state.skinPalette !== false) {
    mountOrClear(`${PREFIX}-theme`, fullCss);
  } else {
    // Palette host mode: yield colour tokens to the host, keep our private UI vars.
    const priv = fullCss.split("\n").filter((line) => line.includes("--zds-") || line.includes("color-scheme")).map((l) => l.trim()).join("\n  ");
    mountOrClear(`${PREFIX}-theme`, `html {\n  ${priv}\n}`);
  }
  mountOrClear(`${PREFIX}-fonts`, payload.fonts || "");
  mountOrClear(`${PREFIX}-serif`, state.typeface === "claude" && state.serif !== false ? payload.serifCss || "" : "");
  mountOrClear(`${PREFIX}-motion`, state.motion ? payload.motionCss || "" : "");
  mountOrClear(`${PREFIX}-caret`, payload.caretCss || "");
  mountOrClear(`${PREFIX}-reveal-css`, payload.revealCss || "");
  mountOrClear(`${PREFIX}-markdown`, state.skinPalette !== false && state.markdownPalette ? payload.markdownCss || "" : "");
  mountOrClear(`${PREFIX}-roles`, rolesCss());
  mountOrClear(`${PREFIX}-chrome-css`, payload.chromeCss || "");

  const root = document.documentElement;
  root.setAttribute("data-zds-skin", state.card);
  root.setAttribute("data-zds-brand", state.brand || "claude");
  root.setAttribute("data-zds-typeface", state.typeface || "claude");
  root.toggleAttribute("data-zds-motion-full", Boolean(state.motionFull));
  root.setAttribute("data-zds-composer-scope", state.composerScope || "all");
  root.setAttribute("data-zds-gap", state.composerBottomGap || "theme");
  root.setAttribute("data-zds-page-kind", document.querySelector('[data-session-id="draft"]') ? "draft" : "chat");
  root.setAttribute("data-zds-sidebar-layout", state.sidebarLayout || "relaxed");
  root.setAttribute("data-zds-ongoing", state.ongoingIndicator || "breathe");
  root.setAttribute("data-zds-ongoing-side", state.ongoingIndicatorSide || "left");
  root.dataset.zdsStyleId = payload.styleId || "";
  root.dataset.zdsStyleAt = String(payload.builtAt || 0);

  // Logo ink per brandInk (original / accent / text).
  const cs = getComputedStyle(root);
  const logoInk =
    state.brandInk === "accent"
      ? (cs.getPropertyValue("--zds-accent").trim() || "#d97757")
      : state.brandInk === "text"
        ? cs.getPropertyValue("--color-foreground").trim()
        : state.brand === "deepseek"
          ? "#4d6bfe"
          : cs.getPropertyValue("--color-foreground").trim();
  root.style.setProperty("--zds-logo-ink", logoInk);

  // Interface font size via ZCode's own --ui-font-size variable.
  const pct = Number(state.interfaceFontSize) || 100;
  root.style.setProperty("--ui-font-size", `${(14 * pct / 100).toFixed(2)}px`);

  mascot.refreshTintSoon();
  caret.setEnabled(state.caretMotion === "typing");
  reveal.setEnabled(state.chatReveal !== false && state.motion !== false);
  ripple.setEnabled(Boolean(state.homeRipple));
  brandChrome.setArtVars(payload);
  brandChrome.sync();
}

// ---------------------------------------------------------------- mascot

function resolveMascotId() {
  if (state.mascotId && state.mascotId !== "brand") return state.mascotId;
  return state.brand === "deepseek" ? "deepy" : "crab";
}

const mascot = (() => {
  const TICKLE_GAP_MS = 450;
  const TICKLE_CLICKS = 4;
  const LIFT_PX = 4;
  const HOVER_DELAY_MS = 250;

  const DEEPY_REACT = {
    "poke-left": "react-left",
    "poke-right": "react-right",
    tickle: "react-double",
    drag: "react-drag",
    waking: "waking",
  };

  let host = null;
  let visualWrap = null;
  let hit = null;
  let bubble = null;
  let bubbleSpans = [];
  let kindNow = null;
  let img = null;
  let canvas = null;
  let player = null;

  let frameState = "idle";
  let raf = 0;
  let finishedTimer = 0;
  let idleExtra = null;
  let extraUntil = 0;
  let nextExtraAt = Date.now() + 16000;

  // Press / reaction state (upstream mascot-player.ts).
  let reaction = null;
  let reactionTimer = 0;
  let clicks = [];
  let press = null;
  let hoverTimer = 0;

  function todayTokensLabel() {
    const days = (payload.homeStats && payload.homeStats.dayTokens) || {};
    const now = new Date();
    const key = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
    const v = days[key] || 0;
    if (v >= 1e6) return `${(Math.round(v / 1e4) / 100).toFixed(2).replace(/\.?0+$/, "")}M`;
    if (v >= 1e3) return `${(Math.round(v / 100) / 10).toFixed(1).replace(/\.0$/, "")}K`;
    return String(v);
  }

  const STATE_ZH = { idle: "空闲", thinking: "思考", typing: "干活中", conducting: "指挥中", notification: "等你", error: "出错", happy: "完成", sleeping: "睡着" };

  function ensureHost() {
    if (host) return;
    host = document.createElement("div");
    host.id = `${PREFIX}-mascot`;
    host.setAttribute("aria-hidden", "true");
    host.dataset.visible = "0";
    host.style.transform = "none";

    visualWrap = document.createElement("div");
    visualWrap.className = "zds-mascot-visual";
    host.appendChild(visualWrap);

    bubble = document.createElement("div");
    bubble.className = "zds-mascot-bubble";
    bubbleSpans = [0, 1, 2, 3].map(() => {
      const s = document.createElement("span");
      bubble.appendChild(s);
      return s;
    });
    bubbleSpans[0].className = "zds-b-label";
    bubbleSpans[1].className = "zds-b-fig";
    bubbleSpans[2].className = "zds-b-label zds-b-sub";
    bubbleSpans[3].className = "zds-b-fig zds-b-sub";
    host.appendChild(bubble);

    hit = document.createElement("div");
    hit.className = "zds-mascot-hit";
    host.appendChild(hit);
    bindPointer(hit);

    document.documentElement.appendChild(host);
  }

  function leaveBubble() {
    clearTimeout(hoverTimer);
    hoverTimer = 0;
    if (bubble) {
      bubble.dataset.open = "0";
      bubble.removeAttribute("data-open");
    }
  }

  function openBubble() {
    if (!bubble || state.mascotBubble === false) return;
    bubbleSpans[0].textContent = "今日 Token";
    bubbleSpans[1].textContent = todayTokensLabel();
    bubbleSpans[2].textContent = kindNow === "crab" ? "Clawd" : kindNow === "deepy" ? "Deepy" : "鲸娘";
    bubbleSpans[3].textContent = STATE_ZH[frameState] || "空闲";
    bubble.dataset.open = "1";
  }

  function bindPointer(el) {
    el.addEventListener("pointerenter", (ev) => {
      if (ev.pointerType === "touch" || state.mascotBubble === false) return;
      clearTimeout(hoverTimer);
      hoverTimer = setTimeout(() => { if (state.mascotBubble !== false) openBubble(); }, HOVER_DELAY_MS);
    });
    el.addEventListener("pointerleave", () => leaveBubble());
    el.addEventListener("pointerdown", (ev) => {
      if (ev.button !== 0) return;
      leaveBubble();
      ev.stopPropagation();
      press = { id: ev.pointerId, x: ev.clientX, y: ev.clientY, lifted: false };
      try {
        el.setPointerCapture(ev.pointerId);
      } catch {
        // Synthetic test events have no active pointer to capture.
      }
      // Sleeping mascot startles awake on first touch (upstream onActivity).
      if (frameState === "sleeping") {
        startReaction("waking", false);
      }
    });
    el.addEventListener("pointermove", (ev) => {
      if (!press || press.lifted || ev.pointerId !== press.id) return;
      if (Math.hypot(ev.clientX - press.x, ev.clientY - press.y) < LIFT_PX) return;
      press.lifted = true;
      clicks = [];
      startReaction("drag", true);
    });
    el.addEventListener("pointerup", (ev) => {
      const lifted = endPress(ev);
      if (lifted !== false) return;
      const now = Date.now();
      if (clicks.length > 0 && now - clicks[clicks.length - 1] > TICKLE_GAP_MS) clicks = [];
      clicks.push(now);
      if (clicks.length >= TICKLE_CLICKS) {
        clicks = [];
        startReaction("tickle", false);
        return;
      }
      const box = el.getBoundingClientRect();
      startReaction(ev.clientX - box.left < box.width / 2 ? "poke-left" : "poke-right", false);
    });
    el.addEventListener("pointercancel", (ev) => {
      endPress(ev);
    });
  }

  function endPress(ev) {
    if (!press || ev.pointerId !== press.id) return null;
    const lifted = press.lifted;
    press = null;
    if (lifted) {
      if (host) host.dataset.lifted = "0";
      endReaction();
    }
    return lifted;
  }

  function playMs(spec, frameMs) {
    if (!spec) return 800;
    if (Array.isArray(spec.durs)) return spec.durs.reduce((a, b) => a + b, 0);
    return (spec.frames || 8) * (frameMs || 80);
  }

  function reactionDuration(kind) {
    if (kindNow === "deepy") {
      return { "poke-left": 1050, "poke-right": 1050, tickle: 1300, waking: 1100, drag: 1000 }[kind] || 1000;
    }
    if (kindNow === "crab") return playMs((payload.crabSheets || {})[kind], payload.crabFrameMs || 80);
    return playMs((payload.wgSheets || {})[kind], payload.wgFrameMs || 100);
  }

  function startReaction(kind, loop) {
    clearTimeout(reactionTimer);
    reaction = { kind, loop: Boolean(loop), until: performance.now() + reactionDuration(kind) };
    if (host) {
      host.dataset.reaction = kind;
      host.dataset.lifted = loop ? "1" : "0";
    }
    render(frameState || "idle");
    place();
    if (!loop) {
      const dur = reactionDuration(kind);
      reactionTimer = setTimeout(() => {
        endReaction();
      }, dur + 40);
    }
  }

  function endReaction() {
    clearTimeout(reactionTimer);
    reaction = null;
    if (host) {
      host.removeAttribute("data-reaction");
      host.dataset.lifted = "0";
    }
    render(frameState || "idle");
    place();
  }

  function setKind(kind) {
    ensureHost();
    if (kindNow === kind) return;
    kindNow = kind;
    frameState = "";
    reaction = null;
    clearTimeout(reactionTimer);
    if (player) {
      player.stop();
      player = null;
    }
    visualWrap.innerHTML = "";
    if (kind === "deepy") {
      img = document.createElement("img");
      img.className = "deepy";
      img.alt = "";
      img.draggable = false;
      visualWrap.appendChild(img);
      canvas = null;
    } else {
      canvas = document.createElement("canvas");
      visualWrap.appendChild(canvas);
      img = null;
      player = zdsCreateSpritePlayer(canvas, {
        cellPx: kind === "crab" ? 2 : 1,
        frameMs: kind === "crab" ? payload.crabFrameMs || 80 : payload.wgFrameMs || 100,
        inkColor: () => (getComputedStyle(document.documentElement).getPropertyValue("--zds-ink-3") || "#91888a").trim(),
      });
    }
  }

  function findSurface() {
    const surfaces = document.querySelectorAll(".chat-composer-input-surface, .highspeed-composer-surface");
    for (const el of surfaces) {
      const r = el.getBoundingClientRect();
      if (r.width > 200 && r.height > 20 && (el.offsetParent !== null || getComputedStyle(el).position === "fixed")) return el;
    }
    const layout = document.querySelector("[data-composer-layout]");
    return layout && layout.getBoundingClientRect().width > 200 ? layout : null;
  }

  function desiredFrame() {
    if (kindNow === "crab" && frameState === "idle") {
      const now = Date.now();
      if (now < extraUntil && idleExtra) return idleExtra;
      if (now >= nextExtraAt) {
        idleExtra = Math.random() < 0.5 ? "idle-look" : "idle-laptop";
        extraUntil = now + 7000;
        nextExtraAt = now + 24000;
        return idleExtra;
      }
    }
    return frameState;
  }

  function render(name) {
    if (name !== undefined && frameState !== name) {
      frameState = name;
      if (name !== "idle") {
        idleExtra = null;
        extraUntil = 0;
        nextExtraAt = Date.now() + 16000 + Math.random() * 8000;
      }
    }
    const activeReaction = reaction && (reaction.loop || performance.now() < reaction.until) ? reaction : null;

    if (kindNow === "deepy") {
      const key = activeReaction ? (DEEPY_REACT[activeReaction.kind] || "idle") : desiredFrame();
      const gifKey = payload.mascot && payload.mascot[key] ? key : "idle";
      if (host) host.dataset.state = `deepy:${gifKey}`;
      if (img && payload.mascot && payload.mascot[gifKey] && img.dataset.frame !== gifKey) {
        // Reset src first so a once-GIF starts from frame 0 every time.
        img.src = "";
        img.src = payload.mascot[gifKey];
        img.dataset.frame = gifKey;
      }
      return;
    }

    const isCrab = kindNow === "crab";
    const sheets = isCrab ? payload.crabSheets : payload.wgSheets;
    const sources = isCrab ? payload.crabSources : payload.wgSources;
    const wantKey = activeReaction ? activeReaction.kind : desiredFrame();
    const spec = (sheets && sheets[wantKey]) || (sheets && sheets.idle);
    const srcs = (sources && sources[wantKey]) || (sources && sources.idle);
    if (host) host.dataset.state = `${kindNow}:${(sheets && sheets[wantKey]) ? wantKey : "idle"}`;
    if (player && spec && srcs) {
      const actualKey = (sheets && sheets[wantKey]) ? wantKey : "idle";
      if (player._zdsKey !== actualKey) {
        player._zdsKey = actualKey;
        const loop = activeReaction ? activeReaction.loop : true;
        player.playKey(actualKey, spec, srcs, loop);
      }
    }
  }

  function frame(name) {
    if (!name) return;
    render(name);
    place();
  }

  function setState(name) {
    if (!MASCOT_STATES.includes(name)) return;
    if (frameState !== name) {
      window.clearTimeout(finishedTimer);
      frame(name);
    } else if (name === "idle" && kindNow === "crab") {
      render(name);
    }
  }

  function celebrate() {
    window.clearTimeout(finishedTimer);
    render("happy");
    place();
    finishedTimer = window.setTimeout(() => {
      render(isRunning() ? "thinking" : "idle");
      place();
    }, 1600);
  }

  function place() {
    raf = 0;
    if (!host || !state.mascot) return;
    const onDraft = Boolean(document.querySelector('[data-session-id="draft"]'));
    const scopeOk = (state.mascotScope || "all") === "all" || onDraft;
    const pageOpen = Boolean(document.getElementById("zds-page-host"));
    const el = scopeOk ? findSurface() : null;
    const rect = el ? el.getBoundingClientRect() : null;
    const measurable = Boolean(rect && rect.width > 0 && rect.height > 0);
    const laidOut = measurable && (el.offsetParent !== null || getComputedStyle(el).position === "fixed");
    if (pageOpen || !laidOut) {
      host.dataset.visible = "0";
      return;
    }
    host.dataset.visible = "1";

    let w = 0, h = 0;
    if (kindNow === "deepy") {
      w = 74; h = 74;
    } else if (canvas) {
      w = parseFloat(canvas.style.width) || (canvas.width || 24) * 2;
      h = parseFloat(canvas.style.height) || (canvas.height || 16) * 2;
      if (kindNow === "whalegirl") {
        w = parseFloat(canvas.style.width) || (canvas.width || 69);
        h = parseFloat(canvas.style.height) || (canvas.height || 66);
      }
    }
    if (w <= 0 || h <= 0) return;
    host.style.width = `${w}px`;
    host.style.height = `${h}px`;

    let left;
    const bottomY = Math.round(rect.top) - 1;
    if (kindNow === "crab") {
      const activeKey = (reaction && (reaction.loop || performance.now() < reaction.until)) ? reaction.kind : desiredFrame();
      const spec = (payload.crabSheets && payload.crabSheets[activeKey]) || (payload.crabSheets && payload.crabSheets.idle);
      const box = (spec && spec.box) || [24, 20, 24, 16];
      const rightMargin = 8 + (48 - (box[0] + box[2])) * 2;
      left = rect.right - rightMargin - w;
    } else if (kindNow === "whalegirl") {
      left = rect.right - 18 - w;
    } else {
      left = rect.right - 14 - w;
    }
    host.style.left = `${Math.round(left)}px`;
    host.style.top = `${bottomY - h}px`;
  }

  function schedulePlace() {
    if (!raf) raf = requestAnimationFrame(place);
  }

  window.addEventListener("scroll", schedulePlace, { passive: true });
  window.addEventListener("resize", schedulePlace, { passive: true });

  return {
    setState,
    celebrate,
    sync() {
      if (state.mascotBubble === false) leaveBubble();
      if (!state.mascot) {
        if (host) host.dataset.visible = "0";
        return;
      }
      const kind = resolveMascotId();
      setKind(kind);
      render(frameState || "idle");
      schedulePlace();
    },
    tickFrame() {
      if (!state.mascot) return;
      if (reaction && !reaction.loop && performance.now() >= reaction.until) endReaction();
      render(frameState);
      place();
    },
    reanchor() {
      schedulePlace();
    },
    refreshTintSoon() {
      if (player) setTimeout(() => player.refresh(), 60);
    },
    /** Test / diagnostics helper: returns current reaction kind or null. */
    currentReaction() {
      return reaction ? reaction.kind : null;
    },
    stop() {
      window.clearTimeout(finishedTimer);
      clearTimeout(reactionTimer);
      clearTimeout(hoverTimer);
      if (player) player.stop();
      if (host) host.remove();
      host = null;
      img = null;
      canvas = null;
      player = null;
      kindNow = null;
      frameState = "idle";
      reaction = null;
      press = null;
    },
  };
})();

// -------------------------------------------------------------- engines

const caret = zdsCreateCaretEngine();
const reveal = zdsCreateRevealEngine();
const ripple = zdsCreateRippleEngine();
const turnNav = zdsCreateTurnNav(() => state);
const brandChrome = zdsCreateBrandChrome(() => state);
const home = zdsCreateHomePanel(() => state, () => payload);

// ---------------------------------------------------------------- probes

const STOP_TEXT = /^(stop|interrupt|停止|中断|终止)/i;
const APPROVE_TEXT = /(approve|allow|accept|确认|允许|同意|批准)/i;
const ERROR_TEXT = /(error|failed|failure|错误|失败|异常)/i;

function isVisible(el) {
  if (!el || !el.isConnected) return false;
  const r = el.getBoundingClientRect();
  if (r.width === 0 || r.height === 0) return false;
  const s = getComputedStyle(el);
  return s.visibility !== "hidden" && s.display !== "none" && s.opacity !== "0";
}

function isRunning() {
  if (document.querySelector('[data-testid="v4-running-subagent-stop"]')) return true;
  if (document.querySelector("[data-composer-thought-stop]")) return true;
  if (document.querySelector('[aria-busy="true"]')) return true;
  for (const b of document.querySelectorAll("button")) {
    const label = `${b.getAttribute("aria-label") || ""} ${b.textContent || ""}`.trim();
    if (STOP_TEXT.test(label) && isVisible(b)) return true;
  }
  return false;
}

function isConducting() {
  return Boolean(
    document.querySelector('[data-testid="v4-running-subagent-stop"]') ||
      document.querySelector('[data-testid="workflow-stream-chevrons"]')
  );
}

function needsAttention() {
  for (const d of document.querySelectorAll('[role="alertdialog"], [role="dialog"]')) {
    if (!isVisible(d)) continue;
    for (const b of d.querySelectorAll("button")) {
      if (APPROVE_TEXT.test(b.textContent || "")) return true;
    }
  }
  return false;
}

function hasError() {
  for (const n of document.querySelectorAll('[role="alert"], [data-sonner-toast], .toast')) {
    if (isVisible(n) && ERROR_TEXT.test(n.textContent || "")) return true;
  }
  return false;
}

let lastActivity = Date.now();
let wasRunning = false;
let errorUntil = 0;
let mutationTimer = 0;
let lastAnchoredTurn = "";

function maybeAnchorAnswer(running) {
  if (!state.answerAnchor || !running) return;
  const timeline = document.querySelector('[data-testid="v4-timeline"]');
  if (!timeline) return;
  const sections = timeline.querySelectorAll("section[data-turn-id]");
  const last = sections[sections.length - 1];
  if (!last) return;
  const id = last.getAttribute("data-turn-id") || "";
  if (!id || id === lastAnchoredTurn) return;
  lastAnchoredTurn = id;
  setTimeout(() => {
    if (!state.answerAnchor || !last.isConnected) return;
    const target = last.querySelector(".prose") || last;
    const tr = target.getBoundingClientRect();
    const sr = timeline.getBoundingClientRect();
    const delta = tr.top - sr.top - 16;
    if (delta > -40) {
      try {
        timeline.scrollTo({ top: timeline.scrollTop + delta, behavior: "smooth" });
      } catch {}
    }
  }, 180);
}

const runObserver = new MutationObserver(() => {
  const now = Date.now();
  if (now - mutationTimer < 400) return;
  mutationTimer = now;
  lastActivity = now;
  if (isRunning()) mascot.setState(isConducting() ? "conducting" : "typing");
});

function tick() {
  try {
    const running = isRunning();
    if (hasError()) errorUntil = Date.now() + 2600;
    if (Date.now() < errorUntil) mascot.setState("error");
    else if (needsAttention()) mascot.setState("notification");
    else if (running) {
      const quiet = Date.now() - lastActivity;
      if (isConducting()) mascot.setState("conducting");
      else mascot.setState(quiet > 1200 ? "thinking" : "typing");
    } else if (wasRunning) mascot.celebrate();
    else if (Date.now() - lastActivity > 120000) mascot.setState("sleeping");
    else mascot.setState("idle");

    if (running && !wasRunning) {
      lastActivity = Date.now();
      runObserver.observe(document.body, { subtree: true, childList: true, characterData: true });
    } else if (!running && wasRunning) {
      runObserver.disconnect();
      lastActivity = Date.now();
    }

    maybeAnchorAnswer(running);
    mascot.tickFrame();
    home.sync();
    settings.ensureRow();
    turnNav.sync();
    brandChrome.sync();
    document.documentElement.setAttribute("data-zds-page-kind", document.querySelector('[data-session-id="draft"]') ? "draft" : "chat");
    wasRunning = running;
  } catch (err) {
    window.__zdsLastError = String((err && err.stack) || err);
  }
}

// ---------------------------------------------------------------- start

function applyAll() {
  applyTheme();
  mascot.sync();
  home.sync();
  settings.start();
  settings.sync();
  turnNav.sync();
}

const settings = zdsCreateSettings({
  getState: () => state,
  getPayload: () => payload,
  resolveMascotId,
  effectiveCard,
  fontRoleInfo,
  cycleFontRole,
  setState(patch) {
    if (patch.paletteColors === "brand" || CARD_KEYS.includes(patch.paletteColors)) {
      // explicit palette choice
    } else if (patch.card && CARD_KEYS.includes(patch.card)) {
      patch.paletteColors = patch.card;
    }
    Object.assign(state, patch);
    if (patch.typeface === "claude") state.serif = true;
    else if (patch.typeface === "system" || patch.typeface === "host") state.serif = false;
    syncCard();
    saveState();
    applyAll();
    mascot.sync();
  },
  detachSkin() {
    window.__zds.reset();
  },
});

for (const id of ["zds-theme", "zds-fonts", "zds-serif", "zds-motion", "zds-mascot", "zds-page-host"]) {
  document.getElementById(id)?.remove();
}

applyAll();
persistPayload();
saveState();

const htmlObserver = new MutationObserver(() => {
  const scheme = currentScheme();
  if (htmlObserver._last !== scheme) {
    htmlObserver._last = scheme;
    applyTheme();
    settings.sync();
  }
});
htmlObserver._last = currentScheme();
htmlObserver.observe(document.documentElement, { attributes: true, attributeFilter: ["class", "data-theme"] });

window.__zdsLastError = "";
const tickTimer = window.setInterval(tick, 500);
tick();

window.__zds = {
  version: 5,
  runtimeId,
  state,
  update(next) {
    payload = next;
    if (next.resetState) Object.assign(state, loadState());
    saveState();
    settings.refresh();
    applyAll();
    persistPayload();
  },
  setHomeStats(data) {
    if (data && data.known) {
      payload = { ...payload, homeStats: data };
      home.setStats(data);
    }
  },
  teardown() {
    window.clearInterval(tickTimer);
    for (const id of ["zds-theme", "zds-fonts", "zds-serif", "zds-motion", "zds-caret", "zds-reveal-css", "zds-markdown", "zds-roles", "zds-chrome-css"]) {
      document.getElementById(id)?.remove();
    }
    runObserver.disconnect();
    htmlObserver.disconnect();
    mascot.stop();
    caret.stop();
    reveal.stop();
    ripple.stop();
    turnNav.teardown();
    brandChrome.teardown();
    home.teardown();
    settings.stop();
    const root = document.documentElement;
    root.removeAttribute("data-zds-skin");
    root.removeAttribute("data-zds-fonts");
    root.removeAttribute("data-zds-typeface");
    root.removeAttribute("data-zds-motion-full");
    root.removeAttribute("data-zds-composer-scope");
    root.removeAttribute("data-zds-gap");
    root.removeAttribute("data-zds-page-kind");
    root.removeAttribute("data-zds-sidebar-layout");
    root.removeAttribute("data-zds-ongoing");
    root.removeAttribute("data-zds-ongoing-side");
    root.style.removeProperty("--zds-logo-ink");
    root.style.setProperty("--ui-font-size", origUiFontSize || "14px");
    delete root.dataset.zdsStyleId;
    delete root.dataset.zdsStyleAt;
  },
  reset() {
    try {
      localStorage.removeItem(STATE_KEY);
      localStorage.removeItem(PAYLOAD_KEY);
    } catch {}
    this.teardown();
  },
  tick,
};
