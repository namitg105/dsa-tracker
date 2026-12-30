import { progress, localDay, stats } from "./engine.js";
import { download } from "./storage.js";

export const headers = [
  "id",
  "title",
  "url",
  "step",
  "topic",
  "subtopic",
  "pattern",
  "difficulty",
  "platform",
  "sheet",
  "order",
  "kind",
];
const scalar = (value) =>
  typeof value === "object" && value !== null
    ? JSON.stringify(value)
    : (value ?? "");
function rowsFrom(records) {
  return Object.entries(records || {}).map(([id, record]) => ({
    id,
    ...record,
  }));
}
async function createWorkbook(tabs) {
  const x = await import("./vendor-xlsx.js"),
    book = x.utils.book_new();
  for (const [name, records, columns] of tabs) {
    const keys = [
      ...new Set([...(columns || []), ...records.flatMap(Object.keys)]),
    ];
    const grid = [keys, ...records.map((r) => keys.map((k) => scalar(r[k])))];
    const sheet = x.utils.aoa_to_sheet(grid);
    if (keys.length) {
      sheet["!autofilter"] = {
        ref: x.utils.encode_range({
          s: { r: 0, c: 0 },
          e: { r: records.length, c: keys.length - 1 },
        }),
      };
      sheet["!cols"] = keys.map((k, i) => ({
        wch: Math.min(
          50,
          Math.max(
            12,
            k.length + 2,
            ...grid.slice(1, 60).map((r) => String(r[i]).length + 1),
          ),
        ),
      }));
    }
    x.utils.book_append_sheet(book, sheet, name);
  }
  return x.write(book, { type: "array", bookType: "xlsx", compression: true });
}
export async function workbookData(state) {
  const snapshot = stats(state, new Date()),
    knowledge = state.knowledge || {};
  const reviews = state.problems
    .map((p) => ({
      id: p.id,
      title: p.title,
      ...progress(p, state.attempts, state.settings),
    }))
    .map(({ events, first, last, second, ...r }) => r);
  const days = new Map();
  for (const a of state.attempts) {
    const day = localDay(a.at, state.settings.timezone);
    const r = days.get(day) || { day, attempts: 0, minutes: 0, independent: 0 };
    r.attempts++;
    r.minutes += Number(a.minutes) || 0;
    r.independent += Number(a.outcome === "independent");
    days.set(day, r);
  }
  return createWorkbook([
    [
      "01_Dashboard",
      Object.entries(snapshot)
        .filter(([, v]) => typeof v !== "object")
        .map(([metric, value]) => ({ metric, value })),
    ],
    ["02_All_Problems", state.problems, headers],
    [
      "03_Attempt_History",
      state.attempts,
      ["id", "problemId", "at", "outcome"],
    ],
    ["04_Revision_Queue", reviews, ["id", "title", "due"]],
    ["05_Pattern_Notebook", rowsFrom(knowledge.patterns), ["id", "notes"]],
    ["06_Algorithm_Notebook", rowsFrom(knowledge.algorithms), ["id", "notes"]],
    ["07_Mistake_Journal", rowsFrom(knowledge.mistakes), ["id", "category"]],
    [
      "08_Daily_Progress",
      [...days.values()].sort((a, b) => a.day.localeCompare(b.day)),
      ["day", "attempts", "minutes", "independent"],
    ],
    ["09_Notebook_Reviews", rowsFrom(knowledge.reviews), ["id"]],
    ["10_Mock_Interviews", rowsFrom(knowledge.interviews), ["id"]],
    [
      "11_Pass_1",
      reviews.map(({ id, title, pass1 }) => ({ id, title, qualified: pass1 })),
    ],
    [
      "12_Pass_2",
      reviews.map(({ id, title, pass2 }) => ({ id, title, qualified: pass2 })),
    ],
    [
      "13_Settings",
      Object.entries(state.settings).map(([setting, value]) => ({
        setting,
        value,
      })),
    ],
    ["14_Explanations", rowsFrom(knowledge.explanations), ["id"]],
  ]);
}
export async function exportWorkbook(state) {
  download(
    "dsa-os-workbook.xlsx",
    await workbookData(state),
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  );
}
export async function templateData() {
  return createWorkbook([["Curriculum", [], headers]]);
}
export async function exportTemplate() {
  download(
    "curriculum-template.xlsx",
    await templateData(),
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  );
}
export async function readCurriculumExcel(buffer) {
  if (buffer.byteLength > 8 * 1024 * 1024)
    throw Error("Use a workbook under 8 MB.");
  const x = await import("./vendor-xlsx.js"),
    book = x.read(buffer, { type: "array", sheetRows: 20002 });
  const sheet =
    book.Sheets[
      book.SheetNames.includes("02_All_Problems")
        ? "02_All_Problems"
        : book.SheetNames[0]
    ];
  if (!sheet || !sheet["!ref"])
    throw Error("No curriculum rows in the workbook.");
  const range = x.utils.decode_range(sheet["!fullref"] || sheet["!ref"]);
  if (range.e.r > 20000 || range.e.c > 100)
    throw Error("Use at most 20,000 rows and 100 columns.");
  return x.utils.sheet_to_csv(sheet, { blankrows: false });
}
