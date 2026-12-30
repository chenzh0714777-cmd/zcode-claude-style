/**
 * Home layouts (off / classic / studio) + the studio usage panel, adapted from
 * upstream features/home (home-layout.ts, overview.ts, home-overview.css).
 *
 * Mounted only on ZCode's draft session (`[data-session-id="draft"]`), as a
 * Shadow Root inserted just above the composer's dock, so host CSS never
 * reaches our panel and ours never touches host markup.
 */

function zdsFmtCount(n) {
  const v = Math.round(Number(n) || 0);
  return String(v).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}

function zdsFmtCompact(n) {
  const v = Math.max(0, Number(n) || 0);
  if (v < 1000) return String(Math.round(v));
  const units = ["K", "M", "B", "T"];
  let u = -1;
  let val = v;
  while (val >= 1000 && u < units.length - 1) {
    val /= 1000;
    u++;
  }
  const tenths = Math.round(val * 10);
  return `${tenths / 10}${units[u]}`;
}

const ZDS_CLASSIC_SLOTS = [
  { from: 5, to: 12, lines: ["早上好，{name}！", "新的一天，{name}，先做点什么？", "早上好，想写点什么？"] },
  { from: 12, to: 14, lines: ["中午好，{name}。", "午饭后准备做什么？", "今天进行到一半了，{name}。"] },
  { from: 14, to: 18, lines: ["下午好，{name}。", "喝咖啡的间隙，做点什么？", "接下来做什么，{name}？"] },
  { from: 18, to: 23, lines: ["晚上好，{name}", "晚上好，继续写点什么？", "今天的最后一击，{name}？"] },
  { from: 23, to: 29, lines: ["夜深了，{name}，别太累", "晚上好，夜猫子。", "还在忙吗，{name}？"] },
];

function zdsPickClassicGreeting(name) {
  const now = new Date();
  let h = now.getHours();
  if (h < 5) h += 24;
  let pool = ZDS_CLASSIC_SLOTS[1].lines;
  for (const slot of ZDS_CLASSIC_SLOTS) {
    if (h >= slot.from && h < slot.to) pool = slot.lines;
  }
  const line = pool[Math.floor(Math.random() * pool.length)];
  return line.replace("{name}", name || "Ada");
}

function zdsCreateHomePanel(getState, getPayload) {
  let host = null;
  let shadow = null;
  let layoutNow = null;
  let draftRootNow = null;
  let tab = "overview";
  let range = "all";
  let bookPick = Math.random();
  let stats = (getPayload() && getPayload().homeStats) || { known: false };
  let panelBody = null;
  let heatEl = null;

  const hostCss = document.createElement("style");
  hostCss.id = "zds-home-host-css";
  hostCss.textContent = `
    html[data-zds-home-layout="classic"] [data-session-id="draft"] div:has(> [data-testid="chat-empty"]),
    html[data-zds-home-layout="studio"] [data-session-id="draft"] div:has(> [data-testid="chat-empty"]) {
      display: none !important;
    }
    /* Upstream studio: greeting + dashboard near the top, composer pushed to the bottom edge
       via flex auto margin (home-panel.css: composer-card margin-top: auto). */
    html[data-zds-home-layout="studio"] [data-session-id="draft"] [data-testid="v4-timeline"] > div:first-child {
      min-height: 100% !important; justify-content: flex-start !important;
    }
    html[data-zds-home-layout="studio"] [data-session-id="draft"] [data-testid="v4-timeline"] > div:first-child::before {
      flex: 0 0 20px !important; flex-grow: 0 !important; min-height: 20px !important; height: 20px !important;
    }
    html[data-zds-home-layout="studio"] [data-session-id="draft"] [data-testid="v4-timeline"] > div:first-child::after {
      flex: 0 0 0px !important; flex-grow: 0 !important; min-height: 0 !important; height: 0 !important;
    }
    html[data-zds-home-layout="studio"] [data-session-id="draft"] [data-v4-composer-dock] {
      margin-top: auto !important;
    }
  `;
  (document.head || document.documentElement).appendChild(hostCss);

  function setStats(next) {
    if (next) stats = next;
    if (panelBody && heatEl) renderPanelBody();
  }

  function greetingMarkup(layout, username) {
    const payload = getPayload();
    const mark = payload.markSvg || "";
    const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    if (layout === "classic") {
      return `<div class="zds-classic-greet"><img alt="" src="${mark}"><span>${esc(zdsPickClassicGreeting(username))}</span></div>`;
    }
    const b = (getState().brand || "claude") === "deepseek" ? "deepseek" : "claude";
    if (b === "deepseek" && payload.brandArt && payload.brandArt.deepseek.mark) {
      return `<div class="zds-greet-row"><span class="zds-home-wmark" aria-hidden="true"></span><span class="zds-greet-text">What's up next, ${esc(username || "Ada")}?</span></div>`;
    }
    return `<div class="zds-greet-row"><img alt="" src="${mark}"><span class="zds-greet-text">What's up next, ${esc(username || "Ada")}?</span></div>`;
  }

  function computeRangeView(rKey) {
    const st = getState();
    const ranges = (st.homeSessionScope === "workspace" && stats.rangesWs) ? stats.rangesWs : stats.ranges;
    const r = ranges && ranges[rKey];
    if (!stats.known || !r) {
      return { sessions: "—", messages: "—", tokens: "—", days: "—", peak: "—", model: "—", tokensRaw: 0, models: [] };
    }
    const exact = (getState().tokenUnit || "compact") === "exact";
    return {
      sessions: zdsFmtCount(r.sessions),
      messages: zdsFmtCount(r.messages),
      tokens: exact ? zdsFmtCount(r.tokens) : zdsFmtCompact(r.tokens),
      days: zdsFmtCount(r.activeDays),
      peak: r.peakHour || "—",
      model: r.model || "—",
      tokensRaw: r.tokens || 0,
      models: Array.isArray(r.models) ? r.models : [],
    };
  }

  function heatCells() {
    const byDay = (stats && stats.dayTokens) || {};
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const start = new Date(today);
    start.setDate(start.getDate() - (26 * 7 - 1));
    start.setDate(start.getDate() - start.getDay());
    const cells = [];
    let peak = 0;
    for (const d = new Date(start); d <= today; d.setDate(d.getDate() + 1)) {
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
      const tokens = byDay[key] || 0;
      if (tokens > peak) peak = tokens;
      cells.push({ date: key, label: `${d.getMonth() + 1}月${d.getDate()}日`, tokens, level: 0 });
    }
    for (const c of cells) {
      if (c.tokens > 0 && peak > 0) c.level = Math.max(1, Math.min(5, Math.ceil((c.tokens / peak) * 5)));
    }
    return cells;
  }

  function funLine(tokensRaw) {
    const books = (getPayload() && getPayload().books) || [];
    let idx = Math.min(books.length - 1, Math.floor(bookPick * books.length));
    while (idx >= 0 && tokensRaw < books[idx].tokens) idx -= 1;
    if (idx < 0 || !books[idx]) return "";
    const b = books[idx];
    const count = zdsFmtCount(Math.max(1, Math.round(tokensRaw / b.tokens)));
    return `你的 Token 用量相当于 ${count} 本${b.zh}。`;
  }

  function statHtml(key, label, value) {
    return `<div class="zds-stat" data-stat="${key}"><span class="zds-stat-label">${label}</span><span class="zds-stat-value" title="${String(value).replace(/"/g, "&quot;")}">${value}</span></div>`;
  }

  function renderPanelBody() {
    if (!panelBody || !shadow) return;
    if (tab === "models") {
      const view = computeRangeView(range);
      const maxT = view.models.length ? view.models[0].tokens || 1 : 1;
      const top = view.models.slice(0, 10);
      if (top.length === 0) {
        panelBody.innerHTML = `<div class="zds-models"><div class="zds-empty">暂无模型用量数据</div></div>`;
        heatEl = null;
        return;
      }
      const rows = top
        .map(
          (m) => `<div class="zds-model-row">
            <div class="zds-model-line"><span class="zds-model-name">${m.label}</span><span class="zds-model-meta">${zdsFmtCompact(m.tokens)} tokens · ${zdsFmtCount(m.sessions)} 会话</span></div>
            <div class="zds-model-bar"><i data-w="${Math.max(2, Math.round((m.tokens / maxT) * 100))}"></i></div>
          </div>`
        )
        .join("");
      panelBody.innerHTML = `<div class="zds-models">${rows}</div><span class="zds-fun">统计来自本机 ZCode 用量数据库（model_usage）。</span>`;
      for (const bar of panelBody.querySelectorAll("[data-w]")) bar.style.width = `${bar.dataset.w}%`;
      heatEl = null;
      return;
    }

    const v = computeRangeView(range);
    const cells = heatCells();
    const cellsHtml = cells.map((c) => `<span class="zds-heat-cell" data-level="${c.level}" data-date="${c.date}" data-tokens="${c.tokens}" data-label="${c.label}"></span>`).join("");
    panelBody.innerHTML = `
      <div class="zds-stats">
        ${statHtml("sessions", "会话数", v.sessions)}
        ${statHtml("calls", "消息数", v.messages)}
        ${statHtml("tokens", "Token 总量", v.tokens)}
        ${statHtml("days", "活跃天数", v.days)}
        ${statHtml("peak", "高峰时段", v.peak)}
        ${statHtml("model", "最常用模型", v.model)}
      </div>
      <div class="zds-heat">${cellsHtml}<span class="zds-heat-hint" aria-hidden="true"></span></div>
      <span class="zds-fun">${funLine(v.tokensRaw)}</span>`;
    heatEl = panelBody.querySelector(".zds-heat");
    bindHeatTip();
  }

  function bindHeatTip() {
    if (!heatEl || heatEl.dataset.bound === "1") return;
    heatEl.dataset.bound = "1";
    const hint = heatEl.querySelector(".zds-heat-hint");
    heatEl.addEventListener("mouseover", (ev) => {
      const cell = ev.target && ev.target.closest ? ev.target.closest(".zds-heat-cell") : null;
      if (!cell || !hint) return;
      const dt = cell.dataset.date || "";
      const parts = dt.split("-");
      const dateTxt = parts.length === 3 ? `${Number(parts[1])}月${Number(parts[2])}日` : dt;
      hint.textContent = `${dateTxt} · ${zdsFmtCompact(Number(cell.dataset.tokens) || 0)} tokens`;
      const left = Math.max(0, Math.min(heatEl.clientWidth - hint.offsetWidth, cell.offsetLeft - hint.offsetWidth / 2 + cell.offsetWidth / 2));
      let top = cell.offsetTop + cell.offsetHeight + 4;
      if (top + hint.offsetHeight > heatEl.clientHeight + 28) top = cell.offsetTop - hint.offsetHeight - 4;
      hint.style.left = `${left}px`;
      hint.style.top = `${Math.max(0, top)}px`;
      hint.setAttribute("data-on", "1");
    });
    heatEl.addEventListener("mouseleave", () => {
      if (hint) hint.setAttribute("data-on", "0");
    });
  }

  function renderPanel() {
    if (!shadow) return;
    panelBody = shadow.querySelector(".zds-panel-body-slot");
    if (panelBody) renderPanelBody();
  }

  function syncTabAttrs() {
    if (!shadow) return;
    for (const b of shadow.querySelectorAll(".zds-tab")) b.setAttribute("data-active", b.dataset.tab === tab ? "1" : "0");
    for (const b of shadow.querySelectorAll(".zds-range")) b.setAttribute("data-active", b.dataset.range === range ? "1" : "0");
  }

  function build(layout) {
    destroyHost();
    const payload = getPayload();
    const state = getState();
    host = document.createElement("div");
    host.setAttribute("data-zds-home-host", "1");
    host.style.width = "100%";
    host.style.flex = "0 0 auto";
    shadow = host.attachShadow({ mode: "open" });
    const st = document.createElement("style");
    st.textContent = payload.homeCss || "";
    shadow.appendChild(st);

    const wrap = document.createElement("div");
    wrap.className = "zds-wrap";
    wrap.setAttribute("data-layout", layout);
    const username = state.username || "Ada";
    shadow.appendChild(wrap);
    wrap.innerHTML = greetingMarkup(layout, username);
    for (const w of wrap.querySelectorAll(".zds-home-wmark")) {
      const p = getPayload();
      w.style.webkitMaskImage = `url("${p.brandArt.deepseek.mark}")`;
      w.style.maskImage = `url("${p.brandArt.deepseek.mark}")`;
    }

    if (layout === "studio") {
      const panel = document.createElement("section");
      panel.className = "zds-panel";
      panel.innerHTML = `
        <div class="zds-panel-head">
          <div class="zds-tabs">
            <button type="button" class="zds-tab" data-tab="overview" data-active="1">概览</button>
            <button type="button" class="zds-tab" data-tab="models" data-active="0">模型</button>
          </div>
          <div class="zds-ranges">
            <button type="button" class="zds-range" data-range="all" data-active="1">全部</button>
            <button type="button" class="zds-range" data-range="30d" data-active="0">30 天</button>
            <button type="button" class="zds-range" data-range="7d" data-active="0">7 天</button>
          </div>
        </div>
        <div class="zds-panel-body-slot"></div>`;
      wrap.appendChild(panel);
      panelBody = panel.querySelector(".zds-panel-body-slot");

      panel.querySelector(".zds-tabs").addEventListener("click", (ev) => {
        const btn = ev.target.closest("[data-tab]");
        if (!btn) return;
        tab = btn.dataset.tab;
        syncTabAttrs();
        renderPanel();
      });
      panel.querySelector(".zds-ranges").addEventListener("click", (ev) => {
        const btn = ev.target.closest("[data-range]");
        if (!btn) return;
        range = btn.dataset.range;
        syncTabAttrs();
        renderPanel();
      });
      syncTabAttrs();
      renderPanel();
    }

  }

  function mountInto(draftRoot, layout) {
    const dock = draftRoot.querySelector("[data-v4-composer-dock]");
    if (!host.isConnected) {
      if (dock && dock.parentElement) dock.parentElement.insertBefore(host, dock);
      else {
        const main = draftRoot.querySelector("main") || draftRoot;
        main.appendChild(host);
      }
    } else if (dock && host.nextElementSibling !== dock && dock.parentElement === host.parentElement) {
      dock.parentElement.insertBefore(host, dock);
    }
    layoutNow = layout;
    draftRootNow = draftRoot;
    document.documentElement.setAttribute("data-zds-home-layout", layout);
    bindHeatTip();
  }

  function destroyHost() {
    if (host) host.remove();
    host = null;
    shadow = null;
    panelBody = null;
    heatEl = null;
  }

  return {
    sync() {
      const state = getState();
      const layout = state.homeLayout || "studio";
      const draft = document.querySelector('[data-session-id="draft"]');
      if (!draft || layout === "off") {
        document.documentElement.removeAttribute("data-zds-home-layout");
        destroyHost();
        layoutNow = null;
        draftRootNow = null;
        return;
      }
      if (layout !== layoutNow || draft !== draftRootNow || !host || !host.isConnected) {
        bookPick = Math.random();
        build(layout);
        mountInto(draft, layout);
      } else {
        document.documentElement.setAttribute("data-zds-home-layout", layout);
      }
      bindHeatTip();
    },
    setStats,
    teardown() {
      hostCss.remove();
      document.documentElement.removeAttribute("data-zds-home-layout");
      destroyHost();
    },
  };
}
