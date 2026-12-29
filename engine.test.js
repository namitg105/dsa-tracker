import test from "node:test";
import assert from "node:assert/strict";
import { progress, stats, plan, localDay } from "./engine.js";
const p = { id: "a", title: "Find a pair", pattern: "Hashing", order: 1 };
const s = { timezone: "UTC", minutes: 60, deadline: "2026-02-15" };
function attempt(day, extra = {}) {
  return {
    id: "log-" + day,
    at: day + "T12:00:00Z",
    problemId: p.id,
    meaningful: true,
    outcome: "independent",
    mode: "learn",
    minutes: 20,
    confidence: 4,
    ...extra,
  };
}
const state = (attempts = [], settings = s) => ({
  problems: [p],
  attempts,
  settings,
});
const a = attempt("2026-01-01");
const review = (day, extra = {}) =>
  attempt(day, { mode: "review", rating: "good", ...extra });
test("new failures schedule next-day recall and do not solve", () => {
  const r = progress(p, [{ ...a, outcome: "failed" }], s);
  assert.equal(r.due, "2026-01-02");
  assert.equal(r.pass1, false);
});
test("delayed independent recall advances from latest review", () => {
  const r = progress(p, [a, review("2026-01-02"), review("2026-01-05")], s);
  assert.equal(r.interval, 7);
  assert.equal(r.previousInterval, 3);
  assert.equal(r.due, "2026-01-12");
});
test("assisted and conceptual ratings cannot advance stage", () => {
  for (const patch of [
    { outcome: "video" },
    { reveals: ["pattern"] },
    { revisionType: "flash" },
  ])
    assert.equal(
      progress(p, [a, review("2026-01-02", { rating: "easy", ...patch })], s)
        .stage,
      0,
    );
});
test("failed recall resets stage and records lapse", () => {
  const r = progress(
    p,
    [a, review("2026-01-02"), review("2026-01-05", { rating: "again" })],
    s,
  );
  assert.equal(r.stage, 0);
  assert.equal(r.lapses, 1);
  assert.equal(r.due, "2026-01-06");
});
test("second pass requires explicit blind eligibility and distinct full success", () => {
  const pass = (d, v) =>
    progress(p, [a, review(d, { blind: true, revisionType: "full", ...v })], s)
      .pass2;
  assert.equal(pass("2026-01-07"), false);
  assert.equal(pass("2026-01-08"), true);
  for (const patch of [
    { blind: false },
    { outcome: "minor" },
    { revisionType: "flash" },
    { reveals: ["hint"] },
  ])
    assert.equal(pass("2026-01-08", patch), false);
  assert.equal(
    progress(p, [{ ...a, verified: true, outcome: "video" }], s).pass1,
    true,
  );
});
test("due review and second pass deduplicate; repeated plans identical", () => {
  const st = state([a]),
    now = new Date("2026-01-10");
  const tasks = plan(st, now);
  assert.deepEqual(tasks, plan(st, now));
  assert.equal(tasks.length, 1);
  assert.equal(tasks[0].obligations.length, 2);
  assert.equal(plan(st, now, "busy")[0].revisionType, "flash");
});
test("local calendar follows midnight and daylight saving boundaries", () => {
  assert.equal(localDay("2026-01-01T19:00:00Z", "Asia/Kolkata"), "2026-01-02");
  assert.equal(
    localDay("2026-03-08T07:30:00Z", "America/New_York"),
    "2026-03-08",
  );
});
test("streaks accept meaningful failures and preserve recovery history", () => {
  const st = state([a, attempt("2026-01-02", { outcome: "failed" })]);
  assert.equal(stats(st, new Date("2026-01-03")).streak, 2);
  const r = stats(st, new Date("2026-02-03"));
  assert.equal(r.streak, 0);
  assert.equal(r.longest, 2);
  assert.equal(r.recovery, "diagnostic");
  assert.equal(r.pass1, 1);
  assert.match(r.weak, /1\/2/);
});
test("projection respects separation, days unavailable and curriculum size", () => {
  const now = new Date("2026-01-01T10:00:00Z");
  const r = stats(state(), now);
  assert.equal(r.remaining, 2);
  assert.equal(r.projected, "2026-01-08");
  const off = stats(state([], { ...s, weekdays: [] }), now);
  assert.equal(off.feasible, false);
  assert.equal(off.pace, null);
  assert.equal(off.projected, null);
  const complete = stats(
    state([a, review("2026-01-08", { mode: "pass2", blind: true })]),
    new Date("2026-02-01"),
  );
  assert.equal(complete.remaining, 0);
});
test("correction recomputes mastery and qualification from surviving records", () => {
  const b = review("2026-01-08", { blind: true, revisionType: "full" });
  assert.equal(progress(p, [a, b], s).mastery, "Retained");
  assert.equal(progress(p, [b], s).pass2, false);
});
test("manual review dates apply only to the latest attempt and feed the queue", () => {
  const p = {
    id: "x",
    title: "Test",
    reviewOverride: { attemptId: "a", due: "2026-01-08" },
  };
  const a = {
    id: "a",
    problemId: "x",
    mode: "learn",
    outcome: "failed",
    at: "2026-01-01T00:00:00Z",
    minutes: 10,
  };
  const settings = { timezone: "UTC", minutes: 60, weekendMinutes: 60 };
  const state = { problems: [p], attempts: [a], settings };
  assert.equal(progress(p, [a], settings).due, "2026-01-08");
  assert.equal(plan(state, new Date("2026-01-02T12:00:00Z")).length, 0);
  assert.equal(plan(state, new Date("2026-01-08T12:00:00Z")).length, 1);
  assert.equal(
    progress(p, [a, { ...a, id: "b", at: "2026-01-03T00:00:00Z" }], settings)
      .due,
    "2026-01-04",
  );
});
