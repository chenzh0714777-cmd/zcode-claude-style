/**
 * Config lives beside the plugin, under ZCode's plugin data directory when the
 * plugin runs from ZCode (${ZCODE_PLUGIN_DATA}) and under ~/.zcode otherwise,
 * so a CLI run and a plugin run do not drift into two files.
 */

import fs from "node:fs";
import os from "node:os";
import path from "node:path";

export const DEFAULT_CONFIG = {
  port: 9222,
  paletteColors: "brand",
  brand: "claude",
  skinPalette: true,
  mascot: true,
  mascotId: "brand",
  mascotScope: "all",
  homeLayout: "studio",
  homeRipple: false,
  homeSessionScope: "all",
  typeface: "claude",
  fonts: true,
  serif: true,
  mascotBubble: true,
  caretMotion: "typing",
  chatReveal: true,
  motion: true,
  motionFull: false,
  markdownPalette: false,
  username: "",
  tokenUnit: "compact",
  interfaceFontSize: 100,
  composerScope: "all",
  composerBottomGap: "theme",
  sidebarLayout: "relaxed",
  sidebarBrand: true,
  brandInk: "original",
  turnNav: true,
  turnNavPosition: "left-top",
  ongoingIndicator: "breathe",
  ongoingIndicatorSide: "left",
};

export function dataDir() {
  const override = process.env.ZDS_DATA_DIR || process.env.ZCODE_CLAUDE_STYLE_DATA_DIR || process.env.ZCODE_PLUGIN_DATA;
  if (override) return override;
  return path.join(os.homedir(), ".zcode", "cli", "plugins", "data", "zcode-claude-style");
}

export function configFile() {
  return path.join(dataDir(), "config.json");
}

export function loadConfig() {
  try {
    return { ...DEFAULT_CONFIG, ...JSON.parse(fs.readFileSync(configFile(), "utf8")) };
  } catch {
    return { ...DEFAULT_CONFIG };
  }
}

export function saveConfig(patch) {
  const next = { ...loadConfig(), ...patch };
  fs.mkdirSync(dataDir(), { recursive: true });
  fs.writeFileSync(configFile(), JSON.stringify(next, null, 2), "utf8");
  return next;
}
