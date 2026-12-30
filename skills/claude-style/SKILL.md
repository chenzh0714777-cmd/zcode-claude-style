---
name: claude-style
description: 给 ZCode 桌面客户端套用 dsh-claude-style 移植的 Claude 风格皮肤（六套 OKLCH 配色卡、关闭/对话/编程三种首页版面与用量热力图面板、Clawd 螃蟹/Deepy 鲸鱼/鲸娘三角色吉祥物、点击反馈与悬停气泡、输入框光标跟随滑动、新文字淡入、水波纹字符场）。当用户说“换成 Claude 风格”“装 claude 皮肤”“把 ZCode 弄成 Claude Code 的样子”“换回默认外观”“换首页版面”“换吉祥物”“关光标动画”“关悬停气泡”时使用。
---

# zcode-claude-style

把 dsh-claude-style 的设计令牌与外观交互还原到 ZCode 桌面端（本机回环 CDP 注入，不改 app.asar）。

## 工具（优先 MCP）

- `claude_skin_status` — 皮肤是否在线、色卡、明暗、吉祥物当前状态
- `claude_skin_apply` — 常用参数：
  - `card`：固定色卡（claude / deepseek / parchment / forest / dusk / rose）
  - `mascot`：布尔；`mascotId`：brand（跟随品牌）/ crab / deepy / whalegirl；`mascotScope`：home / all
  - `mascotBubble`：布尔（悬停像素气泡开关）
  - `homeLayout`：off / classic / studio；`typeface`：claude / system / host
  - `caretMotion`：typing / off；`chatReveal`：布尔
  - `motion`：布尔，`motionFull`：布尔，`markdownPalette`：布尔，`username`：字符串
- `claude_skin_reset` — 撤回皮肤恢复 ZCode 原生外观
- `claude_skin_launch` / `claude_skin_watch`

## CLI（备用，在插件根目录执行）

`node <plugin-root>/src/cli.mjs status` · `apply` · `apply --no-bubble` · `apply --mascot-id crab` · `reset` · `shot --out <file>` · `launch`

## 约束

- 无参 `apply` 不带 `resetState`，会保留用户在设置页里改的偏好；不要无故重置用户偏好。
- 不要修改 app.asar；不要替用户重启 ZCode 而不提前说明；不要同时启用其他改 `--color-*` 的皮肤。
- 若 ZCode 无调试端口，让用户从托盘完全退出后调用 `claude_skin_launch`。
- 动效只作用于宿主透明度与颜色，不要给宿主弹层加 `transform` 动画（会覆盖 Radix 定位跳到左上角）。
