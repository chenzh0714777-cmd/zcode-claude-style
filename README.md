# zcode-claude-style

把 [Nwflower/dsh-claude-style](https://github.com/Nwflower/dsh-claude-style) 的设计令牌与交互体验移植到 **ZCode 桌面客户端**的第三方主题插件（CDP 注入，不修改 `app.asar` 或任何安装文件）。

> **非官方社区作品**：与 Anthropic、Z.ai（ZCode）、DeepSeek 均无关联或背书。`dsh-claude-style` 原始仓库面向 DeepSeek Harness，本项目把它的外观系统适配到了 ZCode 桌面端。

这是一个完整的 ZCode 插件包（含 Skill、`/claude-style` 命令和常驻 MCP host），也可以只用 CLI 驱动。

## 预览

> 截图中首页问候名使用示例名 `Ada`，其余界面均为实际运行画面（左侧侧栏已裁掉，不包含个人会话信息）。

| 编程首页（studio）：问候 + 真实用量面板 + 热力图 | 悬停像素气泡（今日 Token 与角色状态） |
| --- | --- |
| ![编程首页与用量面板](docs/screenshots/home-studio.png) | ![悬停像素气泡](docs/screenshots/mascot-bubble.png) |

| 外观设置页（六标签分段控件） | 吉祥物三角色、悬停气泡开关与配色卡 |
| --- | --- |
| ![外观设置页](docs/screenshots/settings-appearance.png) | ![吉祥物与配色卡](docs/screenshots/settings-mascot.png) |

## 特性

### 1. 配色卡与品牌模型（按上游源码模型）
- **6 套预设色卡**：`claude`（暖色编辑风，默认）、`deepseek`（蓝）、`parchment`（羊皮纸）、`forest`（森林）、`dusk`（暮色）、`rose`（蔷薇）。
  - `claude` / `deepseek` 使用上游生成表的字面值；其余 4 套以五种子（accent / canvas / text / code / link）经 **OKLCH 色阶阶梯**推导。
- **品牌 `brand`（Claude / DeepSeek）与色卡 `paletteColors` 分开**：
  - 色卡默认 **跟随品牌**（`paletteColors: 'brand'`）；点选某张色卡即固定配色，界面提供「恢复跟随品牌」。
  - 主题配色总开关支持切回 ZCode 原生配色（host palette yield）。
- **令牌映射**：90+ 个 ZCode Tailwind v4 `--color-*`、中性色阶（neutral/zinc/gray/slate）、`--tw-prose-*`、context / trajectory 分类色与终端色。明暗模式自动跟随 ZCode 自身主题。

### 2. 外观设置页（与上游 `SETTINGS_TABS` 一致）
侧栏「Claude 风格」打开设置页，顶部是带滑动高亮的分段控件，六个标签与上游顺序一致：**通用 / 外观 / 对话 / 输入 / 侧栏 / 动效**。行结构沿用上游 `block / aside / sub` 规范。只暴露能在 ZCode 上真实生效的选项。

- **通用**：主题风格品牌卡（Claude / DeepSeek 字标）、用户名（首页问候用）、界面字号滑块（调 ZCode `--ui-font-size`）、Token 单位格式。
- **外观**：品牌标志开关与侧栏字标锁入（SVG 蒙版着色，可切换原色/强调色/文字色）、三张字体角色预览卡（正文/界面/代码，样例 `DeepSeek` · `探索未至之境`，点击切换字体族）、首页版面三预览卡（关闭/对话/编程）、首页统计范围（全部记录/当前工作区）、水波纹字符背景开关、吉祥物三角色实时预览卡与出现位置、主题配色 6 卡（圆盘色样 + 跟随品牌状态）与 Markdown 分层配色。
- **对话**：回答首行定位、消息导航轨道及位置（左上角/左侧居中/右侧居中）。
- **输入**：重绘输入框范围（关闭/仅首页/仅对话/全部）、底部间距（紧凑/默认/宽松）。
- **侧栏**：左侧栏布局（宽松/紧凑，仅作用文字行，不拉伸图标按钮）。
- **动效**：动画效果三档（随系统/减弱/总是）、新文字淡入预览卡、光标动画预览卡、进行中对话的动效（灰色呼吸/转圈/扫光 + 标记位置左侧/右侧）。

### 3. 首页版面（新会话草稿页）
- `off`：完全保留 ZCode 默认首页。
- `classic`（对话）：居中品牌星号 + 按时段问候语。
- `studio`（编程，默认）：Claude 星号 + `What's up next, <用户名>?` + 480px 用量面板，问候与面板在顶部、输入框贴底：
  - `概览 / 模型` 两个标签，`全部 / 30 天 / 7 天` 范围切换；
  - 6 格统计（会话数、消息数、Token 总量、活跃天数、高峰时段、最常用模型）；
  - 26 周蓝色热力图（上游 `HOME_HEAT_RAMP` 蓝色比例混合）与日期 token 悬停提示；
  - 《神曲》式趣味比例尺（内置上游全部 65 本书 token 数与中文书名）；
  - 数据来自**只读**本机 ZCode SQLite 数据库（`model_usage` / `message` / `session` 表）。
- **水波纹字符背景**：首页背景字符云（10px 等宽字符、30% 数字、漂移云团遮挡），点击背景荡开涟漪、蓝色波前、余波衰减；默认关闭，可在设置开启。

### 4. 三角色吉祥物与交互反馈
- 三个角色：**Clawd 像素螃蟹**、**Deepy 鲸鱼**（GIF）、**鲸娘**（像素精灵）。
- 默认 **跟随主题/品牌**：Claude 品牌 → Clawd 螃蟹，DeepSeek 品牌 → Deepy 鲸鱼；也可固定角色再「恢复跟随主题」。支持「出现位置」选择（仅首页 / 首页与对话）。
- **点击反馈**（照搬上游 `mascot-player.ts` 规则）：
  - 点左半边 → `poke-left`（Deepy 为 `react-left`）；点右半边 → `poke-right`（`react-right`）；
  - 间隔 ≤450ms 连点 4 下 → `tickle`（`react-double`）；
  - 按住移动超过 4px → 拎起循环播放 `drag`（`react-drag`），松手回到正常状态；睡着时第一次触碰播 `waking`。
- **悬停像素气泡（带独立开关）**：鼠标/笔悬停 250ms 弹出像素气泡（默认开启，可在「外观 → 吉祥物 → 悬停气泡」关闭）。上游气泡显示 DSH 账户余额/费用，这里显示真实本机当日 Token 用量和角色状态，**不编造余额**。

### 5. 输入与文字动效
- **光标动画**：在 composer 输入框内画 2px 光标条，以 80ms 过渡跟随光标位置滑动、移动时点亮；失焦或测量失败自动交还原生光标（绝不出现“看不见光标”）。关闭时完全不接管。
- **新文字淡入**：通过 **CSS Custom Highlight API** 给流式回答的新增字符做 8 档透明度、240ms 曲线 2 的渐显，不修改 DOM 文本节点。

### 6. 弹层安全动效
宿主界面动效**只做透明度与颜色过渡**，绝不对菜单/对话框/浮层做 `transform` 动画，避免覆盖 Radix/Floating UI 的行内 `translate(...)` 定位。

## 安装

### 方式一：作为 ZCode 插件安装（推荐）
仓库根目录带有 `.zcode-plugin/plugin.json` 与 `marketplace.json`，可直接作为 ZCode「个人插件市场」添加：

1. 打开 ZCode → **设置 → 插件市场 → 发现 → +**，填入本仓库的 GitHub 地址。
2. 找到 **`zcode-claude-style`** 点击安装并启用。
3. 插件声明了常驻 MCP host（`src/mcp/server.mjs`），ZCode 启动后会自动拉起它并注入/巡检补注入皮肤；同时提供 Skill（说“换成 Claude 风格”等触发）和 `/claude-style` 命令。

### 方式二：只用 CLI（不装插件）
需要 **Node.js ≥ 20**（首页用量面板的 SQLite 读取推荐 Node ≥ 22.5；低版本没有 `node:sqlite` 时用量面板数字显示为 `—`，其余皮肤功能不受影响），以及带调试端口启动的 ZCode。

```bash
# ZCode 生产版默认不开 CDP：先完全退出 ZCode（含托盘），再带端口启动并注入
node src/cli.mjs launch

# 后续常用命令（ZCode 以 --remote-debugging-port=9222 运行时无需 launch）
node src/cli.mjs status
node src/cli.mjs apply
node src/cli.mjs apply --card deepseek --mascot-id deepy --home-layout studio
node src/cli.mjs apply --no-bubble          # 关闭悬停像素气泡
node src/cli.mjs apply --mascot-id crab --mascot-scope home
node src/cli.mjs shot --out shot.png        # 截取当前 ZCode 窗口查看效果
node src/cli.mjs reset                      # 撤回皮肤，恢复 ZCode 原生外观
```

离线检查：

```bash
node scripts/verify.mjs
```

## 配置与数据位置
- 页面内的外观选择持久化在渲染进程 `localStorage`（键 `zds:state`）。无参 `node src/cli.mjs apply` 保留这些偏好；带显式参数的 `apply` 或 MCP `apply` 会覆盖对应项。
- CLI/常驻进程的配置文件、日志保存在插件数据目录（`${ZCODE_PLUGIN_DATA}`，独立运行时默认 `~/.zcode/cli/plugins/data/zcode-claude-style`）。
- **隐私**：全部处理在本机完成。用量统计仅以只读方式读取本机 `~/.zcode/cli/db/db.sqlite`，不上传、不联网；皮肤运行本身不做任何外部网络请求（仅连接本机 `127.0.0.1` 调试端口）。文档预览图只保留局部界面，不包含你的会话标题或本地文件路径；你也可以用 `shot` 命令自行截图分享。

## 工作原理与已知限制
- 通过 Chrome DevTools Protocol 注入 ZCode 的 Electron 渲染进程，覆盖 CSS 自定义属性并挂载一个小型 DOM 运行时（`window.__zds`）。皮肤随 ZCode 进程存活；装为插件时由常驻 MCP host 在重载/重启后自动补注入。
- 鲸鱼/螃蟹的状态识别基于 DOM 启发式（停止按钮、子代理标记、审批对话框、alert 等），ZCode 大版本改动 DOM 结构后可能需要微调 `src/runtime/client.js` 中的选择器。
- 字体使用 OFL 授权的 Inter / Noto Serif / JetBrains Mono，未打包 Anthropic 未公开分发的私有字体。

## 目录结构
```
.zcode-plugin/plugin.json   ZCode 插件清单（声明 MCP host）
marketplace.json            个人插件市场清单
commands/claude-style.md    /claude-style 命令
skills/claude-style/        Agent 技能说明
assets/                     OFL 字体、角色精灵表/GIF、品牌 SVG
src/
  cli.mjs                   CLI（status/apply/reset/launch/shot/css/watch/list）
  lib/                      CDP 客户端、payload 构建、配置、启动器、本地用量聚合
  theme/                    6 色卡 OKLCH 阶梯、ZCode 令牌映射、动效、面板 CSS、精灵表与书籍表
  runtime/                  注入到页面的运行时模块（主题、吉祥物、光标、淡入、首页、设置页等）
  mcp/server.mjs            常驻 MCP host（stdio JSON-RPC + 巡检）
scripts/verify.mjs          离线自检脚本
LICENSE / NOTICE.md         代码许可与第三方素材归属说明
```

## 许可与致谢
- 本项目的代码以 **MIT** 许可开源；设计令牌、动效曲线、精灵表时间表与交互模型移植自 **[dsh-claude-style](https://github.com/Nwflower/dsh-claude-style)**（感谢 Nwflower 的开源工作，上游为 MIT）。
- 字体使用 **SIL Open Font License 1.1** 开源字体（见 `assets/fonts/OFL.txt`）。
- **非 MIT 美术素材与角色**：Clawd 像素螃蟹是 Anthropic 的角色形象（其美术不受 MIT 覆盖）；Deepy 像素鲸鱼素材来自 calmly-eating-bugs（`@wp3171216237`）绘制并授权随上游发布；Claude 与 DeepSeek 的标志/商标归各自权利人所有。分发时请保留 [NOTICE.md](NOTICE.md) 与 [LICENSE](LICENSE) 中的声明。
