/**
 * Settings page aligned to upstream features/settings/settings.ts,
 * settings-controls.ts and settings-tab-*.ts:
 *
 *  - Six tabs in upstream's SETTINGS_TABS order, rendered as a segmented strip
 *    with a sliding highlight: 通用 / 外观 / 对话 / 输入 / 侧栏 / 动效.
 *  - Rows follow controls.row(): title + description on the left, control on
 *    the right; `block` stacks cards under the text; `aside` puts a switch or
 *    segment in the title line; `sub` marks subordinate rows without a hairline
 *    and dims them when their parent is off.
 *  - Tab membership follows the manifests (`settingsRows[].tab`): caretMotion
 *    and chatReveal live on 动效 (tab: 'motion'), homeLayout / mascot / palette
 *    on 外观, brand / username / font size on 通用, sidebarLayout on 侧栏,
 *    composerScope / composerBottomGap on 输入.
 *
 * Only controls with a real effect on ZCode are exposed.
 */

function zdsCreateSettings(ctx) {
  const LABEL = "Claude 风格";
  const ICON = `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" class="size-4" aria-hidden="true"><path d="M12 3.2v3.4M12 17.4v3.4M3.2 12h3.4M17.4 12h3.4M5.9 5.9l2.4 2.4M15.7 15.7l2.4 2.4M18.1 5.9l-2.4 2.4M8.3 15.7l-2.4 2.4"/><circle cx="12" cy="12" r="2.7"/></svg>`;
  const TABS = [
    ["general", "通用"],
    ["appearance", "外观"],
    ["conversation", "对话"],
    ["composer", "输入"],
    ["sidebar", "侧栏"],
    ["motion", "动效"],
  ];

  let row = null;
  let navObserver = null;
  let host = null;
  let shadow = null;
  let stripEl = null;
  let glideEl = null;
  let bodyEl = null;
  let activeTab = "appearance";
  let isOpen = false;
  let cleanups = [];

  // ------------------------------------------------------------ DOM helpers

  function h(tag, cls, ...children) {
    const el = document.createElement(tag);
    if (cls) el.className = cls;
    for (const c of children) {
      if (c === null || c === undefined) continue;
      el.appendChild(typeof c === "string" ? document.createTextNode(c) : c);
    }
    return el;
  }

  function cleanupPreviews() {
    for (const fn of cleanups) {
      try {
        fn();
      } catch {}
    }
    cleanups = [];
  }

  function makeSwitch(on, onPick, disabled) {
    const b = h("button", "sw");
    b.type = "button";
    b.dataset.on = on ? "1" : "0";
    if (disabled) b.disabled = true;
    b.addEventListener("click", (ev) => {
      ev.stopPropagation();
      if (!b.disabled) onPick(!on);
    });
    return b;
  }

  function makeSeg(options, active, onPick, disabled) {
    const seg = h("div", "seg");
    seg.setAttribute("role", "group");
    for (const opt of options) {
      const b = h("button", "", opt.label);
      b.type = "button";
      b.dataset.on = opt.value === active ? "1" : "0";
      b.setAttribute("aria-pressed", opt.value === active ? "true" : "false");
      if (disabled) b.disabled = true;
      b.addEventListener("click", (ev) => {
        ev.stopPropagation();
        if (!disabled) onPick(opt.value);
      });
      seg.appendChild(b);
    }
    return seg;
  }

  function makeCard(active, onClick, ...children) {
    const b = h("button", "pcard", ...children);
    b.type = "button";
    b.dataset.active = active ? "1" : "0";
    b.setAttribute("aria-pressed", active ? "true" : "false");
    b.addEventListener("click", (ev) => {
      if (ev.target.closest("[data-action]")) return;
      onClick(ev);
    });
    return b;
  }

  /** Upstream controls.row() adapted: { block, sub, disabled, aside, experimental }. */
  function makeRow(key, title, desc, control, opts = {}) {
    const r = h("div", "row");
    r.dataset.rowKey = key;
    if (opts.block || opts.aside) r.classList.add("row-block");
    if (opts.sub) r.classList.add("row-sub");
    if (opts.disabled) r.classList.add("row-off");

    const textCol = h("div", "row-text");
    if (title) {
      const titleEl = h("div", "t", title);
      if (opts.experimental) titleEl.appendChild(h("span", "tag-exp", "实验"));
      textCol.appendChild(titleEl);
    }
    if (desc) textCol.appendChild(h("div", "s", desc));

    if (opts.block || opts.aside) {
      const head = h("div", "sec-head");
      head.appendChild(textCol);
      if (opts.aside) head.appendChild(opts.aside);
      r.appendChild(head);
      if (control) r.appendChild(control);
    } else {
      const flexWrap = h("div", "sec-head");
      flexWrap.style.alignItems = "center";
      flexWrap.style.width = "100%";
      flexWrap.style.justifyContent = "space-between";
      flexWrap.style.display = "flex";
      flexWrap.append(textCol, control || h("span"));
      r.appendChild(flexWrap);
    }
    return r;
  }

  function makeSec(...nodes) {
    return h("section", "sec", ...nodes);
  }

  function groupHeading(text) {
    return h("div", "group-h", text);
  }

  // ---------------------------------------------------------- sidebar row

  function navAnchor() {
    const aside = document.querySelector("aside");
    if (!aside) return null;
    const buttons = [...aside.querySelectorAll("button")];
    const template =
      buttons.find((b) => /^(插件市场|Plugins?|Plugin store)/i.test((b.textContent || "").trim())) ||
      buttons.find((b) => /^(自动化|Automations?)/i.test((b.textContent || "").trim())) ||
      buttons.find((b) => b.getAttribute("data-size") === "lg") ||
      buttons[0];
    if (!template || !template.parentElement) return null;
    return { container: template.parentElement, template };
  }

  function mountRow() {
    const anchor = navAnchor();
    if (!anchor) return false;
    const existing = anchor.container.querySelector("[data-zds-nav]");
    if (existing) {
      row = existing;
      return true;
    }
    row = anchor.template.cloneNode(true);
    row.removeAttribute("data-testid");
    row.removeAttribute("aria-pressed");
    row.setAttribute("data-zds-nav", "1");
    row.setAttribute("data-zds-active", "0");
    row.setAttribute("aria-expanded", "false");
    row.title = "Claude 风格 · dsh-claude-style 适配";
    row.innerHTML = ICON;
    row.appendChild(document.createTextNode(LABEL));
    row.addEventListener("click", (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      isOpen ? close() : open();
    });
    anchor.template.insertAdjacentElement("afterend", row);

    if (navObserver) navObserver.disconnect();
    navObserver = new MutationObserver(() => {
      if (row && !row.isConnected) {
        row = null;
        if (isOpen) close();
        mountRow();
      }
    });
    navObserver.observe(anchor.container, { childList: true });
    return true;
  }

  function markActive(on) {
    if (!row) return;
    row.setAttribute("data-zds-active", on ? "1" : "0");
    row.setAttribute("aria-expanded", on ? "true" : "false");
  }

  function place() {
    if (!host) return;
    const aside = document.querySelector("aside");
    host.style.left = `${aside ? Math.round(aside.getBoundingClientRect().right) : 0}px`;
    host.style.top = "0px";
    host.style.right = "0px";
    host.style.bottom = "0px";
  }

  // ---------------------------------------------------------- lockup art

  function makeLockup(brand) {
    const payload = ctx.getPayload();
    const art = (payload.brandArt && payload.brandArt[brand]) || {};
    const wrap = h("span", "brand-lockup");
    const m = h("span", "bl-m");
    const w = h("span", "bl-w");
    if (brand === "deepseek") {
      m.style.width = "26px"; m.style.height = "19px";
      w.style.width = "78px"; w.style.height = "19.5px";
      m.style.backgroundColor = "#4d6bfe"; w.style.backgroundColor = "#4d6bfe";
    } else {
      m.style.width = "20px"; m.style.height = "20px";
      w.style.width = `${(20 * 512.22) / 121.54}px`; w.style.height = "20px";
      m.style.backgroundColor = "#d97757"; w.style.backgroundColor = "var(--zds-ink)";
    }
    if (art.mark) {
      m.style.webkitMaskImage = `url("${art.mark}")`;
      m.style.maskImage = `url("${art.mark}")`;
    }
    if (art.word) {
      w.style.webkitMaskImage = `url("${art.word}")`;
      w.style.maskImage = `url("${art.word}")`;
    }
    wrap.append(m, w);
    return wrap;
  }

  // ----------------------------------------------------------- 通用 tab

  function renderGeneral(view) {
    const state = ctx.getState();
    const sec = makeSec(groupHeading("基础与通知"));

    const cardsGrid = h("div", "brand-grid");
    for (const b of [
      { id: "deepseek", name: "DeepSeek" },
      { id: "claude", name: "Claude" },
    ]) {
      cardsGrid.appendChild(
        makeCard(state.brand === b.id, () => {
          ctx.setState({ brand: b.id });
          renderView();
        }, makeLockup(b.id))
      ).classList.add("brand-card");
    }
    sec.appendChild(makeRow("brand", "主题风格", "切换品牌标识与默认配色色系。", cardsGrid, { block: true }));

    if (state.paletteColors !== "brand") {
      const curLabel = (ctx.getPayload().cardList || []).find((c) => c.key === state.paletteColors)?.label || state.paletteColors;
      const followBtn = h("button", "text-btn", "改为跟随品牌");
      followBtn.type = "button";
      followBtn.addEventListener("click", () => {
        ctx.setState({ paletteColors: "brand" });
        renderView();
      });
      sec.appendChild(h("div", "notice-bar", h("span", "", `当前配色固定为「${curLabel}」，没有跟随品牌切换。`), followBtn));
    }

    const nameInput = h("input", "name-input");
    nameInput.type = "text";
    nameInput.maxLength = 24;
    nameInput.placeholder = "自动获取";
    nameInput.value = state.username || "";
    nameInput.addEventListener("change", () => {
      ctx.setState({ username: nameInput.value.trim().slice(0, 24) });
    });
    sec.appendChild(makeRow("username", "用户名", "显示在首页欢迎语。", nameInput));

    const pctWrap = h("div", "pct-wrap");
    const range = h("input");
    range.type = "range";
    range.min = "85";
    range.max = "120";
    range.step = "1";
    range.value = String(state.interfaceFontSize || 100);
    const valSpan = h("span", "value", `${range.value}%`);
    range.addEventListener("input", () => {
      valSpan.textContent = `${range.value}%`;
      ctx.setState({ interfaceFontSize: Number(range.value) });
    });
    const resetBtn = h("button", "text-btn", "复位");
    resetBtn.type = "button";
    resetBtn.addEventListener("click", () => {
      range.value = "100";
      valSpan.textContent = "100%";
      ctx.setState({ interfaceFontSize: 100 });
    });
    pctWrap.append(range, valSpan, resetBtn);
    sec.appendChild(makeRow("interfaceFontSize", "界面字号", "独立于页面缩放调整侧栏、输入区与设置文字大小。", pctWrap));

    sec.appendChild(groupHeading("用量与计费"));
    sec.appendChild(
      makeRow(
        "tokenUnit",
        "Token 单位",
        "首页用量面板中 Token 总量的显示格式。",
        makeSeg(
          [
            { value: "compact", label: "1.0M tok" },
            { value: "exact", label: "1,000,000 tok" },
          ],
          state.tokenUnit || "compact",
          (v) => { ctx.setState({ tokenUnit: v }); renderView(); }
        )
      )
    );
    view.appendChild(sec);
  }

  // --------------------------------------------------------- 外观 tab

  function homeMockHtml(id) {
    if (id === "off") {
      return `<div class="mock"><div class="mock-row-center"><div class="mock-greet">晚上好，Ada</div><div class="mock-mini-bar"><i></i><em></em></div></div></div>`;
    }
    if (id === "classic") {
      return `<div class="mock"><div class="mock-row-center"><div class="mock-greet mock-greet-strong"><img class="zds-mock-mark" alt="">晚上好，Ada</div></div><div class="mock-bottom"><div class="mock-mini-bar mock-bar-wide"><i></i><em></em></div></div></div>`;
    }
    const heat = Array.from({ length: 24 })
      .map((_, i) => `<i data-mheat="${[24, 44, 64, 82, 100][i % 5]}"></i>`)
      .join("");
    return `<div class="mock"><div class="mock-studio-inner"><div class="mock-greet mock-greet-strong"><img class="zds-mock-mark" alt="">接下来做什么，Ada?</div><div class="mock-panel"><div class="mock-panel-head"><b></b><b></b></div><div class="mock-stats">${"<i></i>".repeat(6)}</div><div class="mock-heat">${heat}</div></div></div><div class="mock-bottom"><div class="mock-mini-bar mock-bar-full"><i></i><em></em></div></div></div>`;
  }

  function renderAppearance(view) {
    const state = ctx.getState();
    const payload = ctx.getPayload();

    const secBrand = makeSec();
    secBrand.appendChild(makeRow("sidebarBrand", "品牌标志", "在 ZCode 侧栏顶部显示当前品牌的星号与字标。", makeSwitch(state.sidebarBrand !== false, (on) => { ctx.setState({ sidebarBrand: on }); renderView(); })));

    if (state.sidebarBrand !== false) {
      const b = state.brand === "deepseek" ? "deepseek" : "claude";
      const switchLabel = h("span", "mini-tag", `点击切换为 ${b === "deepseek" ? "Claude" : "DeepSeek"}`);
      const card = makeCard(true, () => {
        ctx.setState({ brand: b === "deepseek" ? "claude" : "deepseek" });
        renderView();
      }, makeLockup(b), h("span", "pcard-label", b === "deepseek" ? "DeepSeek" : "Claude"), h("span", "pcard-actions", switchLabel));
      const wrap = h("div", "brand-grid", card);
      secBrand.appendChild(makeRow("brandCard", "", "", wrap, { block: true, sub: true }));
      secBrand.appendChild(
        makeRow(
          "brandInk",
          "标志颜色",
          "品牌标志在侧栏里使用的墨色。",
          makeSeg(
            [
              { value: "original", label: "标志原色" },
              { value: "accent", label: "强调色" },
              { value: "text", label: "文字色" },
            ],
            state.brandInk || "original",
            (v) => { ctx.setState({ brandInk: v }); renderView(); }
          ),
          { sub: true }
        )
      );
    }
    view.appendChild(secBrand);

    const tfSeg = makeSeg(
      [
        { value: "claude", label: "Claude" },
        { value: "system", label: "系统无衬线" },
        { value: "host", label: "默认字体" },
      ],
      state.typeface || "claude",
      (v) => { ctx.setState({ typeface: v }); renderView(); }
    );
    const tfGrid = h("div", "tf-grid");
    const roleInfo = ctx.fontRoleInfo();
    for (const r of [
      { id: "prose", title: "正文字体" },
      { id: "ui", title: "界面字体" },
      { id: "code", title: "代码字体" },
    ]) {
      const info = roleInfo[r.id] || { label: "—", css: "inherit" };
      const sample = h("div", "tf-sample", h("div", "tf-title", "DeepSeek"), h("div", "tf-sub", "探索未至之境"));
      sample.style.fontFamily = info.css;
      const meta = h("div", "tf-meta", h("div", "tf-role", r.title), h("div", "tf-family", info.label));
      const tc = makeCard(false, () => { ctx.cycleFontRole(r.id); renderView(); }, sample, meta);
      tc.classList.add("tf-card");
      tfGrid.appendChild(tc);
    }
    view.appendChild(makeSec(makeRow("typeface", "字体", "点击角色卡可切换该角色的字体族；代码块始终使用等宽字体。", tfGrid, { block: true, aside: tfSeg })));

    const homeGrid = h("div", "p-cards");
    for (const item of [
      { id: "off", label: "关闭" },
      { id: "classic", label: "对话" },
      { id: "studio", label: "编程" },
    ]) {
      const card = makeCard(state.homeLayout === item.id, () => {
        ctx.setState({ homeLayout: item.id });
        renderView();
      });
      card.innerHTML = homeMockHtml(item.id);
      card.appendChild(h("span", "pcard-label", item.label));
      homeGrid.appendChild(card);
    }
    for (const img of homeGrid.querySelectorAll(".zds-mock-mark")) img.src = payload.markSvg || "";
    for (const cell of homeGrid.querySelectorAll("[data-mheat]")) cell.style.setProperty("--mheat", `${cell.dataset.mheat}%`);
    const secHome = makeSec(makeRow("homeLayout", "首页版面", "切换新会话页版面；「关闭」时保留默认首页。", homeGrid, { block: true }));

    const scopeDisabled = state.homeLayout !== "studio";
    secHome.appendChild(
      makeRow(
        "homeSessionScope",
        "首页统计范围",
        scopeDisabled ? "仅编程首页提供用量统计。" : "选择首页用量统计包含的主会话；子代理不会计入会话数。",
        makeSeg(
          [
            { value: "all", label: "全部记录" },
            { value: "workspace", label: "当前工作区" },
          ],
          state.homeSessionScope || "all",
          (v) => { ctx.setState({ homeSessionScope: v }); renderView(); },
          scopeDisabled
        ),
        { sub: true, disabled: scopeDisabled }
      )
    );
    view.appendChild(secHome);

    view.appendChild(
      makeSec(
        makeRow("homeRipple", "水波纹字符背景", "新会话页的背景换成会荡开水波的数字与字母。点击背景荡开涟漪。", makeSwitch(Boolean(state.homeRipple), (on) => {
          ctx.setState({ homeRipple: on });
          renderView();
        }), { experimental: true })
      )
    );

    const mascotSw = makeSwitch(state.mascot !== false, (on) => { ctx.setState({ mascot: on }); renderView(); });
    const mascotBody = h("div");
    if (state.mascot !== false) {
      const mGrid = h("div", "p-cards");
      const resolved = ctx.resolveMascotId();
      const following = state.mascotId === "brand";
      for (const c of [
        { id: "crab", label: "Clawd" },
        { id: "deepy", label: "Deepy" },
        { id: "whalegirl", label: "鲸娘" },
      ]) {
        const isSel = resolved === c.id;
        const stage = h("div", "mascot-stage");
        if (c.id === "deepy") {
          const im = h("img", "deepy");
          im.src = payload.mascot?.idle || "";
          stage.appendChild(im);
        } else {
          stage.appendChild(document.createElement("canvas"));
        }
        const actions = h("span", "pcard-actions");
        if (isSel && following) actions.appendChild(h("span", "mini-tag", "跟随主题显示"));
        else if (isSel) {
          const fb = h("button", "mini-btn", "恢复跟随主题");
          fb.type = "button";
          fb.dataset.action = "follow";
          fb.addEventListener("click", (ev) => {
            ev.stopPropagation();
            ctx.setState({ mascotId: "brand" });
            renderView();
          });
          actions.appendChild(fb);
        }
        const card = makeCard(isSel, () => {
          ctx.setState({ mascotId: c.id });
          renderView();
        }, stage, h("span", "pcard-label", c.label), actions);
        card.dataset.mascotCard = c.id;
        mGrid.appendChild(card);
      }
      mascotBody.appendChild(mGrid);
      startMascotPreviews(mGrid);
    }
    const secMascot = makeSec(makeRow("mascot", "吉祥物", "站在输入框上沿的像素小伙伴。", mascotBody, { block: true, aside: mascotSw }));
    secMascot.appendChild(
      makeRow(
        "mascotScope",
        "出现位置",
        "",
        makeSeg(
          [
            { value: "home", label: "首页" },
            { value: "all", label: "首页与对话" },
          ],
          state.mascotScope || "all",
          (v) => { ctx.setState({ mascotScope: v }); renderView(); },
          state.mascot === false
        ),
        { sub: true, disabled: state.mascot === false }
      )
    );
    secMascot.appendChild(
      makeRow(
        "mascotBubble",
        "悬停气泡",
        "鼠标或笔悬停在吉祥物上 250ms 时弹出气泡（显示本机今日 Token 与角色状态）；按下或移开立即收起。",
        makeSwitch(state.mascotBubble !== false, (on) => { ctx.setState({ mascotBubble: on }); renderView(); }, state.mascot === false),
        { sub: true, disabled: state.mascot === false }
      )
    );
    view.appendChild(secMascot);

    const palSwitch = makeSwitch(state.skinPalette !== false, (on) => { ctx.setState({ skinPalette: on }); renderView(); });
    const palBody = h("div");
    if (state.skinPalette !== false) {
      const palGrid = h("div", "p-cards");
      const effective = ctx.effectiveCard();
      const following = state.paletteColors === "brand";
      for (const c of payload.cardList || []) {
        const isSel = effective === c.key;
        const discs = h("span", "discs", h("span", "disc d1"), h("span", "disc d2"), h("span", "disc d3"), h("span", "disc d4"));
        const actions = h("span", "pcard-actions");
        if (isSel && following) actions.appendChild(h("span", "mini-tag", "随品牌使用中"));
        else if (isSel) {
          const fb = h("button", "mini-btn", "恢复跟随品牌");
          fb.type = "button";
          fb.dataset.action = "follow";
          fb.addEventListener("click", (ev) => {
            ev.stopPropagation();
            ctx.setState({ paletteColors: "brand" });
            renderView();
          });
          actions.appendChild(fb);
        }
        const card = makeCard(isSel, () => {
          ctx.setState({ paletteColors: c.key });
          renderView();
        }, discs, h("span", "sw-name", c.label), actions);
        card.style.alignItems = "flex-start";
        card.dataset.palCard = c.key;
        palGrid.appendChild(card);
      }
      palBody.appendChild(palGrid);
      for (const card of palBody.querySelectorAll("[data-pal-card]")) {
        const t = (payload.swatches && payload.swatches[card.dataset.palCard]) || {};
        const cs = ["canvas", "sidebar", "accent", "ink"];
        card.querySelectorAll(".disc").forEach((d, i) => {
          if (t[cs[i]]) d.style.background = t[cs[i]];
        });
      }
    }
    const secPal = makeSec(makeRow("palette", "主题配色", "选择默认跟随品牌的色卡，或固定某一张色卡。", palBody, { block: true, aside: palSwitch }));
    secPal.appendChild(
      makeRow(
        "markdownPalette",
        "Markdown 分层配色",
        "用当前方案的颜色区分 Agent 回复中的标题、加粗文字和引用。",
        makeSwitch(Boolean(state.markdownPalette), (on) => { ctx.setState({ markdownPalette: on }); renderView(); }, state.skinPalette === false),
        { sub: true, disabled: state.skinPalette === false }
      )
    );
    view.appendChild(secPal);
  }

  function startMascotPreviews(grid) {
    const payload = ctx.getPayload();
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches && !ctx.getState().motionFull;
    const players = [];
    for (const card of grid.querySelectorAll("[data-mascot-card]")) {
      const cv = card.querySelector("canvas");
      if (!cv) continue;
      const id = card.dataset.mascotCard;
      if (id === "crab") {
        const p = zdsCreateSpritePlayer(cv, {
          cellPx: 2,
          frameMs: payload.crabFrameMs || 80,
          inkColor: () => (getComputedStyle(document.documentElement).getPropertyValue("--zds-ink-3") || "#91888a").trim(),
        });
        if (reduced) p.stillKey("idle", payload.crabSheets.idle, payload.crabSources.idle);
        else p.playKey("idle", payload.crabSheets.idle, payload.crabSources.idle, true);
        players.push(p);
      } else if (id === "whalegirl") {
        const p = zdsCreateSpritePlayer(cv, { cellPx: 1, frameMs: payload.wgFrameMs || 100, inkColor: () => "#91888a" });
        if (reduced) p.stillKey("idle", payload.wgSheets.idle, payload.wgSources.idle);
        else p.playKey("idle", payload.wgSheets.idle, payload.wgSources.idle, true);
        players.push(p);
      }
    }
    cleanups.push(() => players.forEach((p) => p.stop()));
  }

  // --------------------------------------------------------- 对话 tab

  function renderConversation(view) {
    const state = ctx.getState();
    const sec = makeSec();
    sec.appendChild(
      makeRow(
        "answerAnchor",
        "回答首行定位",
        "回答生成时将首行对齐至对话区顶部。",
        makeSwitch(Boolean(state.answerAnchor), (on) => { ctx.setState({ answerAnchor: on }); renderView(); })
      )
    );
    sec.appendChild(
      makeRow("turnNav", "消息导航", "在对话页边显示每轮对话的跳转刻度，点击刻度跳到对应轮次。", makeSwitch(state.turnNav !== false, (on) => { ctx.setState({ turnNav: on }); renderView(); }))
    );
    sec.appendChild(
      makeRow(
        "turnNavPosition",
        "消息导航位置",
        "",
        makeSeg(
          [
            { value: "left-top", label: "左上角" },
            { value: "left-center", label: "左侧居中" },
            { value: "right-center", label: "右侧居中" },
          ],
          state.turnNavPosition || "left-top",
          (v) => { ctx.setState({ turnNavPosition: v }); renderView(); },
          state.turnNav === false
        ),
        { sub: true, disabled: state.turnNav === false }
      )
    );
    view.appendChild(sec);
  }

  // ---------------------------------------------------------- 输入 tab

  function renderComposer(view) {
    const state = ctx.getState();
    const sec = makeSec(groupHeading("输入框与模型"));
    sec.appendChild(
      makeRow(
        "composerScope",
        "重绘输入框",
        "",
        makeSeg(
          [
            { value: "off", label: "关闭" },
            { value: "hero", label: "仅首页" },
            { value: "conversation", label: "仅对话" },
            { value: "all", label: "全部" },
          ],
          state.composerScope || "all",
          (v) => { ctx.setState({ composerScope: v }); renderView(); }
        )
      )
    );
    const gapOff = (state.composerScope || "all") === "off";
    sec.appendChild(
      makeRow(
        "composerBottomGap",
        "底部间距",
        gapOff ? "开启「重绘输入框」后可调整底部间距。" : "",
        makeSeg(
          [
            { value: "compact", label: "紧凑" },
            { value: "theme", label: "默认" },
            { value: "roomy", label: "宽松" },
          ],
          state.composerBottomGap || "theme",
          (v) => { ctx.setState({ composerBottomGap: v }); renderView(); },
          gapOff
        ),
        { sub: true, disabled: gapOff }
      )
    );
    view.appendChild(sec);
  }

  // ---------------------------------------------------------- 侧栏 tab

  function renderSidebar(view) {
    const state = ctx.getState();
    view.appendChild(
      makeSec(
        makeRow(
          "sidebarLayout",
          "左侧栏布局",
          "调整左侧栏导航与任务行的行高节奏。",
          makeSeg(
            [
              { value: "relaxed", label: "宽松" },
              { value: "compact", label: "紧凑" },
            ],
            state.sidebarLayout || "relaxed",
            (v) => { ctx.setState({ sidebarLayout: v }); renderView(); }
          )
        )
      )
    );
  }

  // ---------------------------------------------------------- 动效 tab

  function renderMotion(view) {
    const state = ctx.getState();

    const mode = state.motionFull ? "full" : state.motion ? "system" : "reduced";
    view.appendChild(
      makeSec(
        makeRow(
          "motion",
          "动画效果",
          "宿主界面动效只做颜色与透明度过渡，不影响弹层定位。",
          makeSeg(
            [
              { value: "system", label: "随系统" },
              { value: "reduced", label: "减弱" },
              { value: "full", label: "总是" },
            ],
            mode,
            (v) => {
              ctx.setState(v === "full" ? { motion: true, motionFull: true } : v === "system" ? { motion: true, motionFull: false } : { motion: false, motionFull: false });
              renderView();
            }
          )
        )
      )
    );

    const revealGrid = h("div", "p-cards");
    revealGrid.dataset.cols = "2";
    for (const opt of [{ v: "on", l: "淡入", fade: true }, { v: "off", l: "直接出现", fade: false }]) {
      const active = (state.chatReveal !== false) === (opt.v === "on");
      const card = makeCard(active, () => { ctx.setState({ chatReveal: opt.v === "on" }); renderView(); });
      if (!opt.fade) card.classList.add("reveal-card-plain");
      const sample = h("div", "sample-box", h("span", "reveal-sample", ...Array.from("新到的字先淡后实").map((ch) => h("span", "reveal-piece", ch))));
      card.append(sample, h("span", "pcard-label", opt.l));
      revealGrid.appendChild(card);
    }
    view.appendChild(makeSec(makeRow("chatReveal", "新文字淡入", "", revealGrid, { block: true })));

    const caretGrid = h("div", "p-cards");
    caretGrid.dataset.cols = "2";
    const cPieces = Array.from("Hello World!");
    for (const opt of [{ v: "typing", l: "跟随滑动" }, { v: "off", l: "直接跳到" }]) {
      const active = (state.caretMotion || "typing") === opt.v;
      const card = makeCard(active, () => { ctx.setState({ caretMotion: opt.v }); renderView(); });
      const sampleBox = document.createElement("div");
      sampleBox.className = "sample-box";
      sampleBox.innerHTML = `<span class="caret-sample"><span class="caret-sample-text" ${opt.v === "typing" ? 'data-measure="1"' : ""}>${cPieces
        .map((p) => `<span class="caret-piece">${p === " " ? "&nbsp;" : p}</span>`)
        .join("")}</span><span class="caret-bar ${opt.v === "typing" ? "caret-glide" : "caret-jump"}"></span></span>`;
      card.append(sampleBox, h("span", "pcard-label", opt.l));
      caretGrid.appendChild(card);
    }
    view.appendChild(makeSec(makeRow("caretMotion", "光标动画", "", caretGrid, { block: true })));

    startInputPreviews(revealGrid, caretGrid);

    const ogGrid = h("div", "p-cards");
    for (const opt of [
      { v: "breathe", l: "灰色呼吸" },
      { v: "ring", l: "转圈" },
      { v: "shimmer", l: "扫光" },
    ]) {
      const sample = h("div", "og-sample", h("span", "og-title", "后台对话示例"), h("span", "og-dot"));
      sample.firstChild.setAttribute("data-look", opt.v);
      sample.lastChild.setAttribute("data-look", opt.v);
      ogGrid.appendChild(makeCard(state.ongoingIndicator === opt.v || (!state.ongoingIndicator && opt.v === "breathe"), () => {
        ctx.setState({ ongoingIndicator: opt.v });
        renderView();
      }, sample, h("span", "pcard-label", opt.l)));
    }
    const secOg = makeSec(makeRow("ongoingIndicator", "进行中对话的动效", "作用于 ZCode 侧栏正在运行任务的状态标记。", ogGrid, { block: true }));
    secOg.appendChild(
      makeRow(
        "ongoingIndicatorSide",
        "标记位置",
        "",
        makeSeg(
          [
            { value: "left", label: "左侧" },
            { value: "right", label: "右侧" },
          ],
          state.ongoingIndicatorSide || "left",
          (v) => { ctx.setState({ ongoingIndicatorSide: v }); renderView(); }
        ),
        { sub: true }
      )
    );
    view.appendChild(secOg);

    const bottom = makeSec(groupHeading("关于"));
    const resetBtn = h("button", "text-btn", "复位");
    resetBtn.type = "button";
    resetBtn.addEventListener("click", () => {
      ctx.setState({
        card: "claude",
        brand: "claude",
        paletteColors: "brand",
        skinPalette: true,
        mascot: true,
        mascotId: "brand",
        mascotScope: "all",
        mascotBubble: true,
        typeface: "claude",
        fontRoles: {},
        homeLayout: "studio",
        homeRipple: false,
        caretMotion: "typing",
        chatReveal: true,
        motion: true,
        motionFull: false,
        markdownPalette: false,
        ongoingIndicator: "breathe",
        ongoingIndicatorSide: "left",
        composerScope: "all",
        composerBottomGap: "theme",
        sidebarLayout: "relaxed",
        sidebarBrand: true,
        brandInk: "original",
        tokenUnit: "compact",
        interfaceFontSize: 100,
        turnNav: true,
        turnNavPosition: "left-top",
      });
      renderView();
    });
    bottom.appendChild(makeRow("reset", "复位", "恢复到上游默认偏好（Claude 品牌、跟随品牌色卡与吉祥物、编程首页）。", resetBtn));

    const detachBtn = h("button", "text-btn", "撤回");
    detachBtn.type = "button";
    detachBtn.addEventListener("click", () => {
      close();
      ctx.detachSkin();
    });
    bottom.appendChild(makeRow("detach", "撤回皮肤", "移除皮肤并恢复 ZCode 原生外观（可稍后重新注入）。", detachBtn));
    view.appendChild(bottom);
  }

  function startInputPreviews(revealWrap, caretWrap) {
    const lineEl = caretWrap.querySelector('[data-measure="1"]');
    let edges = [0];
    const measure = () => {
      if (!lineEl || !lineEl.isConnected) return;
      const left = lineEl.getBoundingClientRect().left;
      edges = [0, ...Array.from(lineEl.children, (el) => el.getBoundingClientRect().right - left)];
    };
    measure();
    setTimeout(measure, 200);
    const cPieces = Array.from("Hello World!");
    const period = 4000;
    const gap = Math.max(40, Math.round(period * 0.5 / cPieces.length));
    const steps = cPieces.length + Math.max(0, Math.round((period - period * 0.5) / gap));
    let tickIdx = 0;
    const t1 = setInterval(() => {
      if (tickIdx % steps === 0) measure();
      const shown = Math.min(cPieces.length, tickIdx % steps);
      tickIdx++;
      for (const pl of caretWrap.querySelectorAll(".caret-sample-text")) {
        Array.from(pl.children).forEach((p, i) => {
          if (i < shown) p.setAttribute("data-in", "");
          else p.removeAttribute("data-in");
        });
      }
      for (const bar of caretWrap.querySelectorAll(".caret-bar")) {
        if (shown < cPieces.length) bar.setAttribute("data-typing", "");
        else bar.removeAttribute("data-typing");
      }
      if (shadow) {
        const pageEl = shadow.querySelector(".page");
        if (pageEl) pageEl.style.setProperty("--zds-caret-x", `${(edges[shown] || 0) + 6}px`);
      }
    }, gap);

    const rPieces = Array.from("新到的字先淡后实");
    const rGap = Math.max(40, Math.round(period * 0.45 / rPieces.length));
    const rSteps = rPieces.length + Math.max(0, Math.round((period - period * 0.45) / rGap));
    let rTick = 0;
    const t2 = setInterval(() => {
      const shown = Math.min(rPieces.length, rTick % rSteps);
      rTick++;
      for (const sample of revealWrap.querySelectorAll(".reveal-sample")) {
        Array.from(sample.children).forEach((p, i) => {
          if (i < shown) p.setAttribute("data-in", "");
          else p.removeAttribute("data-in");
        });
      }
    }, rGap);

    cleanups.push(() => {
      clearInterval(t1);
      clearInterval(t2);
    });
  }

  // ----------------------------------------------------------- assembly

  function moveGlide() {
    if (!stripEl || !glideEl) return;
    const active = stripEl.querySelector('button[data-active="1"]');
    if (!active) return;
    glideEl.style.width = `${active.offsetWidth}px`;
    glideEl.style.transform = `translateX(${active.offsetLeft - 3}px)`;
  }

  function renderView() {
    if (!shadow) return;
    cleanupPreviews();
    bodyEl.innerHTML = "";
    const view = document.createElement("div");
    bodyEl.appendChild(view);
    for (const b of stripEl.querySelectorAll("button")) b.dataset.active = b.dataset.tab === activeTab ? "1" : "0";
    if (activeTab === "general") renderGeneral(view);
    else if (activeTab === "appearance") renderAppearance(view);
    else if (activeTab === "conversation") renderConversation(view);
    else if (activeTab === "composer") renderComposer(view);
    else if (activeTab === "sidebar") renderSidebar(view);
    else renderMotion(view);
    moveGlide();
    requestAnimationFrame(moveGlide);
  }

  function build() {
    if (host) return;
    const payload = ctx.getPayload();
    host = document.createElement("div");
    host.id = "zds-page-host";
    host.setAttribute("data-zds-skin-ui", "1");
    shadow = host.attachShadow({ mode: "open" });
    const style = document.createElement("style");
    style.textContent = payload.panelCss || "";

    const page = h("div", "page");
    const header = h("header");
    const back = h("button", "back", "←");
    back.type = "button";
    back.setAttribute("aria-label", "返回");
    back.addEventListener("click", close);
    header.append(back, h("h1", "", LABEL), h("span", "tag", "dsh-claude-style 的 ZCode 适配"));

    stripEl = h("div", "seg-strip");
    stripEl.setAttribute("role", "tablist");
    glideEl = h("i", "seg-glide");
    stripEl.appendChild(glideEl);
    for (const [id, label] of TABS) {
      const b = h("button", "", label);
      b.type = "button";
      b.dataset.tab = id;
      b.setAttribute("role", "tab");
      b.addEventListener("click", () => {
        if (activeTab === id) return;
        activeTab = id;
        renderView();
      });
      stripEl.appendChild(b);
    }
    bodyEl = h("div", "body");
    page.append(header, stripEl, bodyEl);
    shadow.append(style, page);
  }

  function open() {
    if (!host) build();
    if (!host.isConnected) document.documentElement.appendChild(host);
    place();
    isOpen = true;
    markActive(true);
    renderView();
    window.addEventListener("resize", place, { passive: true });
    document.addEventListener("keydown", onKey, true);
  }

  function close() {
    isOpen = false;
    markActive(false);
    cleanupPreviews();
    document.removeEventListener("keydown", onKey, true);
    if (host) host.remove();
    window.removeEventListener("resize", place);
  }

  function onKey(ev) {
    if (ev.key === "Escape" && isOpen) {
      ev.stopPropagation();
      close();
    }
  }

  return {
    start() {
      mountRow();
    },
    ensureRow() {
      if (!row || !row.isConnected) mountRow();
    },
    stop() {
      close();
      if (navObserver) navObserver.disconnect();
      navObserver = null;
      if (row) row.remove();
      row = null;
      if (host) host.remove();
      host = null;
      shadow = null;
    },
    sync() {
      if (!isOpen || !shadow) return;
      const eff = ctx.effectiveCard();
      for (const card of shadow.querySelectorAll("[data-pal-card]")) card.dataset.active = card.dataset.palCard === eff ? "1" : "0";
    },
    refresh() {
      if (row && !row.isConnected) mountRow();
      if (isOpen) {
        close();
        open();
      }
    },
    get isOpen() {
      return isOpen;
    },
  };
}
