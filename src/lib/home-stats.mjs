/**
 * Home usage panel data for zcode-claude-style, read read-only from ZCode's own
 * local SQLite database (~/.zcode/cli/db/db.sqlite).
 *
 * Produces the exact shape the studio home panel renders: three range buckets
 * (all / 30d / 7d) with the six tiles' numbers plus a ranked model list, and a
 * per-day token map for the 26-week heat grid. Any failure returns a
 * `{ known: false }` object so the panel renders em-dashes rather than fake data.
 */

import fs from "node:fs";
import os from "node:os";
import path from "node:path";

// Keep node:sqlite ExperimentalWarning from printing over CLI output.
process.on("warning", () => {});

function dbPath() {
  if (process.env.ZDS_HOME_DB) return process.env.ZDS_HOME_DB;
  return path.join(os.homedir(), ".zcode", "cli", "db", "db.sqlite");
}

function pad2(n) {
  return String(n).padStart(2, "0");
}

/** Local calendar day key YYYY-MM-DD (same convention as upstream homeDayKey). */
function dayKey(d) {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

function shortModelName(modelId) {
  const s = String(modelId || "");
  const parts = s.split("/");
  return parts[parts.length - 1] || s;
}

function formatHourZh(hour) {
  const h12 = hour % 12 === 0 ? 12 : hour % 12;
  return hour < 12 ? `上午 ${h12} 点` : `下午 ${h12} 点`;
}

const rowTokens = (r) => {
  const computed = Number(r.total) || 0;
  if (computed > 0) return computed;
  return (Number(r.input_tokens) || 0) + (Number(r.output_tokens) || 0);
};

/**
 * Aggregate one window of model_usage rows in JS (rows are already fetched in
 * one lightweight SELECT; windows share the heat window's rows).
 */
function aggregateWindow(rows, sinceMs, messages, sessionsCreated, heatStartMs, onlySessionIds) {
  const filtered = rows.filter((r) => Number(r.started_at) >= sinceMs && (!onlySessionIds || onlySessionIds.has(r.session_id)));
  let tokens = 0;
  const sessionIds = new Set();
  const days = new Set();
  const hours = new Array(24).fill(0);
  const byModel = new Map();

  for (const r of filtered) {
    const t = rowTokens(r);
    tokens += t;
    if (r.session_id) sessionIds.add(r.session_id);
    const d = new Date(Number(r.started_at));
    if (!Number.isNaN(d.getTime())) {
      days.add(dayKey(d));
      hours[d.getHours()] += 1;
    }
    const key = String(r.model_id || "unknown");
    const entry = byModel.get(key) || { id: key, label: shortModelName(r.model_id), tokens: 0, sessionSet: new Set() };
    entry.tokens += t;
    if (r.session_id) entry.sessionSet.add(r.session_id);
    byModel.set(key, entry);
  }

  let peakHour = null;
  let best = 0;
  let hourSum = 0;
  for (let h = 0; h < 24; h++) {
    hourSum += hours[h];
    if (hours[h] > (hours[best] || 0)) best = h;
  }
  if (hourSum > 0) peakHour = formatHourZh(best);

  const models = [...byModel.values()]
    .map((m) => ({ id: m.id, label: m.label, tokens: m.tokens, sessions: m.sessionSet.size }))
    .sort((a, b) => b.tokens - a.tokens);

  return {
    sessions: sessionIds.size || sessionsCreated,
    messages,
    tokens,
    activeDays: days.size,
    peakHour,
    model: models.length > 0 ? models[0].label : null,
    models,
  };
}

function windowMessageCountForSessions(sessionIds, sinceMs, db) {
  try {
    const rows = db.prepare("SELECT session_id FROM message WHERE time_created >= ?").all(sinceMs);
    let n = 0;
    for (const r of rows) if (sessionIds.has(r.session_id)) n++;
    return n;
  } catch {
    return 0;
  }
}

export function buildHomeStats() {
  const file = dbPath();
  if (!fs.existsSync(file)) return { known: false };
  let DatabaseSync;
  try {
    ({ DatabaseSync } = process.getBuiltinModule("node:sqlite"));
  } catch {
    return { known: false };
  }
  let db = null;
  try {
    db = new DatabaseSync(file, { readOnly: true });
    db.exec("PRAGMA busy_timeout = 1500");

    const now = Date.now();
    const nowDate = new Date();
    nowDate.setHours(0, 0, 0, 0);
    const heatStart = new Date(nowDate);
    heatStart.setDate(heatStart.getDate() - (26 * 7 - 1));
    heatStart.setDate(heatStart.getDate() - heatStart.getDay());
    const heatStartMs = heatStart.getTime();

    const rows = db
      .prepare(
        "SELECT started_at, session_id, model_id, input_tokens, output_tokens, computed_total_tokens AS computed_total_tokens, provider_total_tokens, COALESCE(NULLIF(computed_total_tokens,0), provider_total_tokens, input_tokens+output_tokens, 0) AS total FROM model_usage WHERE started_at >= ?"
      )
      .all(heatStartMs);

    // Include older rows too so all-time range figures are accurate (one query, still small).
    const allRows = db
      .prepare(
        "SELECT started_at, session_id, model_id, input_tokens, output_tokens, computed_total_tokens, provider_total_tokens, COALESCE(NULLIF(computed_total_tokens,0), provider_total_tokens, input_tokens+output_tokens, 0) AS total FROM model_usage"
      )
      .all();

    const dayTokens = {};
    for (const r of rows) {
      const d = new Date(Number(r.started_at));
      if (Number.isNaN(d.getTime())) continue;
      const key = dayKey(d);
      dayTokens[key] = (dayTokens[key] || 0) + rowTokens(r);
    }

    const windowMessageCount = (sinceMs) => {
      try {
        const row = db
          .prepare("SELECT COUNT(*) AS c FROM message WHERE time_created >= ? AND json_extract(data, '$.role') IN ('user', 'assistant')")
          .get(sinceMs);
        return Number(row?.c) || 0;
      } catch {
        try {
          return Number(db.prepare("SELECT COUNT(*) AS c FROM message WHERE time_created >= ?").get(sinceMs)?.c) || 0;
        } catch {
          return 0;
        }
      }
    };

    const windowSessionCount = (sinceMs) => {
      try {
        return Number(db.prepare("SELECT COUNT(*) AS c FROM session WHERE time_created >= ? AND COALESCE(time_deleted, 0) = 0").get(sinceMs)?.c) || 0;
      } catch {
        return 0;
      }
    };

    const starts = {
      all: 0,
      "30d": now - 30 * 86400000,
      "7d": now - 7 * 86400000,
    };

    const ranges = {};
    for (const key of Object.keys(starts)) {
      const since = starts[key];
      ranges[key] = aggregateWindow(allRows, since, windowMessageCount(since), windowSessionCount(since), heatStartMs);
    }

    // Workspace-scoped ranges for the 当前工作区 option (upstream homeSessionScope).
    let wsDir = process.env.ZDS_WORKSPACE_DIR || process.cwd();
    try {
      const dirs = db.prepare("SELECT DISTINCT directory FROM session WHERE directory IS NOT NULL").all().map((r) => r.directory);
      const low = wsDir.toLowerCase();
      const match = dirs.filter((d) => low === d.toLowerCase() || low.startsWith(d.toLowerCase() + "\\")).sort((a, b) => b.length - a.length)[0];
      if (match) wsDir = match;
    } catch {}
    let wsIds = null;
    try {
      wsIds = new Set(db.prepare("SELECT id FROM session WHERE directory = ? OR owner_project_path = ?").all(wsDir, wsDir).map((r) => r.id));
    } catch {
      wsIds = null;
    }
    const rangesWs = {};
    if (wsIds && wsIds.size > 0) {
      for (const key of Object.keys(starts)) {
        const since = starts[key];
        const inWinMsgs = windowMessageCountForSessions(wsIds, since, db);
        rangesWs[key] = aggregateWindow(allRows, since, inWinMsgs, 0, heatStartMs, wsIds);
      }
    }

    db.close();
    db = null;

    return {
      known: true,
      computedAt: Date.now(),
      workspaceDir: wsDir,
      hasWorkspaceScope: Boolean(wsIds && wsIds.size > 0),
      heatStart: dayKey(heatStart),
      dayTokens,
      ranges,
      rangesWs,
    };
  } catch {
    try {
      db?.close();
    } catch {}
    return { known: false };
  }
}
