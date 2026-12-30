import test from "node:test";
import assert from "node:assert/strict";
import { curriculum, installCurriculum } from "./a2z.js";
import { progress, stats, plan } from "./engine.js";
import { initial } from "./storage.js";
test("public syllabus has unique links, 20 sections and 453 practice questions", () => {
  const entries = curriculum();
  assert.equal(new Set(entries.map((p) => p.id)).size, 511);
  assert.equal(new Set(entries.map((p) => p.url)).size, 511);
  assert.equal(new Set(entries.map((p) => p.step)).size, 20);
  assert.equal(entries.filter((p) => p.kind === "problem").length, 453);
  assert.equal(entries.filter((p) => p.kind === "theory").length, 42);
  assert.equal(entries.filter((p) => p.kind === "contest").length, 16);
  for (const p of entries)
    assert.equal(new URL(p.url).origin, "https://takeuforward.org");
  assert.equal(stats(initial()).total, 453);
});
test("migrate starter work once, preserving existing history and personal metadata", () => {
  const state = {
    problems: [
      {
        id: "starter-2",
        sheet: "Starter selection",
        title: "Two Sum",
        notes: "Personal",
      },
    ],
    attempts: [{ id: "a", problemId: "starter-2" }],
  };
  assert.equal(installCurriculum(state), true);
  assert.equal(installCurriculum(state), false);
  assert.equal(state.problems.length, 511);
  assert.equal(state.problems[0].notes, "Personal");
  assert.equal(state.attempts[0].problemId, state.problems[0].id);
});
test("manual completion counts once without changing practice or streak history", () => {
  const state = initial(),
    p = state.problems.find((x) => x.kind === "problem");
  state.problems = [p];
  state.settings.timezone = "UTC";
  p.completedOn = "2026-01-01";
  const now = new Date("2026-01-02T10:00:00Z");
  assert.equal(stats(state, now).pass1, 1);
  assert.equal(stats(state, now).streak, 0);
  assert.equal(plan(state, now)[0].mode, "review");
  const review = {
    id: "b",
    at: "2026-01-08T10:00:00Z",
    mode: "review",
    blind: true,
    revisionType: "full",
    outcome: "independent",
    problemId: p.id,
  };
  assert.equal(progress(p, [review], state.settings).pass2, true);
  assert.equal(
    progress(p, [{ ...review, at: "2026-01-07T10:00:00Z" }], state.settings)
      .pass2,
    false,
  );
  assert.equal(
    progress(p, [{ ...review, reveals: ["pattern"] }], state.settings).pass2,
    false,
  );
  delete p.completedOn;
  assert.equal(stats(state, now).pass1, 0);
});
