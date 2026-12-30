/**
 * Sidebar brand lockup (upstream `品牌标志` row + theme/sidebar.css masked
 * lockup). Draws the selected brand's mark + wordmark inside ZCode's sidebar
 * above the 新建任务 row using CSS masks tinted with --zds-logo-ink.
 */

function zdsCreateBrandChrome(getState) {
  let row = null;
  let markEl = null;
  let wordEl = null;
  const artStyle = document.createElement("style");
  artStyle.id = "zds-brand-art-css";
  (document.head || document.documentElement).appendChild(artStyle);

  function mount() {
    if (row && row.isConnected) return;
    const aside = document.querySelector("aside");
    if (!aside) return;
    // Put at the very top of the sidebar's inner flex column (above 新建任务).
    const inner = aside.querySelector("aside") || aside;
    // Insert right before the block holding 自动化 (below the 0–56px window title overlay).
    const anchorBtn = [...inner.querySelectorAll("button")].find((b) => (b.textContent || "").trim().startsWith("自动化"));
    let target = inner.firstElementChild;
    if (anchorBtn) {
      let node = anchorBtn;
      while (node.parentElement && node.parentElement !== inner) node = node.parentElement;
      if (node.parentElement === inner) target = node;
    }
    row = document.createElement("div");
    row.setAttribute("data-zds-brand-row", "1");
    markEl = document.createElement("span");
    markEl.className = "zds-bm";
    wordEl = document.createElement("span");
    wordEl.className = "zds-bw";
    row.append(markEl, wordEl);
    if (target) inner.insertBefore(row, target);
    else inner.appendChild(row);
  }

  function sync(brandCssUrlFn) {
    const st = getState();
    document.documentElement.setAttribute("data-zds-brand", st.brand || "claude");
    if (!st.sidebarBrand) {
      if (row) row.remove();
      row = null;
      return;
    }
    mount();
    if (!row) return;
    const brand = st.brand === "deepseek" ? "deepseek" : "claude";
    // Geometry from theme/sidebar.css: 18px mark & cap-height word.
    if (brand === "deepseek") {
      markEl.style.width = "24px";
      markEl.style.height = "18px";
      wordEl.style.width = "72px";
      wordEl.style.height = "18px";
    } else {
      markEl.style.width = "18px";
      markEl.style.height = "18px";
      wordEl.style.width = `${(18 * 512.22) / 121.54}px`;
      wordEl.style.height = "18px";
    }
  }

  return {
    sync,
    setArtVars(payload) {
      const a = payload.brandArt || {};
      const masks = {
        "--zds-c-mark": a.claude?.mark || "",
        "--zds-c-word": a.claude?.word || "",
        "--zds-d-mark": a.deepseek?.mark || "",
        "--zds-d-word": a.deepseek?.word || "",
      };
      artStyle.textContent = `
        html[data-zds-brand="claude"] { --zds-bm-mask: url("${masks["--zds-c-mark"]}"); --zds-bw-mask: url("${masks["--zds-c-word"]}"); }
        html[data-zds-brand="deepseek"] { --zds-bm-mask: url("${masks["--zds-d-mark"]}"); --zds-bw-mask: url("${masks["--zds-d-word"]}"); }
      `;
      for (const el of [markEl, wordEl]) void el;
    },
    teardown() {
      if (row) row.remove();
      row = null;
      artStyle.remove();
      document.documentElement.removeAttribute("data-zds-brand");
    },
  };
}
