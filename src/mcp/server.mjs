#!/usr/bin/env node
/**
 * zcode-claude-style · resident MCP host.
 *
 * Declared in `.zcode-plugin/plugin.json` under `mcpServers`, so ZCode itself
 * spawns and supervises this process at startup. It injects the skin once, then
 * keeps a light watch loop so a window reload (which drops injected CSS) heals
 * within seconds.
 *
 * MCP is implemented by hand over stdio: line-delimited JSON-RPC, no deps.
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadConfig, saveConfig, dataDir } from "../lib/config.mjs";
import { buildHomeStats } from "../lib/home-stats.mjs";
import { applyToRunning, buildAt, readStatus, resetRunning, styleId } from "../lib/inject.mjs";
import { probeInTarget, listTargets, pickRendererTargets } from "../lib/cdp.mjs";
import { launchWithDebugPort } from "../lib/launcher.mjs";
import { resolvePort } from "../lib/cdp.mjs";
import { CARDS } from "../theme/palette.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const LOG_FILE = path.join(dataDir(), "mcp.log");

const WATCH_HEALTHY_MS = Number(process.env.ZDS_WATCH_INTERVAL || 30000);
const WATCH_RECOVER_MS = Number(process.env.ZDS_WATCH_RECOVER || 2000);
const WATCH_IDLE_MS = Number(process.env.ZDS_WATCH_IDLE || 10000);
const PROTOCOL_VERSION = "2024-11-05";
const SERVER_INFO = { name: "zcode-claude-style", version: "1.0.0" };

let watchTimer = null;
let lastState = null;
let watcherOn = true;
const pending = new Set();

// ------------------------------------------------------------------ logging

function log(line) {
  try {
    if (fs.existsSync(LOG_FILE) && fs.statSync(LOG_FILE).size > 512 * 1024) {
      fs.renameSync(LOG_FILE, `${LOG_FILE}.1`);
    }
    fs.mkdirSync(path.dirname(LOG_FILE), { recursive: true });
    fs.appendFileSync(LOG_FILE, `[${new Date().toISOString()}] ${line}\n`, "utf8");
  } catch {
    // Logging must never take the host process down.
  }
}

// stdout is the transport: only JSON-RPC frames may be written there.
function send(message) {
  process.stdout.write(`${JSON.stringify(message)}\n`);
}

function reply(id, result) {
  send({ jsonrpc: "2.0", id, result });
}

function replyError(id, code, message) {
  send({ jsonrpc: "2.0", id, error: { code, message } });
}

// ------------------------------------------------------------------- watch

function stateOnce(state, line) {
  if (lastState === state) return;
  lastState = state;
  log(line);
}

async function watchPass() {
  if (!watcherOn) return WATCH_HEALTHY_MS;
  const config = loadConfig();
  try {
    const port = await resolvePort(config.port);
    if (port === null) {
      stateOnce("no-port", "waiting for a debug port");
      return WATCH_IDLE_MS;
    }
    const status = await readStatus({ ...config, port });
    if (!status) {
      stateOnce("no-target", "CDP up, no renderer target yet");
      return WATCH_IDLE_MS;
    }
    if (status.skin) {
      const current = styleId();
      const mineAt = buildAt();
      const windowAt = Number(status.styleAt || 0);
      if (status.styleId !== current && windowAt < mineAt) {
        const result = await applyToRunning({ ...config, port });
        stateOnce(`stale:${current}`, `stylesheet moved to ${current} — re-injected ${result.applied}/${result.total}`);
        return WATCH_RECOVER_MS;
      }
      if (status.styleId !== current) {
        stateOnce(`newer:${status.styleId}`, `window carries a newer skin (${status.styleId}) — leaving it alone`);
        return WATCH_HEALTHY_MS;
      }
      stateOnce(`ok:${status.skin}:${status.scheme}`, `skin online (${status.skin}/${status.scheme})`);
      try {
        const stats = buildHomeStats();
        if (stats.known) {
          const ts = await listTargets(port);
          const targets = pickRendererTargets(ts);
          if (targets[0]) {
            await probeInTarget(targets[0], `window.__zds && window.__zds.setHomeStats(${JSON.stringify(stats)}), 1`);
          }
        }
      } catch {
        // Non-fatal: home stats are a dashboard nicety, not the theme.
      }
      return WATCH_HEALTHY_MS;
    }
    const result = await applyToRunning({ ...config, port });
    stateOnce("injected", `injected into ${result.applied}/${result.total} renderer(s)`);
    return WATCH_RECOVER_MS;
  } catch (err) {
    const msg = String(err?.message || err).split("\n")[0];
    if (/连不上|CDP/.test(msg)) {
      stateOnce("no-port", "waiting for a debug port");
      return WATCH_IDLE_MS;
    }
    stateOnce(`error:${msg}`, `error: ${msg}`);
    return WATCH_RECOVER_MS;
  }
}

const WATCH_LOCK = path.join(dataDir(), "watch.lock");

function pidAlive(pid) {
  if (!Number.isInteger(pid) || pid <= 0) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

function acquireLock() {
  try {
    const raw = fs.readFileSync(WATCH_LOCK, "utf8");
    const pid = Number(raw.trim());
    if (pid !== process.pid && pidAlive(pid)) return false;
  } catch {
    // no lock yet
  }
  try {
    fs.mkdirSync(path.dirname(WATCH_LOCK), { recursive: true });
    fs.writeFileSync(WATCH_LOCK, String(process.pid), "utf8");
    return true;
  } catch {
    return false;
  }
}

function releaseLock() {
  try {
    const pid = Number(fs.readFileSync(WATCH_LOCK, "utf8").trim());
    if (pid === process.pid) fs.rmSync(WATCH_LOCK, { force: true });
  } catch {
    // already gone
  }
}

async function loop() {
  watchTimer = null;
  if (!watcherOn) return;
  const mine = acquireLock();
  const delay = await watchPass();
  if (mine) {
    watchTimer = setTimeout(async () => {
      await loop();
    }, delay);
    watchTimer.unref?.();
  } else {
    // Another host owns the poll loop; retry the lock shortly.
    watchTimer = setTimeout(async () => {
      await loop();
    }, 5000);
    watchTimer.unref?.();
  }
}

function startWatch() {
  watcherOn = true;
  if (watchTimer) clearTimeout(watchTimer);
  watchTimer = null;
  loop().catch((err) => log(`loop error: ${err?.message || err}`));
}

function stopWatch() {
  watcherOn = false;
  if (watchTimer) clearTimeout(watchTimer);
  watchTimer = null;
  releaseLock();
}

// ------------------------------------------------------------------- tools

const TOOLS = [
  {
    name: "claude_skin_status",
    description:
      "Report whether the zcode-claude-style theme is applied to the running ZCode window, plus the active colour card, scheme and settings.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
  },
  {
    name: "claude_skin_apply",
    description:
      "Apply or update the dsh-claude-style skin on the running ZCode window. Requires ZCode to run with --remote-debugging-port.",
    inputSchema: {
      type: "object",
      properties: {
        card: { type: "string", enum: Object.keys(CARDS), description: "Colour card to use." },
        mascot: { type: "boolean", description: "Show the Deepy whale." },
        fonts: { type: "boolean", description: "Use the bundled Inter / Noto Serif / JetBrains Mono faces." },
        serif: { type: "boolean", description: "Serif display face for headings." },
        motion: { type: "boolean", description: "Enable the CSS motion layer." },
        motionFull: { type: "boolean", description: "Run motion even under reduced-motion system setting." },
        mascotId: { type: "string", enum: ["brand", "crab", "deepy", "whalegirl"], description: "Character to pin, or brand to follow the colour card." },
        homeLayout: { type: "string", enum: ["off", "classic", "studio"], description: "New-task home layout: off, classic greeting, or studio dashboard." },
        typeface: { type: "string", enum: ["claude", "system", "host"], description: "Typeface family choice." },
        caretMotion: { type: "string", enum: ["typing", "off"], description: "Drawn composer caret glide (typing) or native caret (off)." },
        chatReveal: { type: "boolean", description: "New-text fade via CSS Custom Highlight API." },
        mascotBubble: { type: "boolean", description: "Show the pixel hover bubble over the mascot." },
        markdownPalette: { type: "boolean", description: "Tint headings/quotes with the card colour." },
        username: { type: "string", description: "Greeting name shown on the home layouts." },
      },
      additionalProperties: false,
    },
  },
  {
    name: "claude_skin_reset",
    description: "Remove the skin from the running ZCode window and restore the host's own look.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
  },
  {
    name: "claude_skin_launch",
    description:
      "Start ZCode with the debug port the skin needs, then inject. Fails if ZCode is already running without the port.",
    inputSchema: {
      type: "object",
      properties: { port: { type: "number", description: "CDP port, default 9222." } },
      additionalProperties: false,
    },
  },
  {
    name: "claude_skin_watch",
    description:
      "Turn the resident watcher on or off. When on, the skin is re-applied within seconds of a window reload.",
    inputSchema: {
      type: "object",
      properties: { enabled: { type: "boolean" } },
      required: ["enabled"],
      additionalProperties: false,
    },
  },
];

function text(value) {
  return {
    content: [{ type: "text", text: typeof value === "string" ? value : JSON.stringify(value, null, 2) }],
  };
}

function failure(message) {
  return { content: [{ type: "text", text: message }], isError: true };
}

async function callTool(name, args) {
  switch (name) {
    case "claude_skin_status": {
      const config = loadConfig();
      let live = null;
      let portUp = false;
      let activePort = null;
      try {
        activePort = await resolvePort(config.port);
        portUp = activePort !== null;
        live = portUp ? await readStatus({ ...config, port: activePort }) : null;
      } catch (err) {
        live = { error: String(err.message || err) };
      }
      return text({
        config,
        port: activePort ?? config.port,
        portUp,
        applied: Boolean(live?.skin),
        live,
        watcher: watcherOn,
        logFile: LOG_FILE,
      });
    }

    case "claude_skin_apply": {
      const patch = {};
      if (args?.card) {
        if (!CARDS[args.card]) {
          return failure(`未知色卡 "${args.card}"，可选：${Object.keys(CARDS).join(" / ")}`);
        }
        patch.card = args.card;
      }
      for (const key of ["mascot", "fonts", "serif", "motion", "motionFull", "chatReveal", "markdownPalette", "mascotBubble"]) {
        if (typeof args?.[key] === "boolean") patch[key] = args[key];
      }
      for (const key of ["mascotId", "homeLayout", "typeface", "caretMotion", "username"]) {
        if (typeof args?.[key] === "string" && args[key]) patch[key] = args[key];
      }
      const config = Object.keys(patch).length ? saveConfig(patch) : loadConfig();
      try {
        const result = await applyToRunning({ ...config, resetState: Object.keys(patch).length > 0 });
        lastState = null;
        return text({ applied: result.applied, windows: result.total, config });
      } catch (err) {
        return failure(
          `${err.message}\n\n提示：ZCode 需要以 --remote-debugging-port=${config.port} 启动；` +
            `已在运行但没端口时，先在托盘完全退出，再用 claude_skin_launch。`
        );
      }
    }

    case "claude_skin_reset": {
      const config = loadConfig();
      try {
        const count = await resetRunning(config);
        lastState = null;
        return text({ removedFrom: count });
      } catch (err) {
        return failure(err.message);
      }
    }

    case "claude_skin_launch": {
      const patch = typeof args?.port === "number" ? { port: args.port } : {};
      const config = Object.keys(patch).length ? saveConfig(patch) : loadConfig();
      const result = await launchWithDebugPort(config.port);
      if (!result.launched && /正在运行/.test(result.reason || "")) {
        return failure(`${result.reason}\n先在任务栏托盘完全退出 ZCode，再重试。`);
      }
      if (!result.launched && !/已经在监听/.test(result.reason || "")) {
        return failure(result.reason || "启动失败");
      }
      await new Promise((r) => setTimeout(r, 1500));
      try {
        const injected = await applyToRunning(config);
        return text({ launched: result.launched, applied: injected.applied, windows: injected.total });
      } catch (err) {
        return failure(`已启动但注入失败：${err.message}`);
      }
    }

    case "claude_skin_watch": {
      if (args?.enabled) startWatch();
      else stopWatch();
      return text({ watcher: watcherOn });
    }

    default:
      return failure(`未知工具 "${name}"`);
  }
}

// --------------------------------------------------------------------- rpc

async function handle(message) {
  const { id, method, params } = message;
  if (id === undefined || id === null) return;

  switch (method) {
    case "initialize":
      reply(id, {
        protocolVersion: PROTOCOL_VERSION,
        capabilities: { tools: {} },
        serverInfo: SERVER_INFO,
      });
      return;
    case "ping":
      reply(id, {});
      return;
    case "tools/list":
      reply(id, { tools: TOOLS });
      return;
    case "tools/call": {
      const name = params?.name;
      try {
        reply(id, await callTool(name, params?.arguments || {}));
      } catch (err) {
        reply(id, failure(String(err?.message || err)));
      }
      return;
    }
    default:
      replyError(id, -32601, `Method not found: ${method}`);
  }
}

// -------------------------------------------------------------------- boot

async function main() {
  log(`mcp host start (pid ${process.pid}, cwd ${process.cwd()})`);
  startWatch();

  let buffer = "";
  process.stdin.setEncoding("utf8");
  process.stdin.on("data", (chunk) => {
    buffer += chunk;
    let newline;
    while ((newline = buffer.indexOf("\n")) !== -1) {
      const line = buffer.slice(0, newline).trim();
      buffer = buffer.slice(newline + 1);
      if (!line) continue;
      let message;
      try {
        message = JSON.parse(line);
      } catch {
        log(`bad frame: ${line.slice(0, 120)}`);
        continue;
      }
      const task = handle(message).catch((err) => log(`handler error: ${err?.message || err}`));
      pending.add(task);
      task.finally(() => pending.delete(task));
    }
  });

  process.stdin.on("end", async () => {
    log("stdin closed — draining in-flight calls");
    await Promise.race([
      Promise.allSettled(pending),
      new Promise((r) => setTimeout(r, 5000)),
    ]);
    stopWatch();
    // Let stdout flush and the event loop drain on its own; process.exit() here
    // can trip libuv's closing-handle assertion on Windows.
    const force = setTimeout(() => process.exit(0), 1000);
    force.unref?.();
  });

  for (const sig of ["SIGINT", "SIGTERM", "SIGBREAK"]) {
    process.on(sig, () => {
      log(`signal ${sig} — exiting`);
      stopWatch();
      process.exit(0);
    });
  }

  process.on("uncaughtException", (err) => log(`uncaught: ${err?.stack || err}`));
  process.on("unhandledRejection", (err) => log(`unhandled rejection: ${err?.message || err}`));
}

main();
