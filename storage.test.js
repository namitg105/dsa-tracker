import test from "node:test";
import assert from "node:assert/strict";
import { initial, validate, csv } from "./storage.js";
test("round trip preserves stable IDs and timestamps", () => {
  const s = initial();
  s.attempts.push({
    id: "a",
    problemId: s.problems[0].id,
    at: "2026-01-01T00:00:00Z",
    mode: "learn",
    minutes: 20,
    outcome: "failed",
  });
  assert.deepEqual(validate(JSON.parse(JSON.stringify(s))), s);
  for (const bad of [
    { ...s, attempts: [...s.attempts, ...s.attempts] },
    { ...s, problems: [] },
    { ...s, settings: { ...s.settings, intervals: [-1] } },
  ])
    assert.throws(() => validate(bad));
});
test("spreadsheet cells escape formulas and preserve quoted text", () =>
  assert.equal(csv([{ a: "=1", b: 'a"b' }]), '"a","b"\r\n"\'=1","a""b"'));
