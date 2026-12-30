import test from "node:test";
import assert from "node:assert/strict";
import {
  patterns,
  records,
  representatives,
  localDay,
  reviewItems,
} from "./knowledge-model.js";
const problems = ["a", "b", "c"].map((id, i) => ({
  id,
  title: id,
  order: i,
  pattern: "Binary search",
}));
const attempts = [
  { problemId: "b", outcome: "independent", at: "2026-01-10T19:00:00Z" },
  { problemId: "c", outcome: "failed", at: "2026-01-10T19:00:00Z" },
];
test("local calendar honors Indian midnight", () =>
  assert.equal(localDay(attempts[0].at, "Asia/Kolkata"), "2026-01-11"));
test("representatives favor independent foundation and challenging variant", () =>
  assert.deepEqual(
    representatives(problems, attempts, { name: "Binary search" }).map(
      (p) => p.id,
    ),
    ["b", "c"],
  ));
test("manual variation pin stays distinct", () =>
  assert.deepEqual(
    representatives(problems, attempts, {
      name: "Binary search",
      pins: ["", "b"],
    }).map((p) => p.id),
    ["a", "b"],
  ));
test("sparse coverage leaves an open representative slot", () =>
  assert.equal(
    representatives(problems.slice(0, 1), [], { name: "Binary search" })[1],
    undefined,
  ));
test("rotating review deduplicates representative and weekly obligations", () => {
  const items = reviewItems(
    { problems, attempts, settings: { timezone: "Asia/Kolkata" } },
    "2026-01-11",
    false,
  );
  assert.equal(items.filter((x) => x.key === "detail/c").length, 1);
  assert.ok(items.some((x) => x.label === "Binary search"));
});
test("starter fields survive sparse personal edits", () =>
  assert.equal(
    records(patterns, {
      [patterns[0].id]: { id: patterns[0].id, notes: "hi" },
    })[0].name,
    patterns[0].name,
  ));

import { renderKnowledge } from "./knowledge.js";
import { initial } from "./storage.js";

test("all knowledge views render with empty attempt history and populated records", () => {
  const state = initial();
  const root = { innerHTML: "", querySelector: () => ({}) };
  const ctx = {
    root,
    state,
    go() {},
    save() {},
    toast() {},
    esc: (s) => String(s).replaceAll("<", "&lt;"),
  };
  for (const page of [
    "notebook",
    "algorithms",
    "mistakes",
    "teach",
    "weekly",
    "monthly",
    "interview",
    "analytics",
    "planner",
    "calendar",
  ]) {
    renderKnowledge(ctx, page);
    assert.match(root.innerHTML, /<h1>.+?<\/h1>/);
    assert.doesNotMatch(root.innerHTML, /\[object Object\]|NaN/);
  }
  renderKnowledge(ctx, "notebook", "pattern-8");
  assert.match(root.innerHTML, /Representative problems/);
  renderKnowledge(ctx, "algorithms", "alg-bounds");
  assert.match(root.innerHTML, /O\(log n\)/);
  state.attempts.push({
    id: "sample",
    problemId: state.problems[0].id,
    at: "2026-04-01T12:00:00Z",
    mode: "learn",
    outcome: "failed",
    difficulty: "hard",
    mistake: "<unsafe>",
    minutes: 9,
  });
  renderKnowledge(ctx, "mistakes");
  assert.match(root.innerHTML, /&lt;unsafe>/);
  renderKnowledge(ctx, "analytics");
  assert.match(root.innerHTML, /Last 14 attempts/);
});
