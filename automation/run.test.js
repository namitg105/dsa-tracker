import test from "node:test";
import assert from "node:assert/strict";
import { connect } from "../cloud.js";
import { initial } from "../storage.js";
import { syncSheets, deliverOnce, tabs, reminder } from "./run.js";
const reply = (data, status = 200) =>
  new Response(JSON.stringify(data), { status });
test("version conflict is surfaced with no destructive overwrite", async () => {
  const calls = [];
  const api = await connect(
    "https://example.test",
    "public",
    "a",
    "b",
    async (url, options) => {
      calls.push([url, options]);
      return url.includes("/auth/")
        ? reply({ access_token: "mock", user: { id: "1" } })
        : reply({}, 409);
    },
  );
  await assert.rejects(api.push(initial(), 3), (e) => e.status === 409);
  assert.equal(JSON.parse(calls[1][1].body).revision, 4);
  assert.equal(calls[1][1].headers.Authorization, "Bearer mock");
  assert.equal(calls.length, 2);
});
test("spreadsheets retain text cells and retry identical changes without appending", async () => {
  const desired = {
    Problems: [
      ["id", "title"],
      ["1", "=test"],
    ],
  };
  let before = [["id", "title"]],
    updates = 0;
  async function request(url, opts) {
    if (url.includes("?fields"))
      return reply({ sheets: [{ properties: { title: "Problems" } }] });
    if (url.includes("batchGet"))
      return reply({ valueRanges: [{ values: before }] });
    const patch = JSON.parse(opts.body);
    assert.equal(patch.valueInputOption, "RAW");
    assert.equal(patch.data[0].range, "Problems!A2");
    updates++;
    before = desired.Problems;
    return reply({});
  }
  assert.equal(await syncSheets("id", "token", desired, request), 1);
  assert.equal(await syncSheets("id", "token", desired, request), 0);
  assert.equal(updates, 1);
  await assert.rejects(
    syncSheets("id", "token", desired, async () => reply({}, 503)),
    /503/,
  );
});
test("scheduler opts in and respects local hours and duplicate reservations", async () => {
  const state = initial();
  state.settings.timezone = "UTC";
  const now = new Date("2026-01-01T08:30:00Z");
  assert.equal(reminder(state, now, {}), null);
  assert.equal(
    reminder(state, new Date("2026-01-01T22:00:00Z"), {
      TELEGRAM_ENABLED: "true",
    }),
    null,
  );
  const message = reminder(state, now, { TELEGRAM_ENABLED: "true" });
  assert.match(message.key, /2026-01-01/);
  let claimed = false,
    sends = 0;
  const rest = async (path, method) => {
    if (method === "POST") {
      if (claimed) throw Object.assign(Error(), { status: 409 });
      claimed = true;
    }
  };
  const send = async () => {
    sends++;
  };
  await deliverOnce(rest, message, send);
  await deliverOnce(rest, message, send);
  assert.equal(sends, 1);
  const sheets = tabs(state, now, 1);
  assert.equal(sheets["02_All_Problems"].length, state.problems.length + 1);
});
test("Sheets creates and expands grids for long histories and avoids blank-cell rewrites", async () => {
  const rows = Array.from({ length: 1001 }, (_, i) => [
    String(i),
    ...Array(27).fill(""),
    "memo",
  ]);
  const actions = [];
  async function request(url, opts) {
    if (url.includes("?fields"))
      return reply({
        sheets: [
          {
            properties: {
              title: "History",
              sheetId: 9,
              gridProperties: { rowCount: 1000, columnCount: 26 },
            },
          },
        ],
      });
    if (url.includes("batchGet"))
      return reply({ valueRanges: [{ values: rows }, { values: [["id"]] }] });
    actions.push(JSON.parse(opts.body));
    return reply({});
  }
  assert.equal(
    await syncSheets(
      "id",
      "token",
      { History: rows, Notes: [["id", ""]] },
      request,
    ),
    0,
  );
  assert.deepEqual(actions[0].requests, [
    { appendDimension: { sheetId: 9, dimension: "ROWS", length: 1 } },
    { appendDimension: { sheetId: 9, dimension: "COLUMNS", length: 3 } },
    {
      addSheet: {
        properties: {
          title: "Notes",
          gridProperties: { rowCount: 1, columnCount: 2 },
        },
      },
    },
  ]);
  assert.equal(actions.length, 1);
});
test("revision tab includes deferred due reviews but excludes fresh problems", () => {
  const state = initial();
  state.settings.timezone = "UTC";
  const now = new Date("2026-02-02T10:00:00Z");
  assert.equal(tabs(state, now, 1)["04_Revision_Queue"].length, 1);
  const p = state.problems.find((x) => x.kind === "problem");
  p.completedOn = "2026-02-01";
  state.settings.minutes = 0;
  const queue = tabs(state, now, 1)["04_Revision_Queue"];
  assert.equal(queue.length, 2);
  assert.equal(queue[1][0], p.id);
});
test("reject private Supabase keys before requesting login", async () => {
  await assert.rejects(
    connect("https://example.test", "sb_secret_test", "a", "b", () =>
      assert.fail(),
    ),
    /publishable/,
  );
});
