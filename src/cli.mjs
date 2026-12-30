#!/usr/bin/env node
/**
 * zcode-claude-style · CLI
 *
 *   list                         show the six colour cards
 *   status [--json]              report whether the skin is live on the window
 *   apply [options]              inject / update the skin
 *   reset                        remove the skin and restore ZCode's own look
 *   launch [--port N]            start ZCode with the CDP debug port
 *   shot [--out FILE]            screenshot the live window
 *   css [--card X] [--scheme S]   print the generated stylesheet
 *   watch [--interval MS]        keep re-injecting while ZCode runs
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadConfig, saveConfig, DEFAULT_CONFIG } from "./lib/config.mjs";
import {
  applyToRunning,
  captureScreenshot,
  readStatus,
  resetRunning,
  styleId,
} from "./lib/inject.mjs";
import { launchWithDebugPort } from "./lib/launcher.mjs";
import { resolvePort } from "./lib/cdp.mjs";
import { buildCss } from "./theme/css.mjs";
import { CARDS, CARD_KEYS } from "./theme/palette.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function parseArgs(argv) {
  const out = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--json") out.json = true;
    else if (a === "--card") out.card = argv[++i];
    else if (a === "--scheme") out.scheme = argv[++i];
    else if (a === "--out") out.out = argv[++i];
    else if (a === "--port") out.port = Number(argv[++i]);
    else if (a === "--interval") out.interval = Number(argv[++i]);
    else if (a === "--no-mascot") out.mascot = false;
    else if (a === "--no-bubble") out.mascotBubble = false;
    else if (a === "--bubble") out.mascotBubble = true;
    else if (a === "--no-fonts") out.fonts = false;
    else if (a === "--no-serif") out.serif = false;
    else if (a === "--no-motion") out.motion = false;
    else if (a === "--mascot") out.mascot = true;
    else if (a === "--fonts") out.fonts = true;
    else if (a === "--serif") out.serif = true;
    else if (a === "--motion") out.motion = true;
    else if (a === "--mascot-id") out.mascotId = argv[++i];
    else if (a === "--home-layout") out.homeLayout = argv[++i];
    else if (a === "--typeface") out.typeface = argv[++i];
    else if (a === "--caret") out.caretMotion = argv[++i];
    else if (a === "--palette-colors") out.paletteColors = argv[++i];
    else if (a === "--mascot-scope") out.mascotScope = argv[++i];
    else if (a === "--composer-scope") out.composerScope = argv[++i];
    else if (a === "--sidebar-layout") out.sidebarLayout = argv[++i];
    else if (a === "-h" || a === "--help") out.help = true;
    else if (!a.startsWith("-")) out._.push(a);
  }
  return out;
}

const HELP = `zcode-claude-style — dsh-claude-style 的 ZCode 适配

用法:
  node src/cli.mjs <command> [options]

命令:
  list                        列出六套配色卡
  status [--json]             查看皮肤是否在运行中的 ZCode 上生效
  apply [options]             注入 / 更新皮肤
      --card <claude|deepseek|parchment|forest|dusk|rose>
      --no-mascot --no-fonts --no-serif --no-motion
      --port <N>              指定 CDP 端口（默认 9222）
  reset                       撤掉皮肤，恢复 ZCode 原生外观
  launch [--port N]           带调试端口启动 ZCode（需先完全退出）
  shot [--out <file.png>]     截取当前 ZCode 窗口
  css [--card X] [--scheme light|dark] [--out <file>]
                              打印生成的样式表
  watch [--interval MS]       前台守望：皮肤丢失或过期时自动补注入
`;

function pickPatch(args) {
  const patch = {};
  if (args.card) {
    if (!CARDS[args.card]) {
      console.error(`未知色卡 "${args.card}"，可选：${CARD_KEYS.join(" / ")}`);
      process.exit(2);
    }
    patch.card = args.card;
    patch.paletteColors = args.card;
  }
  for (const key of ["mascot", "fonts", "motion", "serif", "mascotBubble"]) {
    if (typeof args[key] === "boolean") patch[key] = args[key];
  }
  for (const key of ["mascotId", "homeLayout", "typeface", "caretMotion", "paletteColors", "mascotScope", "homeSessionScope", "composerScope", "composerBottomGap", "sidebarLayout"]) {
    if (args[key]) patch[key] = args[key];
  }
  if (Number.isInteger(args.port) && args.port > 0) patch.port = args.port;
  return patch;
}

async function cmdStatus(args) {
  const config = loadConfig();
  const activePort = await resolvePort(config.port);
  let live = null;
  if (activePort !== null) {
    try {
      live = await readStatus({ ...config, port: activePort });
    } catch (err) {
      live = { error: String(err.message || err) };
    }
  }
  const out = {
    config,
    port: activePort ?? config.port,
    portUp: activePort !== null,
    applied: Boolean(live?.skin),
    live,
  };
  if (args.json) {
    console.log(JSON.stringify(out, null, 2));
    return;
  }
  console.log(`CDP 端口: ${out.port} (${out.portUp ? "在线" : "未监听"})`);
  console.log(`皮肤状态: ${out.applied ? `已生效 · ${live.skin} / ${live.scheme}` : "未注入"}`);
  if (out.applied) {
    console.log(`样式指纹: ${live.styleId} · ${live.stylesheetBytes} bytes`);
    console.log(`衬线标题: ${live.serif ? "开" : "关"} · 动效: ${live.motion ? "开" : "关"} · 鲸鱼: ${live.mascot || "关"}`);
    console.log(`设置页: ${live.page ? "打开" : "关闭"} · 侧栏入口: ${live.navRow ? "已挂载" : "未找到"}`);
    if (live.state) console.log(`本地状态: ${JSON.stringify(live.state)}`);
  }
}

async function cmdApply(args) {
  const patch = pickPatch(args);
  const explicit = Object.keys(patch).length > 0;
  const config = explicit ? saveConfig(patch) : loadConfig();
  const result = await applyToRunning({ ...config, resetState: explicit });
  console.log(
    `已注入 ${result.applied}/${result.total} 个渲染进程 (${result.bytes} bytes, styleId ${styleId()})`
  );
  console.log(`色卡: ${config.paletteColors === "brand" ? (config.brand || "claude") : config.paletteColors} · 鲸鱼: ${config.mascot ? "开" : "关"} · 字体: ${config.fonts ? "开" : "关"} · 衬线: ${config.serif ? "开" : "关"} · 动效: ${config.motion ? "开" : "关"}`);
  if (result.errors?.length) console.error("部分窗口失败:\n" + result.errors.join("\n"));
}

async function cmdReset() {
  const config = loadConfig();
  const count = await resetRunning(config);
  console.log(`已从 ${count} 个窗口撤回皮肤`);
}

async function cmdLaunch(args) {
  const config = loadConfig();
  const port = Number.isInteger(args.port) ? args.port : config.port;
  const result = await launchWithDebugPort(port);
  if (!result.launched) {
    console.error(result.reason || "启动失败");
    if (/正在运行/.test(result.reason || "")) process.exitCode = 1;
    return;
  }
  console.log(`已启动 ZCode (${result.executable})，等待端口就绪并注入…`);
  await new Promise((r) => setTimeout(r, 1500));
  try {
    const injected = await applyToRunning({ ...config, port });
    console.log(`已注入 ${injected.applied}/${injected.total} 个渲染进程`);
  } catch (err) {
    console.error(`启动成功但注入失败：${err.message}`);
    process.exitCode = 1;
  }
}

async function cmdShot(args) {
  const config = loadConfig();
  const out = args.out || path.join(ROOT, "shot.png");
  const shot = await captureScreenshot(config, out);
  console.log(`已保存 ${shot.file} (${shot.bytes} bytes)`);
}

function cmdCss(args) {
  const card = args.card || "claude";
  const scheme = args.scheme === "dark" ? "dark" : "light";
  if (!CARDS[card]) {
    console.error(`未知色卡 "${card}"，可选：${CARD_KEYS.join(" / ")}`);
    process.exit(2);
  }
  const css = buildCss({ card, scheme, useFonts: false, mascot: true, panel: true });
  if (args.out) {
    fs.mkdirSync(path.dirname(path.resolve(args.out)), { recursive: true });
    fs.writeFileSync(path.resolve(args.out), css, "utf8");
    console.log(`已写入 ${path.resolve(args.out)} (${css.length} bytes)`);
  } else {
    process.stdout.write(css + "\n");
  }
}

async function cmdList() {
  for (const key of CARD_KEYS) {
    const card = CARDS[key];
    console.log(`${key.padEnd(10)} ${card.label.padEnd(8)} accent ${card.accent}  canvas ${card.tones.light.canvas} / ${card.tones.dark.canvas}`);
  }
}

async function cmdWatch(args) {
  const interval = Number.isFinite(args.interval) && args.interval > 0 ? args.interval : 5000;
  console.log(`watch: 每 ${interval}ms 检查一次（Ctrl+C 退出）`);
  let last = "";
  for (;;) {
    const config = loadConfig();
    try {
      const port = await resolvePort(config.port);
      if (port === null) {
        if (last !== "noport") console.log("等待 ZCode 的调试端口…");
        last = "noport";
      } else {
        const status = await readStatus({ ...config, port });
        const current = styleId();
        if (!status || !status.skin || status.styleId !== current) {
          const result = await applyToRunning({ ...config, port });
          console.log(`补注入 ${result.applied}/${result.total} · styleId ${current}`);
          last = "injected";
        } else if (last !== "ok") {
          console.log(`在线: ${status.skin}/${status.scheme} · ${status.styleId}`);
          last = "ok";
        }
      }
    } catch (err) {
      const msg = String(err?.message || err).split("\n")[0];
      if (last !== msg) console.log(`watch: ${msg}`);
      last = msg;
    }
    await new Promise((r) => setTimeout(r, interval));
  }
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const cmd = args._[0] || (args.help ? "help" : "");
  if (!cmd || cmd === "help" || args.help) {
    console.log(HELP);
    return;
  }
  switch (cmd) {
    case "list":
      await cmdList();
      break;
    case "status":
      await cmdStatus(args);
      break;
    case "apply":
      await cmdApply(args);
      break;
    case "reset":
      await cmdReset();
      break;
    case "launch":
      await cmdLaunch(args);
      break;
    case "shot":
      await cmdShot(args);
      break;
    case "css":
      cmdCss(args);
      break;
    case "watch":
      await cmdWatch(args);
      break;
    default:
      console.error(`未知命令 "${cmd}"\n`);
      console.log(HELP);
      process.exit(2);
  }
}

main().catch((err) => {
  console.error(`失败: ${err?.message || err}`);
  process.exitCode = 1;
});
