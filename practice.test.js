import test from "node:test";
import assert from "node:assert/strict";
import { parseRows, reconcile } from "./practice.js";
import { workbookData, templateData, readCurriculumExcel } from "./workbook.js";
import { initial } from "./storage.js";
import { read } from "./vendor-xlsx.js";

test("CSV and pasted rows retain escaped quotes, commas, tabs and practice URLs", () => {
  assert.deepEqual(
    parseRows('name,url\n"Find ""x"", twice",https://example.org/p'),
    [{ title: 'Find "x", twice', url: "https://example.org/p" }],
  );
  assert.equal(parseRows("Two Sum https://example.org/a")[0].title, "Two Sum");
  assert.equal(
    parseRows("Two Sum\thttps://example.org/a")[0].url,
    "https://example.org/a",
  );
  for (const text of [
    "",
    "title,url\n,https://example.org",
    'title,url\n"x,',
    "title,url\nby title,javascript:alert(1)",
  ])
    assert.throws(() => parseRows(text));
});
test("stable IDs and same-sheet canonical URLs reconcile updates without erasing omitted rows", () => {
  const p = [
    { id: "a", title: "First", url: "https://example.org/1", sheet: "Primary" },
    { id: "b", title: "Second", sheet: "Primary" },
  ];
  const r = reconcile(
    p,
    parseRows("title,url\nRenamed,https://example.org/1"),
    "Primary",
  );
  assert.equal(r.updated, 1);
  assert.equal(r.result[0].id, "a");
  assert.equal(r.result.length, 2);
  assert.equal(p[0].title, "First");
  assert.equal(
    reconcile(
      r.result,
      parseRows("title,url\nRenamed,https://example.org/1"),
      "Primary",
    ).duplicates,
    1,
  );
  assert.throws(() =>
    reconcile(
      p,
      parseRows("id,title,url\nb,Other,https://example.org/1"),
      "Primary",
    ),
  );
  assert.equal(
    reconcile(p, parseRows("Extra\thttps://example.org/2"), "Other", false)
      .result[2].primary,
    false,
  );
});
test("Excel workbook contains readable historical rows and literal formula-like user input", async () => {
  const s = initial();
  s.problems[0].title = "=1+1";
  s.attempts = [
    {
      id: "attempt-1",
      problemId: s.problems[0].id,
      at: "2026-01-01T08:30:00Z",
      mode: "learn",
      outcome: "failed",
      notes: "=1+1",
      minutes: 5,
      confidence: 2,
    },
  ];
  const bytes = await workbookData(s),
    book = read(bytes, { type: "array" }),
    attempt = book.Sheets["03_Attempt_History"];
  assert.equal(book.SheetNames.length, 14);
  const cell = Object.values(attempt).find((c) => c.v === "=1+1");
  assert.equal(cell.t, "s");
  assert.equal(cell.f, undefined);
  const restored = parseRows(await readCurriculumExcel(bytes));
  assert.equal(restored[0].title, "=1+1");
  assert.equal(restored[0].id, s.problems[0].id);
  assert.deepEqual(
    parseRows(await readCurriculumExcel(await templateData())),
    [],
  );
});
