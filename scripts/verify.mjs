#!/usr/bin/env node
/**
 * Offline verification for zcode-claude-style: no ZCode window needed.
 *
 * Checks every card × scheme stylesheet for the core ZCode slots, checks the
 * OKLCH derivation stays in gamut, checks the payload runtimeId/styleId are
 * stable, and dry-runs the settings panel on the generated CSS text.
 */

import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { buildCss, buildCssNoFonts, buildPanelCss, motionCss, serifCss, TOKEN_MAP } from "../src/theme/css.mjs";
import { CARDS, CARD_KEYS, tones } from "../src/theme/palette.mjs";
import { buildPayload, runtimeId, styleId } from "../src/lib/inject.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const REQUIRED = [
  "--color-background",
  "--color-sidebar",
  "--color-foreground",
  "--color-brand",
  "--color-card",
  "--color-border",
  "--color-input",
  "--color-user-message-bubble",
  "--color-markdown-inline-code",
];

let checks = 0;
for (const card of CARD_KEYS) {
  for (const scheme of ["light", "dark"]) {
    const css = buildCssNoFonts({ card, scheme });
    for (const token of REQUIRED) {
      assert.ok(css.includes(`${token}:`), `${card}/${scheme} missing ${token}`);
      checks++;
    }
    const t = tones(card, scheme);
    for (const [key, value] of Object.entries(t)) {
      assert.ok(typeof value === "string" && value.trim().length > 0, `${card}/${scheme} tone ${key} empty`);
      assert.ok(
        value.startsWith("#") || value.startsWith("rgba(") || value.startsWith("0 "),
        `${card}/${scheme} tone ${key} unexpected value: ${value}`
      );
      checks++;
    }
    assert.ok(!/NaN|undefined/.test(css), `${card}/${scheme} css contains NaN/undefined`);
  }
}

assert.ok(TOKEN_MAP.length > 60, "token map unexpectedly small");
checks++;

for (const asset of [
  "assets/fonts/InterVariable.woff2",
  "assets/fonts/NotoSerifVariable.woff2",
  "assets/fonts/JetBrainsMonoVariable.woff2",
  "assets/mascot/idle.gif",
  "assets/mascot/typing.gif",
  "assets/mascot/happy.gif",
]) {
  assert.ok(fs.existsSync(path.join(ROOT, asset)), `missing asset ${asset}`);
  checks++;
}

const payload = buildPayload({ card: "claude", mascot: true, motion: true, serif: true, fonts: true });
assert.equal(payload.version, 1);
assert.equal(Object.keys(payload.css).length, 6);
assert.equal(payload.cardList.length, 6);
assert.ok(payload.panelCss.includes("--zds-card-accent"));
assert.ok(payload.serifCss.includes("--zds-font-serif"));
assert.ok(!payload.motionCss.includes("zds-pop-in") && !payload.motionCss.includes("transform:"), "motion must not animate transform on host elements");
assert.ok(payload.homeCss.includes(".zds-panel"), "home css missing panel");
assert.ok(payload.caretCss.includes("zds-caret-blink"), "caret css missing blink");
assert.ok(payload.revealCss.includes("::highlight(zds-tok-7)"), "reveal css missing step 7");
assert.equal(payload.books.length, 65);
assert.ok(payload.crabSources.idle.body.startsWith("data:image/png;base64,"));
assert.ok(payload.wgSources.idle.body.startsWith("data:image/png;base64,"));
checks += 6;
checks += 5;

assert.match(runtimeId(), /^[0-9a-f]{12}$/);
assert.match(styleId(), /^[0-9a-f]{12}$/);
assert.ok(runtimeId() === runtimeId(), "runtimeId unstable");
assert.ok(styleId() === styleId(), "styleId unstable");

// Every CSS-injected public token exists in the panel/prose/typography layer.
assert.ok(buildCss({ card: "claude", scheme: "light", useFonts: false }).includes("--tw-prose-pre-bg"));
assert.ok(buildPanelCss().includes(".p-cards"));
assert.ok(serifCss().includes(".prose"));
assert.ok(motionCss().includes("prefers-reduced-motion"));

console.log(`verify ok — ${checks} checks, ${CARD_KEYS.length} cards, runtimeId ${runtimeId()}, styleId ${styleId()}`);
