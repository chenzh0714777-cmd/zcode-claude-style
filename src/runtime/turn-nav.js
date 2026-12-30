/**
 * Turn navigation rail (upstream turn-nav adapted to ZCode's data-turn-id
 * sections). Position choice maps to upstream's three turnNavPosition values:
 * left-top (左上角) / left-center (左侧居中) / right-center (右侧居中).
 */

function zdsCreateTurnNav(getState) {
  let rail = null;
  let lastSignature = "";
  let lastRectKey = "";

  function ensureRail() {
    if (rail) return rail;
    rail = document.createElement("nav");
    rail.className = "zds-turn-rail";
    rail.setAttribute("aria-label", "消息导航");
    document.documentElement.appendChild(rail);
    return rail;
  }

  function sync() {
    const st = getState();
    const turns = [...document.querySelectorAll("section[data-turn-id]")].filter((s) => {
      const r = s.getBoundingClientRect();
      return r.width > 100 && s.querySelector(".prose, [data-message-role], p");
    });
    const draft = document.querySelector('[data-session-id="draft"]');
    const enabled = st.turnNav !== false && !draft && turns.length > 1;
    if (!enabled) {
      if (rail) rail.remove();
      rail = null;
      lastSignature = "";
      return;
    }

    const conv = document.querySelector('[data-testid="conversation"]') || document.querySelector("main");
    const cr = conv ? conv.getBoundingClientRect() : { left: 300, right: 1200, top: 60, bottom: window.innerHeight, width: 900 };
    const list = turns.slice(-10);
    const sig = list.map((s) => s.getAttribute("data-turn-id")).join(",") + "|" + st.turnNavPosition + "|" + st.card;
    const rectKey = `${Math.round(cr.left)},${Math.round(cr.top)},${Math.round(cr.width)},${Math.round(cr.height)}`;
    if (sig === lastSignature && rectKey === lastRectKey && rail) return;
    lastSignature = sig;
    lastRectKey = rectKey;

    const r = ensureRail();
    r.innerHTML = "";
    const activeIdx = (() => {
      let best = list.length - 1;
      for (let i = 0; i < list.length; i++) {
        const b = list[i].getBoundingClientRect().bottom;
        if (b > cr.top + 90) {
          best = i;
          break;
        }
      }
      return best;
    })();

    list.forEach((sec, i) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "zds-turn-mark";
      b.dataset.turnId = sec.getAttribute("data-turn-id") || "";
      b.style.opacity = i === activeIdx ? "1" : "0.45";
      if (i === activeIdx) b.style.background = "var(--zds-accent)";
      b.title = (sec.querySelector(".prose, p")?.textContent || `第 ${i + 1} 轮`).trim().slice(0, 40);
      b.addEventListener("click", (ev) => {
        ev.preventDefault();
        sec.scrollIntoView({ behavior: "smooth", block: "start" });
      });
      r.appendChild(b);
    });

    const pos = st.turnNavPosition || "left-top";
    r.style.left = pos === "right-center" ? `${Math.round(cr.right - 32)}px` : `${Math.round(cr.left + 14)}px`;
    if (pos === "left-top") r.style.top = `${Math.round(cr.top + 76)}px`;
    else r.style.top = `${Math.round(cr.top + Math.max(80, (cr.height - list.length * 9) / 2))}px`;
  }

  return {
    sync,
    teardown() {
      if (rail) rail.remove();
      rail = null;
      lastSignature = "";
    },
  };
}
