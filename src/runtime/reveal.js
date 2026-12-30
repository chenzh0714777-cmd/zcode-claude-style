/**
 * New-text fade (chat-reveal) via the CSS Custom Highlight API — ported from
 * upstream features/chat-reveal (240ms fade, 8 alpha steps, curve 2, one arrival
 * clock). Never mutates text nodes or DOM structure, so React/Lexical stays happy.
 */

function zdsCreateRevealEngine() {
  const supported =
    typeof CSS !== "undefined" &&
    !!CSS.highlights &&
    typeof Highlight !== "undefined" &&
    typeof StaticRange !== "undefined";

  const STEPS = 8;
  const FADE_MS = 240;
  const NAME = (i) => `zds-tok-${i}`;
  const MAX_CHARS = 2048;

  const snapshots = new WeakMap();
  const seenContainers = new WeakSet();
  const ownerColors = new Set();
  let activeOwners = new Set();
  let runs = [];
  let enabled = false;
  let raf = 0;
  let timer = 0;
  let cursor = 0;

  function clearHighlights() {
    if (!supported) return;
    for (let i = 0; i < STEPS; i++) CSS.highlights.delete(NAME(i));
  }

  function clearOwners() {
    for (const el of ownerColors) {
      el.removeAttribute("data-zds-reveal-owner");
      el.style.removeProperty("--zds-run-color");
    }
    ownerColors.clear();
    document.documentElement.removeAttribute("data-zds-reveal");
  }

  function activeStreamingContainers() {
    const out = [];
    for (const tail of document.querySelectorAll('[data-v4-running-live-tail="true"]')) {
      const prose = tail.querySelectorAll(".prose");
      if (prose.length > 0) out.push(...prose);
      else out.push(tail);
    }
    return out;
  }

  function collectTextNodes(root, out = []) {
    if (root.nodeType === Node.TEXT_NODE) {
      out.push(root);
      return out;
    }
    if (root.nodeType !== Node.ELEMENT_NODE) return out;
    const tag = root.tagName;
    if (tag === "SCRIPT" || tag === "STYLE" || tag === "PRE" || root.classList.contains("zds-caret-layer")) {
      // Keep code blocks crisp (no fade inside pre) unless text node under inline code: skip PRE only.
      if (tag === "SCRIPT" || tag === "STYLE" || tag === "PRE") return out;
    }
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
    let n;
    while ((n = walker.nextNode())) out.push(n);
    return out;
  }

  function snapshotContainer(container, emitNew) {
    const nodes = collectTextNodes(container);
    const currentSet = new Set(nodes);
    for (const node of nodes) {
      const text = node.data || "";
      const prev = snapshots.get(node);
      if (prev === undefined) {
        snapshots.set(node, text);
        // Only very small brand-new leaf chunks on a live container fade from char 0.
        if (emitNew && text.length > 0 && text.length <= 200) {
          addRun(node, 0, text.length);
        }
        continue;
      }
      if (text === prev) continue;
      // Common prefix.
      let i = 0;
      const max = Math.min(prev.length, text.length);
      while (i < max && prev[i] === text[i]) i++;
      if (text.length > prev.length) {
        addRun(node, i, text.length - i);
      }
      snapshots.set(node, text);
    }
    // Prune stale text nodes from snapshot map lazily (WeakMap entries die with nodes).
    void currentSet;
  }

  function addRun(node, start, length) {
    if (!node || !node.isConnected || length <= 0) return;
    let budget = 0;
    for (const r of runs) budget += r.length;
    if (budget + length > MAX_CHARS) return;
    const now = performance.now();
    // One shared arrival clock (upstream's cursor): a queued batch never
    // lets later characters outrun earlier ones.
    if (cursor < now) cursor = now;
    const startAt = cursor;
    cursor = Math.min(cursor + Math.max(2, Math.min(8, length * 0.6)), now + 120);
    runs.push({ node, start, length, bornAt: startAt });
    schedulePaint();
  }

  function paint() {
    raf = 0;
    timer = 0;
    if (!enabled || !supported) {
      clearHighlights();
      return;
    }
    const now = performance.now();
    const buckets = Array.from({ length: STEPS }, () => []);
    const keep = [];
    const nextOwners = new Set();

    for (const run of runs) {
      if (!run.node.isConnected) continue;
      const elapsed = now - run.bornAt;
      if (elapsed >= FADE_MS) continue;
      if (elapsed < 0) {
        // Scheduled slightly in the future: draw at step 0 so it's already dim.
      }
      const t = Math.max(0, Math.min(1, elapsed / FADE_MS));
      const step = Math.min(STEPS - 1, Math.max(0, Math.floor(t * (STEPS - 1) + 0.0001)));
      keep.push(run);
      const end = Math.min((run.node.data || "").length, run.start + run.length);
      if (end > run.start) {
        try {
          buckets[step].push(new StaticRange({ startContainer: run.node, startOffset: run.start, endContainer: run.node, endOffset: end }));
        } catch {
          // Detached offsets: skip drawing this frame.
        }
      }
      const owner = run.node.parentElement;
      if (owner) {
        nextOwners.add(owner);
        if (!ownerColors.has(owner)) {
          ownerColors.add(owner);
          owner.setAttribute("data-zds-reveal-owner", "");
          owner.style.setProperty("--zds-run-color", getComputedStyle(owner).color);
        }
      }
    }

    for (let i = 0; i < STEPS; i++) {
      if (buckets[i].length > 0) {
        try {
          CSS.highlights.set(NAME(i), new Highlight(...buckets[i]));
        } catch {
          CSS.highlights.delete(NAME(i));
        }
      } else {
        CSS.highlights.delete(NAME(i));
      }
    }

    for (const el of activeOwners) {
      if (!nextOwners.has(el) && !keep.some((r) => r.node.parentElement === el)) {
        el.removeAttribute("data-zds-reveal-owner");
        el.style.removeProperty("--zds-run-color");
        ownerColors.delete(el);
      }
    }
    activeOwners = nextOwners;

    runs = keep;
    if (runs.length > 0 || activeOwners.size > 0) {
      if (runs.length > 0) raf = requestAnimationFrame(paint);
      else if (activeOwners.size > 0) {
        // One more pass after the last fade finishes to clear leftover owners.
        timer = setTimeout(paint, 60);
      }
    } else {
      clearHighlights();
      document.documentElement.removeAttribute("data-zds-reveal");
    }
  }

  function schedulePaint() {
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => {
      timer = 0;
      if (!raf) raf = requestAnimationFrame(paint);
    }, 24);
  }

  function scan() {
    if (!enabled) return;
    document.documentElement.setAttribute("data-zds-reveal", "1");
    for (const container of activeStreamingContainers()) {
      const already = seenContainers.has(container);
      seenContainers.add(container);
      snapshotContainer(container, already);
    }
  }

  const observer = new MutationObserver((mutations) => {
    if (!enabled) return;
    for (const m of mutations) {
      if (m.target && m.target.nodeType === 1 && m.target.closest && m.target.closest("[data-v4-running-live-tail]")) {
        scan();
        return;
      }
      if (m.target && m.target.parentElement && m.target.parentElement.closest && m.target.parentElement.closest('[data-v4-running-live-tail="true"]')) {
        scan();
        return;
      }
    }
  });

  return {
    setEnabled(on) {
      enabled = Boolean(on) && supported;
      if (observer && document.body) {
        observer.disconnect();
        if (enabled) {
          observer.observe(document.body, { subtree: true, childList: true, characterData: true });
          scan();
        } else {
          runs = [];
          if (raf) cancelAnimationFrame(raf);
          if (timer) clearTimeout(timer);
          raf = 0;
          timer = 0;
          clearHighlights();
          clearOwners();
        }
      }
    },
    stop() {
      this.setEnabled(false);
      observer.disconnect();
    },
  };
}
