/**
 * Home glyph field with click ripples — ported from upstream home-ripple
 * (`ripple-params.ts` + `ripple-field.ts`), with closed-form travelling wave
 * rings (wave speed decays from speedNear 1100 to speedFar 80 px/s).
 */

const RIPPLE_CFG = {
  fontSize: 10,
  cellWidth: 7,
  cellHeight: 15,
  changeRate: 2,
  digitRatio: 0.3,
  cloudScale: 100,
  cloudDrift: 8,
  idleAlphaLight: 0.26,
  idleAlphaDark: 0.24,
  speedNear: 1100,
  speedFar: 80,
  waveGain: 3.5,
  waveAlpha: 0.85,
};

function zdsRandHash(ix, iy) {
  let h = (ix * 374761393 + iy * 668265263) ^ 0x5bf03635;
  h = (h ^ (h >>> 13)) * 1274126177;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

function zdsValueNoise(x, y) {
  const ix = Math.floor(x), iy = Math.floor(y);
  const fx = x - ix, fy = y - iy;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  const a = zdsRandHash(ix, iy), b = zdsRandHash(ix + 1, iy);
  const c = zdsRandHash(ix, iy + 1), d = zdsRandHash(ix + 1, iy + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

function zdsParseRgb(str, fallback) {
  const m = /rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)/.exec(str || "");
  return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : fallback;
}

function zdsCreateRippleEngine() {
  let enabled = false;
  let canvas = null;
  let hostEl = null;
  let raf = 0;
  let lastFrame = 0;
  let lastShuffle = 0;
  let waves = [];
  let cols = 0;
  let rows = 0;
  let glyphs = [];
  let ro = null;

  const DIGITS = "0123456789";
  const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";

  function randomGlyph() {
    return Math.random() < RIPPLE_CFG.digitRatio
      ? DIGITS[Math.floor(Math.random() * DIGITS.length)]
      : LETTERS[Math.floor(Math.random() * LETTERS.length)];
  }

  function rebuildGlyphs() {
    if (!canvas || !hostEl) return;
    const rect = hostEl.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(200, Math.min(Math.round(rect.width), window.innerWidth));
    const h = Math.max(200, Math.min(Math.round(rect.height), window.innerHeight + 60));
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;
    canvas.getContext("2d").setTransform(dpr, 0, 0, dpr, 0, 0);
    cols = Math.ceil(w / RIPPLE_CFG.cellWidth) + 1;
    rows = Math.ceil(h / RIPPLE_CFG.cellHeight) + 1;
    glyphs = new Array(cols * rows);
    for (let i = 0; i < glyphs.length; i++) glyphs[i] = randomGlyph();
  }

  function ensureMounted() {
    const draft = document.querySelector('[data-session-id="draft"]');
    const timeline = draft ? draft.querySelector('[data-testid="v4-timeline"]') : null;
    const inner = timeline && timeline.firstElementChild;
    if (!enabled || !inner) {
      unmount();
      return false;
    }
    if (hostEl !== inner || !canvas || !canvas.isConnected) {
      unmount();
      hostEl = inner;
      hostEl.setAttribute("data-zds-ripple-host", "1");
      canvas = document.createElement("canvas");
      canvas.className = "zds-ripple-canvas";
      canvas.setAttribute("aria-hidden", "true");
      hostEl.appendChild(canvas);
      rebuildGlyphs();
      if (ro) ro.disconnect();
      if (typeof ResizeObserver !== "undefined") {
        ro = new ResizeObserver(() => rebuildGlyphs());
        ro.observe(hostEl);
      }
    }
    return true;
  }

  function draw(nowMs) {
    if (!enabled) return;
    if (!ensureMounted()) {
      raf = requestAnimationFrame(draw);
      return;
    }
    if (nowMs - lastFrame < 40 || document.hidden) {
      raf = requestAnimationFrame(draw);
      return;
    }
    lastFrame = nowMs;
    if (nowMs - lastShuffle > 1000 / RIPPLE_CFG.changeRate) {
      lastShuffle = nowMs;
      for (let i = 0; i < glyphs.length; i++) {
        if (Math.random() < 0.45) glyphs[i] = randomGlyph();
      }
    }

    const ctx = canvas.getContext("2d");
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = canvas.width / dpr, h = canvas.height / dpr;
    const root = document.documentElement;
    const dark = root.classList.contains("dark") || root.classList.contains("theme-zai-dark");
    const ink = zdsParseRgb(getComputedStyle(root).getPropertyValue("--zds-ink-3"), dark ? [156, 147, 149] : [145, 136, 139]);
    const waveBlue = dark ? [122, 166, 255] : [59, 110, 240];
    const idleAlpha = dark ? RIPPLE_CFG.idleAlphaDark : RIPPLE_CFG.idleAlphaLight;

    ctx.clearRect(0, 0, w, h);
    ctx.font = `${RIPPLE_CFG.fontSize}px "ZDS Mono", ui-monospace, monospace`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    const t = nowMs / 1000;
    const driftX = (t * RIPPLE_CFG.cloudDrift) / RIPPLE_CFG.cloudScale;
    const driftY = (t * 3) / RIPPLE_CFG.cloudScale;

    waves = waves.filter((wv) => nowMs - wv.bornAt < 5000);
    const activeWaves = waves.map((wv) => {
      const dt = Math.max(0, (nowMs - wv.bornAt) / 1000);
      const radius =
        RIPPLE_CFG.speedFar * dt +
        ((RIPPLE_CFG.speedNear - RIPPLE_CFG.speedFar) * (1 - Math.exp(-3.2 * dt))) / 3.2;
      const decay = Math.exp(-0.85 * dt);
      return { x: wv.x, y: wv.y, radius, decay };
    });

    const cw = RIPPLE_CFG.cellWidth, ch = RIPPLE_CFG.cellHeight;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const px = c * cw + cw * 0.5;
        const py = r * ch + ch * 0.5;
        const n = zdsValueNoise(px / RIPPLE_CFG.cloudScale + driftX, py / RIPPLE_CFG.cloudScale + driftY);
        // Glyphs show where the drifting cloud is thin.
        const thin = Math.max(0, Math.min(1, (0.58 - n) / 0.24));
        let alpha = idleAlpha * thin * thin;
        let mixBlue = 0;

        for (let k = 0; k < activeWaves.length; k++) {
          const wv = activeWaves[k];
          const dx = px - wv.x, dy = py - wv.y;
          const d = Math.sqrt(dx * dx + dy * dy);
          const dist = d - wv.radius;
          if (Math.abs(dist) > 120) continue;
          const env = Math.exp(-(dist * dist) / (2 * 52 * 52)) * wv.decay;
          const wave = Math.cos(dist * 0.075) * env;
          const s = Math.abs(wave) * RIPPLE_CFG.waveGain * 0.32;
          alpha += Math.min(1, s) * RIPPLE_CFG.waveAlpha;
          mixBlue = Math.max(mixBlue, Math.min(1, Math.max(0, wave) * 2.2));
        }

        if (alpha < 0.03) continue;
        const a = Math.min(0.95, alpha);
        const col = [
          Math.round(ink[0] + (waveBlue[0] - ink[0]) * mixBlue),
          Math.round(ink[1] + (waveBlue[1] - ink[1]) * mixBlue),
          Math.round(ink[2] + (waveBlue[2] - ink[2]) * mixBlue),
        ];
        ctx.fillStyle = `rgba(${col[0]}, ${col[1]}, ${col[2]}, ${a.toFixed(3)})`;
        ctx.fillText(glyphs[r * cols + c], px, py);
      }
    }
    raf = requestAnimationFrame(draw);
  }

  function onPointerDown(ev) {
    if (!enabled || !canvas) return;
    const r = canvas.getBoundingClientRect();
    waves.push({ x: ev.clientX - r.left, y: ev.clientY - r.top, bornAt: performance.now() });
    if (waves.length > 6) waves.shift();
  }

  function unmount() {
    if (hostEl) hostEl.removeAttribute("data-zds-ripple-host");
    if (canvas) canvas.remove();
    canvas = null;
    hostEl = null;
    if (ro) ro.disconnect();
    ro = null;
    waves = [];
  }

  document.addEventListener("pointerdown", onPointerDown, true);

  return {
    setEnabled(on) {
      enabled = Boolean(on);
      if (enabled) {
        document.documentElement.setAttribute("data-zds-ripple", "1");
        if (!raf) raf = requestAnimationFrame(draw);
      } else {
        document.documentElement.removeAttribute("data-zds-ripple");
        if (raf) cancelAnimationFrame(raf);
        raf = 0;
        unmount();
      }
    },
    stop() {
      this.setEnabled(false);
      document.removeEventListener("pointerdown", onPointerDown, true);
    },
  };
}
