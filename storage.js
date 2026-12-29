export const defaults = {
  name: "",
  timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "Asia/Kolkata",
  deadline: "",
  minutes: 60,
  weekendMinutes: 90,
  gap: 7,
  passes: 2,
  daily: 1,
  theme: "system",
  planningMode: "rolling",
  weeklyDay: 0,
  weeklyMinutes: 150,
  language: "C++",
  intervals: [1, 3, 7, 14, 30, 60, 90],
};
const seeds = [
  [
    "Sum of array elements",
    "Arrays",
    "Array traversal",
    "https://takeuforward.org/practice/dsa/sum-of-array-elements",
  ],
  ["Two Sum", "Arrays", "Hashing", "https://leetcode.com/problems/two-sum/"],
  [
    "Move Zeroes",
    "Arrays",
    "Two pointers",
    "https://leetcode.com/problems/move-zeroes/",
  ],
  [
    "Binary Search",
    "Binary search",
    "Binary search",
    "https://leetcode.com/problems/binary-search/",
  ],
  [
    "Search Insert Position",
    "Binary search",
    "Lower bound",
    "https://leetcode.com/problems/search-insert-position/",
  ],
  [
    "Linked List Cycle",
    "Linked lists",
    "Fast and slow pointers",
    "https://leetcode.com/problems/linked-list-cycle/",
  ],
];
export function initial() {
  return {
    version: 1,
    settings: { ...defaults },
    problems: seeds.map(([title, topic, pattern, url], i) => ({
      id: "starter-" + (i + 1),
      title,
      topic,
      pattern,
      url,
      order: i + 1,
      sheet: "Starter selection",
      difficulty: "Easy",
    })),
    attempts: [],
  };
}
export function validate(s) {
  if (
    !s ||
    s.version !== 1 ||
    !Array.isArray(s.problems) ||
    !Array.isArray(s.attempts) ||
    !s.settings ||
    typeof s.settings !== "object"
  )
    throw Error("Expected a complete DSA OS version 1 backup.");
  for (const list of [s.problems, s.attempts])
    if (
      list.some((x) => !x || typeof x.id !== "string" || !x.id) ||
      new Set(list.map((x) => x.id)).size !== list.length
    )
      throw Error("Missing or duplicate identifiers.");
  const ids = new Set(s.problems.map((p) => p.id));
  if (
    s.problems.some(
      (p) =>
        typeof p.title !== "string" ||
        !p.title ||
        (p.url && !/^https?:\/\//i.test(p.url)),
    )
  )
    throw Error("Invalid problem title or practice URL.");
  if (
    s.attempts.some(
      (a) =>
        !ids.has(a.problemId) ||
        !Number.isFinite(Date.parse(a.at)) ||
        ![
          "independent",
          "minor",
          "major",
          "editorial",
          "video",
          "failed",
        ].includes(a.outcome),
    )
  )
    throw Error("Invalid or orphaned attempt.");
  new Intl.DateTimeFormat("en", { timeZone: s.settings.timezone });
  return s;
}
export function openStore() {
  return new Promise((ok, fail) => {
    const r = indexedDB.open("dsa-os-personal", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("workspace");
    r.onsuccess = () => ok(r.result);
    r.onerror = () => fail(r.error);
  });
}
export function read(db) {
  return new Promise((ok, fail) => {
    const r = db
      .transaction("workspace")
      .objectStore("workspace")
      .get("active");
    r.onsuccess = () => ok(r.result);
    r.onerror = () => fail(r.error);
  });
}
export function write(db, value, revision) {
  return new Promise((ok, fail) => {
    const tx = db.transaction("workspace", "readwrite");
    const store = tx.objectStore("workspace");
    const req = store.get("active");
    req.onsuccess = () => {
      if ((req.result?.revision || 0) !== revision) {
        tx.abort();
        return;
      }
      store.put({ revision: revision + 1, value }, "active");
    };
    tx.oncomplete = () => ok(revision + 1);
    tx.onabort = () =>
      fail(
        Error(
          "Save blocked. Another tab may have changed this workspace. Export your draft before reloading.",
        ),
      );
    tx.onerror = () => fail(tx.error);
  });
}
export function download(name, content, type = "application/json") {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export function csv(rows) {
  const keys = [...new Set(rows.flatMap(Object.keys))];
  const cell = (v) => {
    const s = typeof v === "object" ? JSON.stringify(v) : String(v ?? "");
    return (
      '"' +
      (/^[\s]*[=+@\-]|^[\t\r]/.test(s) ? "'" : "") +
      s.replaceAll('"', '""') +
      '"'
    );
  };
  return [keys, ...rows.map((r) => keys.map((k) => r[k]))]
    .map((row) => row.map(cell).join(","))
    .join("\r\n");
}
