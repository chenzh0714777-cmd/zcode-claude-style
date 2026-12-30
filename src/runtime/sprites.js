/**
 * Sprite playback primitives (plain browser script, concatenated by inject.mjs).
 * Ported from upstream mascot-canvas.ts: compacted frame timelines with
 * order/durs support, whole-pixel sheet cropping, and ink-mask tinting via
 * source-in compositing on an offscreen canvas.
 */

const __zdsImgCache = new Map();

function zdsLoadImage(src) {
  if (!src) return Promise.resolve(null);
  if (__zdsImgCache.has(src)) return __zdsImgCache.get(src);
  const p = new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
  __zdsImgCache.set(src, p);
  return p;
}

function zdsBuildTimeline(spec, frameMs) {
  const steps = [];
  const count = Array.isArray(spec.durs) ? spec.durs.length : spec.frames;
  for (let i = 0; i < count; i++) {
    const ms = Array.isArray(spec.durs) ? spec.durs[i] : frameMs;
    if (!Number.isFinite(ms) || ms <= 0) continue;
    const frame = Array.isArray(spec.order) ? spec.order[i] : i;
    const prev = steps[steps.length - 1];
    if (prev && prev.frame === frame) prev.ms += ms;
    else steps.push({ frame, ms });
  }
  if (steps.length === 0) steps.push({ frame: spec.still || 0, ms: 0 });
  const duration = steps.reduce((s, st) => s + st.ms, 0);
  return { steps, duration };
}

function zdsFrameAt(timeline, elapsedMs, loop = true) {
  const { steps, duration } = timeline;
  if (duration <= 0) return { frame: steps[steps.length - 1].frame, remainingMs: Infinity, ended: true };
  if (!loop && elapsedMs >= duration) return { frame: steps[steps.length - 1].frame, remainingMs: 0, ended: true };
  const cursor = loop ? ((elapsedMs % duration) + duration) % duration : Math.max(0, elapsedMs);
  let passed = 0;
  for (const st of steps) {
    const end = passed + st.ms;
    if (cursor < end) return { frame: st.frame, remainingMs: end - cursor, ended: false };
    passed = end;
  }
  return { frame: loop ? steps[0].frame : steps[steps.length - 1].frame, remainingMs: loop ? steps[0].ms : 0, ended: !loop };
}

/**
 * @param {HTMLCanvasElement} canvas
 * @param {object} opts - { cellPx, hasInk, inkColor() }
 *   cellPx: CSS px per logical cell (2 for crab, 1 for whalegirl).
 */
function zdsCreateSpritePlayer(canvas, opts) {
  const ctx = canvas.getContext("2d");
  const cellPx = opts.cellPx || 2;
  let scratch = null;
  let scratchCtx = null;
  let timer = null;
  let gen = 0;
  let currentKey = null;
  let currentSpec = null;
  let images = null;
  let lastFrame = -1;

  function drawFrame(frame) {
    if (!currentSpec || !images || !images.body) return;
    const spec = currentSpec;
    const w = Math.max(1, Math.round(spec.box[2]));
    const h = Math.max(1, Math.round(spec.box[3]));
    if (canvas.width !== w) canvas.width = w;
    if (canvas.height !== h) canvas.height = h;
    canvas.style.width = `${w * cellPx}px`;
    canvas.style.height = `${h * cellPx}px`;
    const body = images.body;
    const cellW = w;
    const cellH = h;
    const columns = Math.max(1, Math.round(body.naturalWidth / cellW));
    const sx = (frame % columns) * cellW;
    const sy = Math.floor(frame / columns) * cellH;
    ctx.imageSmoothingEnabled = false;
    ctx.globalCompositeOperation = "source-over";
    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(body, sx, sy, w, h, 0, 0, w, h);

    if (images.ink && images.ink.naturalWidth > 0) {
      if (!scratch) {
        scratch = document.createElement("canvas");
        scratchCtx = scratch.getContext("2d");
      }
      if (scratch.width !== w || scratch.height !== h) {
        scratch.width = w;
        scratch.height = h;
      }
      scratchCtx.globalCompositeOperation = "source-over";
      scratchCtx.clearRect(0, 0, w, h);
      scratchCtx.drawImage(images.ink, sx, sy, w, h, 0, 0, w, h);
      scratchCtx.globalCompositeOperation = "source-in";
      scratchCtx.fillStyle = typeof opts.inkColor === "function" ? opts.inkColor() : "#91888a";
      scratchCtx.fillRect(0, 0, w, h);
      ctx.drawImage(scratch, 0, 0);
    }
    lastFrame = frame;
  }

  function paint(spec, nextImages, loop, onDone) {
    stopTimer();
    const myGen = ++gen;
    images = nextImages;
    currentSpec = spec;
    if (!spec || !images || !images.body) return;
    drawFrame(spec.still || 0);
    const timeline = zdsBuildTimeline(spec, opts.frameMs || 80);
    if (timeline.duration <= 0) {
      if (!loop && onDone) onDone();
      return;
    }
    const startedAt = performance.now();

    function tick() {
      if (myGen !== gen) return;
      timer = null;
      const pos = zdsFrameAt(timeline, performance.now() - startedAt, loop);
      if (pos.frame !== lastFrame) drawFrame(pos.frame);
      if (pos.ended) {
        if (onDone) onDone();
        return;
      }
      timer = setTimeout(tick, Math.max(20, Math.ceil(pos.remainingMs)));
    }
    timer = setTimeout(tick, Math.max(20, Math.ceil(zdsFrameAt(timeline, 0, loop).remainingMs)));
  }

  function stopTimer() {
    if (timer) clearTimeout(timer);
    timer = null;
  }

  return {
    /** Load (or reuse cached) PNGs for `key` from `sources` map of {body, ink}. */
    playKey(key, spec, sources, loop = true, onDone) {
      if (!spec || !sources) return;
      currentKey = key;
      const myReq = ++gen;
      stopTimer();
      const pBody = zdsLoadImage(sources.body);
      const pInk = sources.ink ? zdsLoadImage(sources.ink) : Promise.resolve(null);
      Promise.all([pBody, pInk]).then(([body, ink]) => {
        if (myReq !== gen || currentKey !== key) return;
        paint(spec, { body, ink }, loop, onDone);
      });
    },
    /** Still frame for reduced-motion previews. */
    stillKey(key, spec, sources) {
      if (!spec || !sources) return;
      currentKey = key;
      const myReq = ++gen;
      stopTimer();
      Promise.all([zdsLoadImage(sources.body), sources.ink ? zdsLoadImage(sources.ink) : Promise.resolve(null)]).then(
        ([body, ink]) => {
          if (myReq !== gen || currentKey !== key) return;
          images = { body, ink };
          currentSpec = spec;
          drawFrame(spec.still || 0);
        }
      );
    },
    refresh() {
      if (currentSpec && images) drawFrame(lastFrame >= 0 ? lastFrame : currentSpec.still || 0);
    },
    stop() {
      gen++;
      stopTimer();
      if (ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
    },
  };
}
