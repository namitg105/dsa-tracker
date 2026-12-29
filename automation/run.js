import { createSign } from "node:crypto";
import { pathToFileURL } from "node:url";
import { connect } from "../cloud.js";
import { plan, stats, progress, localDay } from "../engine.js";
import {
  patterns,
  algorithms,
  records,
  reviewItems,
} from "../knowledge-model.js";
import { validate } from "../storage.js";

function table(rows) {
  const keys = [...new Set(rows.flatMap(Object.keys))];
  return keys.length
    ? [
        keys,
        ...rows.map((row) =>
          keys.map((k) => {
            const v = row[k];
            return typeof v === "object" ? JSON.stringify(v) : String(v ?? "");
          }),
        ),
      ]
    : [["id"]];
}
export function tabs(s, now, revision) {
  const analytics = stats(s, now);
  const queue = plan(s, now).map((x) => ({
    id: x.problem.id,
    title: x.problem.title,
    mode: x.mode,
    minutes: x.minutes,
    reason: x.reason,
  }));
  const problems = s.problems.map((p) => {
    const r = progress(p, s.attempts, s.settings);
    return {
      ...p,
      pass1: r.pass1,
      pass2: r.pass2,
      nextReview: r.due,
      mastery: r.mastery,
    };
  });
  const rows = (v) =>
    Array.isArray(v)
      ? v
      : Object.entries(v || {}).map(([id, item]) => ({ id, ...item }));
  return Object.fromEntries(
    Object.entries({
      "01_Dashboard": [
        {
          day: localDay(now, s.settings.timezone),
          version: revision,
          streak: analytics.streak,
          pass1: analytics.pass1,
          pass2: analytics.pass2,
          projected: analytics.projected,
        },
      ],
      "02_All_Problems": problems,
      "03_Attempt_History": s.attempts,
      "04_Revision_Queue": queue,
      "05_Pattern_Notebook": records(patterns, s.knowledge?.patterns),
      "06_Algorithm_Notebook": records(algorithms, s.knowledge?.algorithms),
      "07_Mistake_Journal": rows(s.knowledge?.mistakes).concat(
        s.attempts
          .filter((a) => a.mistake)
          .map((a) => ({
            id: a.id,
            at: a.at,
            problemId: a.problemId,
            category: a.category,
            mistake: a.mistake,
          })),
      ),
      "08_Daily_Progress": Object.entries(
        Object.groupBy(s.attempts, (a) => localDay(a.at, s.settings.timezone)),
      ).map(([day, logs]) => ({
        day,
        attempts: logs.length,
        minutes: logs.reduce((v, a) => v + (Number(a.minutes) || 0), 0),
      })),
      "09_Weekly_Reports": reviewItems(
        s,
        localDay(now, s.settings.timezone),
        false,
      ),
      "10_Monthly_Reports": reviewItems(
        s,
        localDay(now, s.settings.timezone),
        true,
      ),
      "11_Pass_1": problems.filter((p) => p.pass1),
      "12_Pass_2": problems.filter((p) => p.pass2),
      "13_Settings": [s.settings],
    }).map(([title, records]) => [title, table(records)]),
  );
}

async function jsonRequest(url, options = {}, request = fetch) {
  const r = await request(url, { ...options, redirect: "error" });
  if (!r.ok) throw Error("External service returned HTTP " + r.status + ".");
  return r.json();
}
async function googleToken(credentials, now) {
  const enc = (value) =>
    Buffer.from(JSON.stringify(value)).toString("base64url");
  const iat = Math.floor(now.getTime() / 1000),
    aud = "https://oauth2.googleapis.com/token";
  const header = enc({ alg: "RS256", typ: "JWT" });
  const payload = enc({
    iss: credentials.client_email,
    scope: "https://www.googleapis.com/auth/spreadsheets",
    aud,
    iat,
    exp: iat + 3600,
  });
  const token = header + "." + payload;
  const signature = createSign("RSA-SHA256")
    .update(token)
    .sign(credentials.private_key, "base64url");
  const data = await jsonRequest(aud, {
    method: "POST",
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion: token + "." + signature,
    }),
  });
  return data.access_token;
}

export async function syncSheets(id, token, desired, request = fetch) {
  const base =
    "https://sheets.googleapis.com/v4/spreadsheets/" + encodeURIComponent(id);
  const headers = {
    Authorization: "Bearer " + token,
    "Content-Type": "application/json",
  };
  const get = (path) => jsonRequest(base + path, { headers }, request);
  const post = (path, body) =>
    jsonRequest(
      base + path,
      { headers, method: "POST", body: JSON.stringify(body) },
      request,
    );
  const existing = new Set(
    (await get("?fields=sheets(properties(title))")).sheets.map(
      (x) => x.properties.title,
    ),
  );
  const missing = Object.keys(desired).filter((k) => !existing.has(k));
  if (missing.length)
    await post(":batchUpdate", {
      requests: missing.map((title) => ({
        addSheet: { properties: { title } },
      })),
    });
  const ranges = new URLSearchParams();
  for (const title of Object.keys(desired)) ranges.append("ranges", title);
  const data = await get("/values:batchGet?" + ranges);
  const patches = [];
  Object.entries(desired).forEach(([title, rows], k) => {
    const before = data.valueRanges[k].values || [];
    for (let i = 0; i < Math.max(before.length, rows.length); i++) {
      const old = before[i] || [],
        next = rows[i] || [];
      if (JSON.stringify(old) === JSON.stringify(next)) continue;
      const values = Array.from(
        { length: Math.max(old.length, next.length) },
        (_, j) => next[j] ?? "",
      );
      patches.push({ range: title + "!A" + (i + 1), values: [values] });
    }
  });
  for (let i = 0; i < patches.length; i += 250)
    await post("/values:batchUpdate", {
      valueInputOption: "RAW",
      data: patches.slice(i, i + 250),
    });
  return patches.length;
}

export function reminder(s, now, env) {
  if (env.TELEGRAM_ENABLED !== "true") return null;
  const zone = s.settings.timezone,
    day = localDay(now, zone);
  const hour = Number(
    new Intl.DateTimeFormat("en-GB", {
      hour: "2-digit",
      hourCycle: "h23",
      timeZone: zone,
    }).format(now),
  );
  const target = Number(env.REMINDER_HOUR || s.settings.reminderHour || 8);
  if (!Number.isInteger(target) || target < 0 || target > 23)
    throw Error("REMINDER_HOUR must be 0 through 23.");
  const from = Number(env.QUIET_FROM ?? 21),
    to = Number(env.QUIET_TO ?? 7);
  if (
    (from > to ? hour >= from || hour < to : hour >= from && hour < to) ||
    hour < target
  )
    return null;
  const tasks = plan(s, now);
  if (!tasks.length) return null;
  const sessionMinutes = tasks.reduce((n, t) => n + t.minutes, 0);
  return {
    key: "telegram-" + day,
    text:
      "Your DSA plan for " +
      day +
      " has " +
      tasks.length +
      " practice items (" +
      sessionMinutes +
      " minutes). Open DSA OS when you are ready.",
  };
}

export async function deliverOnce(rest, message, send) {
  if (!message) return "disabled or outside delivery window";
  try {
    await rest("automation_events", "POST", {
      event_key: message.key,
      status: "reserved",
    });
  } catch (e) {
    if (e.status === 409) return "already reserved";
    throw e;
  }
  const record =
    "automation_events?event_key=eq." + encodeURIComponent(message.key);
  try {
    await send(message.text);
  } catch {
    await rest(record, "PATCH", { status: "uncertain" });
    throw Error(
      "Delivery uncertain. Inspect Telegram before retrying manually.",
    );
  }
  await rest(record, "PATCH", { status: "delivered" });
  return "delivered";
}

export async function run(env = process.env, now = new Date()) {
  const db = await connect(
    env.SUPABASE_URL,
    env.SUPABASE_ANON_KEY,
    env.DSA_EMAIL,
    env.DSA_PASSWORD,
  );
  const snapshot = await db.latest();
  if (!snapshot) {
    console.log("No cloud workspace available.");
    return;
  }
  const s = validate(snapshot.payload);
  if (env.SHEETS_ENABLED === "true") {
    const token = await googleToken(
      JSON.parse(env.GOOGLE_SERVICE_ACCOUNT),
      now,
    );
    const changes = await syncSheets(
      env.SPREADSHEET_ID,
      token,
      tabs(s, now, snapshot.revision),
    );
    console.log("Sheets updated rows:", changes);
    try {
      await db.rest("automation_events", "POST", {
        event_key:
          "sheets-" +
          localDay(now, s.settings.timezone) +
          "-v" +
          snapshot.revision,
        status: "synced",
      });
    } catch (e) {
      if (e.status !== 409) throw e;
    }
  }
  const result = await deliverOnce(db.rest, reminder(s, now, env), (text) =>
    jsonRequest(
      "https://api.telegram.org/bot" + env.TELEGRAM_TOKEN + "/sendMessage",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ chat_id: env.TELEGRAM_CHAT_ID, text }),
      },
    ),
  );
  console.log("Reminder:", result);
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  run().catch((e) => {
    console.error(e.message);
    process.exitCode = 1;
  });
