/**
 * Composer caret motion, ported from upstream features/caret/caret.ts.
 * The browser's caret is made transparent only while we are confidently
 * drawing a replacement bar; on blur, measurement failure or disable, the
 * native caret is handed back immediately so there is never "no caret".
 */

function zdsCreateCaretEngine() {
  const bar = document.createElement("div");
  bar.className = "zds-caret-layer";
  bar.setAttribute("data-zds-quiet", "1");
  (document.body || document.documentElement).appendChild(bar);

  let enabled = false;
  let markedInput = null;
  let lastTransform = "";
  let disposed = false;
  let raf = 0;
  let focusTimer = 0;

  function findActiveInput() {
    const el = document.activeElement;
    if (!el || !(el instanceof HTMLElement)) return null;
    const isInput = el.isContentEditable || el.tagName === "TEXTAREA";
    if (!isInput) return null;
    const inComposer = Boolean(
      el.matches('[data-testid="v4-composer-input"]') ||
        el.closest('[data-testid="v4-composer"], [data-composer-layout], .chat-composer-input-surface')
    );
    return inComposer ? el : null;
  }

  function measureRich(input) {
    const ir = input.getBoundingClientRect();
    if (ir.width < 20 || ir.height < 12) return null;
    const cs = getComputedStyle(input);
    const padL = parseFloat(cs.paddingLeft) || 0;
    const padT = parseFloat(cs.paddingTop) || 0;
    const lineH = parseFloat(cs.lineHeight) || (parseFloat(cs.fontSize) || 14) * 1.5 || 20;
    const fallback = { left: ir.left + padL, top: ir.top + padT - (input.scrollTop || 0), height: lineH };

    try {
      const sel = window.getSelection();
      if (!sel || sel.rangeCount === 0 || !sel.isCollapsed) return null;
      const range = sel.getRangeAt(0);
      if (!input.contains(range.commonAncestorContainer)) return null;
      const rects = range.getClientRects();
      let box = null;
      for (let i = 0; i < rects.length; i++) {
        if (rects[i] && rects[i].height > 2) {
          box = { left: rects[i].left, top: rects[i].top, height: rects[i].height };
          break;
        }
      }
      if (!box) {
        const r = range.getBoundingClientRect();
        if (r && r.height > 2) box = { left: r.left, top: r.top, height: r.height };
      }
      if (!box) return fallback;
      if (box.left < ir.left - 4 || box.left > ir.right + 8 || box.top < ir.top - 6 || box.top > ir.bottom + 6) return fallback;
      return box;
    } catch {
      return null;
    }
  }

  function releaseMark() {
    if (markedInput) {
      markedInput.removeAttribute("data-zds-caret");
      markedInput = null;
    }
  }

  function hide() {
    releaseMark();
    bar.removeAttribute("data-visible");
    lastTransform = "";
  }

  function sync() {
    if (disposed) return;
    if (!enabled) {
      hide();
      return;
    }
    const input = findActiveInput();
    if (!input || !document.hasFocus()) {
      hide();
      return;
    }
    const box = measureRich(input);
    if (!box || !(box.height > 4)) {
      hide();
      return;
    }

    const nativeColor = (() => {
      const cs = getComputedStyle(input);
      if (input !== markedInput && (cs.caretColor === "auto" || cs.caretColor === "rgba(0, 0, 0, 0)")) return cs.color;
      if (input === markedInput) return bar.style.getPropertyValue("--zds-caret-color") || cs.color;
      return cs.caretColor || cs.color;
    })();

    if (markedInput && markedInput !== input) releaseMark();
    markedInput = input;
    input.setAttribute("data-zds-caret", "1");

    const left = Math.round(box.left);
    const top = Math.round(box.top);
    const transform = `translate(${left}px, ${top}px)`;
    const wasHidden = bar.getAttribute("data-visible") !== "1";

    bar.style.setProperty("--zds-caret-color", nativeColor || getComputedStyle(input).color);
    bar.style.height = `${Math.max(8, Math.round(box.height))}px`;
    if (transform !== lastTransform) {
      if (wasHidden) bar.style.transitionProperty = "none";
      bar.style.transform = transform;
      lastTransform = transform;
      if (wasHidden) {
        requestAnimationFrame(() => {
          if (!disposed) bar.style.transitionProperty = "";
        });
      }
      // Restart the 500ms-lit / 500ms-dark cycle on every move so the caret is lit while typing.
      bar.style.animation = "none";
      void bar.offsetWidth;
      bar.style.animation = "";
    }
    bar.setAttribute("data-visible", "1");
  }

  function schedule() {
    if (raf || disposed) return;
    raf = requestAnimationFrame(() => {
      raf = 0;
      sync();
    });
  }

  function onFocusOut() {
    clearTimeout(focusTimer);
    focusTimer = setTimeout(schedule, 120);
    // Hide promptly on blur so native caret (or no caret outside fields) is authoritative.
    schedule();
  }

  document.addEventListener("selectionchange", schedule);
  document.addEventListener("focusin", schedule);
  document.addEventListener("focusout", onFocusOut);
  document.addEventListener("input", schedule, true);
  window.addEventListener("scroll", schedule, { capture: true, passive: true });
  window.addEventListener("resize", schedule, { passive: true });
  const interval = setInterval(schedule, 300);

  return {
    setEnabled(on) {
      enabled = Boolean(on);
      if (!enabled) hide();
      schedule();
    },
    stop() {
      disposed = true;
      clearInterval(interval);
      clearTimeout(focusTimer);
      if (raf) cancelAnimationFrame(raf);
      document.removeEventListener("selectionchange", schedule);
      document.removeEventListener("focusin", schedule);
      document.removeEventListener("focusout", onFocusOut);
      document.removeEventListener("input", schedule, true);
      window.removeEventListener("scroll", schedule, true);
      window.removeEventListener("resize", schedule);
      hide();
      bar.remove();
    },
  };
}
