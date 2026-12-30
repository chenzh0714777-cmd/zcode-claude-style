---
description: 给 ZCode 桌面客户端套上 Claude 风格（dsh-claude-style 的 ZCode 适配：色卡 / 首页版面 / 吉祥物 / 光标动画）
argument-hint: "[claude|deepseek|parchment|forest|dusk|rose] [--home-layout off|classic|studio] [--no-mascot] [--no-bubble] [--caret off]"
---

# zcode-claude-style

用户想调整这台机器上 ZCode 桌面客户端的 Claude 风格皮肤。$ARGUMENTS

## 步骤

1. **先看状态**：`node <plugin-root>/src/cli.mjs status`（若未监听调试端口，走 launch 路径）。
2. **注入 / 更新**：`node <plugin-root>/src/cli.mjs apply [参数]`。常用参数：
   - `--card <claude|deepseek|parchment|forest|dusk|rose>`
   - `--home-layout <off|classic|studio>`（关闭 / 对话 / 编程 首页版面）
   - `--mascot-id <brand|crab|deepy|whalegirl>`（吉祥物固定或跟随主题）
   - `--no-bubble`（关闭吉祥物悬停像素气泡；`--bubble` 打开）
   - `--no-mascot --no-fonts --no-serif --no-motion` 或 `--caret off`
3. **apply 报「连不上 CDP」**：提示用户先在托盘完全退出 ZCode（含后台），说明当前窗口会重启，再执行 `node <plugin-root>/src/cli.mjs launch`（带 `--remote-debugging-port=9222` 启动并自动注入）。
4. **想持久在线**：推荐通过 ZCode 插件市场安装启用本插件（自带常驻 MCP host 自动补注入）；临时可用 `node <plugin-root>/src/cli.mjs watch` 前台守望。
5. **侧栏设置页**：侧栏「Claude 风格」可直接可视化切换色卡、首页版面、吉祥物与光标等选项。
6. **撤回**：`node <plugin-root>/src/cli.mjs reset`。

## 不要做的事

- 不要修改 ZCode 安装目录或 `app.asar`。
- 不要替用户重启 ZCode 却不提前说明当前窗口会关闭。
- 不要同时启用其他改 `--color-*` 的 CDP 皮肤插件。
