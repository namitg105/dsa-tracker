import {
  patterns,
  algorithms,
  localDay,
  shift,
  linked,
  representatives,
  records,
  reviewItems,
} from "./knowledge-model.js";
import { stats, progress } from "./engine.js";

const fields = {
  clue: "Recognition clues / intuition",
  invariant: "Core invariant and preconditions",
  limits: "When this fails / counterexample",
  variation: "Common variations",
  pseudo: "Pseudocode",
  code: "Implementation template",
  complexity: "Time and space complexity",
  edges: "Mistakes and edge cases",
  notes: "Personal notes",
  trigger: "Recognition card prompt",
  answer: "Card answer",
};
const explain = [
  "Problem in your own words",
  "Pattern and why it applies",
  "Brute force",
  "Optimization and proof",
  "Time and space complexity",
  "Edge cases",
  "Alternatives and trade-offs",
];
const rubric = [
  "Understanding",
  "Pattern recognition",
  "Brute force",
  "Optimization",
  "Correctness",
  "Coding",
  "Complexity",
  "Edge cases",
  "Communication",
  "Time management",
];
const mistakeTypes = [
  "Recognition",
  "Misread constraints",
  "Wrong algorithm",
  "Missing invariant",
  "Incorrect base case",
  "Off-by-one",
  "Overflow",
  "Indexing",
  "Missed edge case",
  "Time limit",
  "Incorrect complexity",
  "Communication",
  "Speed",
  "Hint dependency",
];
const comparisons = [
  [
    "Sliding window / two pointers",
    "A sliding window maintains a contiguous range as its endpoints move. Opposing two pointers can select elements that are far apart.",
  ],
  [
    "BFS / DFS",
    "BFS explores by distance in hops. DFS explores a path before backtracking.",
  ],
  [
    "Greedy / dynamic programming",
    "Greedy commits to a choice justified by a proof. Dynamic programming compares outcomes of alternative choices.",
  ],
  [
    "Binary search / search on answer",
    "One finds a boundary in sorted data. The other searches possible answers using a monotonic decision test.",
  ],
  [
    "Subarray / subsequence",
    "A subarray is contiguous. A subsequence may skip elements while preserving order.",
  ],
  [
    "Heap / sorting",
    "A heap supports incremental extremes. Sorting provides the full order.",
  ],
  [
    "Memoization / tabulation",
    "Memoization caches recursively requested states. Tabulation computes states in a chosen dependency order.",
  ],
];
const idNew = () => crypto.randomUUID();
const total = (values) => values.reduce((a, b) => a + b, 0);
const average = (values) =>
  values.length ? Math.round(total(values) / values.length) : 0;
const percent = (n, d) => (d ? Math.round((100 * n) / d) + "%" : "—");

export function renderKnowledge(ctx, page, id) {
  const { root, state, esc, go, save, toast } = ctx;
  const e = (v) => esc(String(v ?? ""));
  const k = (state.knowledge ??= {});
  for (const key of [
    "patterns",
    "algorithms",
    "mistakes",
    "reviews",
    "interviews",
    "explanations",
  ])
    k[key] ??= {};
  const { attempts, settings } = state;
  const problems = state.problems.filter(
    (p) => !p.archived && !["theory", "contest"].includes(p.kind || p.type),
  );
  const today = localDay(new Date(), settings.timezone);
  const rerender = () => renderKnowledge(ctx, page, id);
  const persist = () => {
    const pending = save();
    rerender();
    return pending;
  };
  const uid = (v) => e(v);
  const options = (items, val) =>
    items
      .map(
        ([value, label]) =>
          '<option value="' +
          e(value) +
          '" ' +
          (value === val ? "selected" : "") +
          ">" +
          e(label) +
          "</option>",
      )
      .join("");
  const nav = (route, label, target = "") =>
    '<button type="button" class="kn-link" data-go="' +
    e(route) +
    '" data-id="' +
    uid(target) +
    '">' +
    e(label) +
    "</button>";
  const action = (key, label, primary = false) =>
    '<button type="button" class="' +
    (primary ? "kn-primary" : "") +
    '" data-act="' +
    key +
    '">' +
    e(label) +
    "</button>";
  const pick = (name, label, items, val) =>
    "<label>" +
    e(label) +
    '<select name="' +
    name +
    '">' +
    options(items, val) +
    "</select></label>";
  const field = (name, label, value = "", type = "text") =>
    "<label>" +
    e(label) +
    '<input type="' +
    type +
    '" name="' +
    name +
    '" value="' +
    e(value) +
    '"></label>';
  const noteField = (name, label, value = "") =>
    "<label>" +
    e(label) +
    '<textarea name="' +
    name +
    '" rows="3">' +
    e(value) +
    "</textarea></label>";
  const section = (title, body) =>
    '<section class="kn-card"><h2>' + e(title) + "</h2>" + body + "</section>";
  const metric = (v, label) =>
    "<div><strong>" + e(v) + "</strong><small>" + e(label) + "</small></div>";
  const problemChoices = problems.map((p) => [p.id, p.title]);
  const actions = {},
    forms = {};
  let title = "",
    subtitle = "",
    body = "",
    tabs = "";
  if (page === "notebook" || page === "algorithms") {
    const isPattern = page === "notebook",
      group = isPattern ? "patterns" : "algorithms",
      base = isPattern ? patterns : algorithms;
    const list = records(base, k[group]),
      record = list.find((n) => n.id === id);
    tabs =
      nav("notebook", "Patterns") +
      nav("algorithms", "Algorithms") +
      nav("mistakes", "Mistakes") +
      nav("teach", "Explain it back");
    title =
      record?.name || (isPattern ? "Pattern notebook" : "Algorithm notebook");
    subtitle =
      record?.topic ||
      (isPattern
        ? "Collect recognition clues and revisit representative problems."
        : "Keep the algorithms you want to reconstruct from memory.");
    if (!record) {
      body =
        '<form class="kn-inline" data-form="create"><input name="name" aria-label="New entry name" placeholder="New ' +
        (isPattern ? "pattern" : "algorithm") +
        ' name" required><input name="topic" aria-label="Topic" placeholder="Topic"><button>Add entry</button></form>';
      const names = new Set(list.map((r) => r.topic || "Personal"));
      for (const cat of names)
        body += section(
          cat,
          list
            .filter((r) => (r.topic || "Personal") === cat)
            .map(
              (r) =>
                '<div class="kn-row">' +
                nav(page, r.name, r.id) +
                "<span>" +
                e(
                  r.next
                    ? "Due " + r.next
                    : base.some((b) => b.id === r.id)
                      ? "Starter entry"
                      : "Personal entry",
                ) +
                "</span></div>",
            )
            .join(""),
        );
      if (isPattern)
        body += section(
          "Pattern comparisons",
          comparisons
            .map(
              ([a, b]) =>
                "<details><summary>" +
                e(a) +
                "</summary><p>" +
                e(b) +
                "</p></details>",
            )
            .join(""),
        );
      forms.create = (f) => {
        if (!f.name.trim()) return;
        const newId = idNew();
        k[group][newId] = {
          id: newId,
          name: f.name.trim(),
          topic: f.topic.trim() || "Personal",
        };
        save();
        go(page, newId);
      };
    } else {
      const built = base.find((n) => n.id === id);
      body =
        nav(page, "← All entries") +
        section(
          "Recall before reading",
          "<p>What tells you when to use this technique? State the invariant and one counterexample.</p><details><summary>Reveal recognition card</summary><p>" +
            e(
              record.trigger || record.clue || "Add a recognition clue below.",
            ) +
            "</p><strong>" +
            e(record.answer || record.invariant) +
            "</strong></details>" +
            action("review", "Record notebook review") +
            " <small>" +
            e(
              record.last
                ? "Last reviewed " + record.last
                : "No recorded reviews",
            ) +
            "</small>",
        );
      actions.review = () => {
        k[group][id] = {
          ...record,
          last: today,
          next: shift(today, 7),
          history: [...(record.history || []), new Date().toISOString()],
        };
        persist();
      };
      if (built)
        body +=
          '<details class="kn-card"><summary>Original starter explanation</summary><p>' +
          e(built.clue) +
          "</p><p>" +
          e(built.invariant) +
          "</p></details>";
      body += section(
        "Working notes",
        '<form data-form="note">' +
          field("name", "Name", record.name) +
          field("topic", "Topic", record.topic) +
          Object.entries(fields)
            .map(([key, label]) => noteField(key, label, record[key]))
            .join("") +
          '<button class="kn-primary">Save notes</button></form>',
      );
      forms.note = (f) => {
        if (!f.name.trim()) return;
        k[group][id] = { ...record, ...f };
        persist().then(
          () => toast("Notes saved"),
          () => {},
        );
      };
      if (isPattern) {
        const candidates = linked(problems, record);
        const reps = representatives(problems, attempts, record);
        body += section(
          "Representative problems",
          '<form data-form="pins">' +
            ["Foundation", "Variation"]
              .map(
                (label, i) =>
                  "<div>" +
                  pick(
                    "pin" + i,
                    label,
                    [
                      ["", "Automatic selection"],
                      ...candidates.map((p) => [p.id, p.title]),
                    ],
                    record.pins?.[i],
                  ) +
                  "<p>" +
                  (reps[i]
                    ? nav("detail", reps[i].title, reps[i].id)
                    : "Open slot") +
                  " · " +
                  (record.pins?.[i]
                    ? "Manually selected"
                    : i
                      ? "Prioritizes recorded friction and difficulty"
                      : "Prioritizes independent solves and lower friction") +
                  "</p></div>",
              )
              .join("") +
            "<button>Update representatives</button></form>",
        );
        forms.pins = (f) => {
          if (f.pin0 && f.pin0 === f.pin1)
            return toast("Choose two distinct problems");
          k[group][id] = { ...record, pins: [f.pin0, f.pin1] };
          persist();
        };
        body += section(
          "Associated problems",
          candidates.map((p) => nav("detail", p.title, p.id)).join(" ") ||
            "<p>Assign this pattern to a problem in the tracker.</p>",
        );
      }
      body += action("print", "Print personal cheatsheet");
      actions.print = () => window.print();
    }
  } else if (page === "mistakes") {
    title = "Mistake journal";
    subtitle = "Turn a specific error into a check for your next attempt.";
    const derived = attempts
      .filter((a) => a.mistake)
      .map((a) => ({
        id: "attempt-" + a.id,
        at: a.at,
        problemId: a.problemId,
        text: a.mistake,
        category: a.mistakeCategory || "Attempt reflection",
      }));
    const entries = records(derived, k.mistakes).sort((a, b) =>
      b.at.localeCompare(a.at),
    );
    body = section(
      "Record a mistake",
      '<form data-form="mistake">' +
        pick("problemId", "Problem", problemChoices) +
        '<label>Category<input name="category" required list="kn-categories"><datalist id="kn-categories">' +
        mistakeTypes.map((c) => "<option>" + e(c) + "</option>").join("") +
        "</datalist></label>" +
        noteField("text", "What went wrong?") +
        noteField("reason", "Why did it happen?") +
        noteField("fix", "Correct reasoning / how to avoid it") +
        "<button>Save mistake</button></form>",
    );
    forms.mistake = (f) => {
      if (!f.text.trim() || !f.problemId)
        return toast("Choose a problem and describe the mistake");
      const mid = idNew();
      k.mistakes[mid] = {
        id: mid,
        ...f,
        at: new Date().toISOString(),
        resolved: false,
      };
      persist();
    };
    body += section(
      "Recorded mistakes",
      entries
        .map((m, i) => {
          actions["resolve" + i] = () => {
            k.mistakes[m.id] = { ...m, resolved: !m.resolved };
            persist();
          };
          return (
            "<article><small>" +
            e(localDay(m.at, settings.timezone)) +
            " · " +
            e(m.category) +
            " · " +
            entries.filter((x) => x.category === m.category).length +
            " in category</small><h3>" +
            e(problems.find((p) => p.id === m.problemId)?.title) +
            "</h3><p>" +
            e(m.text) +
            "</p><p>" +
            e(m.fix) +
            "</p>" +
            action("resolve" + i, m.resolved ? "Reopen" : "Mark resolved") +
            " " +
            nav("blind", "Practice again", m.problemId) +
            "</article>"
          );
        })
        .join("") || "<p>Your recorded errors will appear here.</p>",
    );
  } else if (page === "teach") {
    title = "Explain it back";
    subtitle = "Teach the approach from memory, then assess your reasoning.";
    const grades = [
      "Needs work",
      "With prompting",
      "Clear and independent",
    ].map((x) => [x, x]);
    body = section(
      "Teaching session",
      '<form data-form="teach">' +
        pick("problemId", "Problem", problemChoices, id) +
        explain.map((v, i) => noteField("q" + i, v)).join("") +
        pick("rating", "Self-assessment", grades) +
        field("confidence", "Confidence (1–5)", "3", "range").replace(
          'type="range"',
          'type="range" min="1" max="5"',
        ) +
        "<button>Save explanation</button></form>",
    );
    forms.teach = (f) => {
      if (!f.problemId || !explain.some((_, i) => f["q" + i]?.trim()))
        return toast("Choose a problem and write your explanation");
      const aid = idNew();
      k.explanations[aid] = { id: aid, ...f, at: new Date().toISOString() };
      persist();
    };
    body += section(
      "Explanation history",
      Object.values(k.explanations)
        .reverse()
        .map(
          (x) =>
            "<details><summary>" +
            e(problems.find((p) => p.id === x.problemId)?.title) +
            " · " +
            e(x.rating) +
            " · " +
            e(localDay(x.at, settings.timezone)) +
            "</summary>" +
            explain
              .map((q, i) => "<p><b>" + e(q) + "</b> " + e(x["q" + i]) + "</p>")
              .join("") +
            "</details>",
        )
        .join("") || "<p>No explanations recorded.</p>",
    );
  } else if (page === "weekly" || page === "monthly") {
    const monthly = page === "monthly",
      weekDay = Number(settings.weeklyDay ?? 0);
    const weekday = new Date(today + "T12:00:00Z").getUTCDay();
    let end = monthly
      ? new Date(Date.UTC(+today.slice(0, 4), +today.slice(5, 7), 0))
          .toISOString()
          .slice(0, 10)
      : shift(
          today,
          (7 + (Number.isFinite(weekDay) ? weekDay : 0) - weekday) % 7,
        );
    if (monthly && settings.monthlyDay) {
      const target = Math.min(settings.monthlyDay, Number(end.slice(-2)));
      end = end.slice(0, 8) + String(target).padStart(2, "0");
      if (end < today) {
        const last = new Date(
          Date.UTC(+today.slice(0, 4), +today.slice(5, 7) + 1, 0),
        )
          .toISOString()
          .slice(0, 10);
        end =
          last.slice(0, 8) +
          String(
            Math.min(settings.monthlyDay, Number(last.slice(-2))),
          ).padStart(2, "0");
      }
    }
    title = monthly ? "Monthly review" : "Weekly review";
    subtitle =
      "Session ending " + end + ". Work through the queue in smaller blocks.";
    tabs = nav("weekly", "Weekly") + nav("monthly", "Monthly");
    const rid = page + "-" + end,
      review = k.reviews[rid] || {
        items: reviewItems(state, today, monthly),
        done: [],
      };
    const items = review.items;
    body = section(
      "Review session",
      '<div class="kn-metrics">' +
        metric(review.done.length + " / " + items.length, "Entries reviewed") +
        metric(
          monthly ? "30 min" : (settings.weeklyMinutes || 150) + " min",
          "Session budget",
        ) +
        "</div>" +
        items
          .map((x, i) => {
            const done = review.done.includes(x.key);
            actions["check" + i] = () => {
              const next = {
                ...review,
                done: done
                  ? review.done.filter((key) => key !== x.key)
                  : [...review.done, x.key],
              };
              k.reviews[rid] = next;
              if (!done && ["notebook", "algorithms"].includes(x.kind)) {
                const g = x.kind === "notebook" ? "patterns" : "algorithms";
                k[g][x.id] = {
                  ...records(
                    x.kind === "notebook" ? patterns : algorithms,
                    k[g],
                  ).find((n) => n.id === x.id),
                  last: today,
                  next: shift(today, 7),
                };
              }
              persist();
            };
            return (
              '<article class="kn-row"><div>' +
              nav(x.kind, x.label, x.id) +
              "<small>" +
              e(x.reason) +
              "</small></div>" +
              action("check" + i, done ? "Reviewed ✓" : "Mark reviewed") +
              "</article>"
            );
          })
          .join(""),
    );
    body += section(
      "Retention assessment",
      '<form data-form="reflection">' +
        noteField(
          "reflection",
          "What could you reconstruct, and what needs another attempt?",
          review.reflection,
        ) +
        "<button>Save reflection</button></form>",
    );
    forms.reflection = (f) => {
      k.reviews[rid] = { ...review, ...f };
      persist();
    };
  } else if (page === "interview") {
    title = "Mock interview";
    subtitle = "Practice a timed mixed set and score your own performance.";
    const active = k.activeInterview;
    if (!active) {
      body = section(
        "Configure a session",
        '<form data-form="start">' +
          field("minutes", "Duration (minutes)", 45, "number").replace(
            'type="number"',
            'type="number" min="1" max="300" required',
          ) +
          pick("pool", "Problem pool", [
            ["mixed", "Mixed problems"],
            ["weak", "Previously needed assistance"],
            ["unseen", "Never attempted"],
          ]) +
          pick(
            "count",
            "Problems in set",
            [1, 2, 3, 4].map((n) => [String(n), String(n)]),
          ) +
          '<button class="kn-primary">Start interview</button></form>',
      );
      forms.start = (f) => {
        const pool = problems.filter(
          (p) =>
            f.pool === "mixed" ||
            (f.pool === "weak"
              ? attempts.some(
                  (a) => a.problemId === p.id && a.outcome !== "independent",
                )
              : !attempts.some((a) => a.problemId === p.id)),
        );
        if (!pool.length)
          return toast("No matching problems. Try another pool.");
        for (let i = pool.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [pool[i], pool[j]] = [pool[j], pool[i]];
        }
        k.activeInterview = {
          id: idNew(),
          at: new Date().toISOString(),
          minutes: Number(f.minutes),
          ids: pool.slice(0, +f.count).map((p) => p.id),
        };
        persist();
      };
    } else {
      const end = new Date(Date.parse(active.at) + active.minutes * 60000);
      body = section(
        "Blind problem set",
        "<p>Finish by <strong>" +
          e(
            end.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
          ) +
          "</strong> · " +
          active.minutes +
          " minutes. Work without opening notes or hints.</p>" +
          active.ids
            .map((pid, i) => {
              const p = problems.find((x) => x.id === pid);
              return (
                "<article><small>Problem " +
                (i + 1) +
                "</small><h3>" +
                e(p?.title) +
                "</h3>" +
                (/^https?:\/\//i.test(p?.url)
                  ? '<a href="' +
                    e(p.url) +
                    '" target="_blank" rel="noopener noreferrer">Open problem ↗</a>'
                  : "") +
                "</article>"
              );
            })
            .join(""),
      );
      body += section(
        "Post-interview assessment",
        '<p>Rate each skill from 1 (needed guidance) to 5 (explained and verified independently).</p><form data-form="finish">' +
          rubric
            .map((v, i) =>
              pick("r" + i, v, [
                ["", "Choose a rating"],
                ...[1, 2, 3, 4, 5].map((n) => [String(n), String(n)]),
              ]),
            )
            .join("") +
          noteField("follow", "Which follow-up would you ask?") +
          noteField("notes", "What will you change next time?") +
          "<button>Finish and save</button></form>",
      );
      forms.finish = (f) => {
        if (rubric.some((_, i) => !f["r" + i]))
          return toast("Rate each skill before finishing");
        k.interviews[active.id] = {
          ...active,
          ...f,
          finished: new Date().toISOString(),
        };
        delete k.activeInterview;
        persist();
      };
    }
    body += section(
      "Past interviews",
      Object.values(k.interviews)
        .reverse()
        .map(
          (x) =>
            "<article><b>" +
            e(localDay(x.at, settings.timezone)) +
            " · " +
            e(x.minutes) +
            " minutes</b><p>Next practice focus · " +
            e(
              rubric
                .slice()
                .sort(
                  (a, b) =>
                    +x["r" + rubric.indexOf(a)] - x["r" + rubric.indexOf(b)],
                )[0],
            ) +
            "</p><p>" +
            e(x.notes) +
            "</p></article>",
        )
        .join("") || "<p>Completed sessions appear here.</p>",
    );
  } else {
    const s = stats(state, new Date());
    tabs =
      nav("analytics", "Analytics") +
      nav("calendar", "Calendar") +
      nav("planner", "Placement planner") +
      nav("weekly", "Reports");
    if (page === "calendar") {
      title = "Practice calendar";
      subtitle = "Daily activity in " + (settings.timezone || "UTC") + ".";
      const month = /^\d{4}-(0[1-9]|1[0-2])$/.test(id || "")
        ? id
        : today.slice(0, 7);
      const first = month + "-01",
        last = new Date(Date.UTC(+month.slice(0, 4), +month.slice(5), 0))
          .toISOString()
          .slice(0, 10);
      body = section(
        "Activity · " + month,
        nav("calendar", "← Earlier", shift(first, -1).slice(0, 7)) +
          " " +
          nav("calendar", "Later →", shift(last, 1).slice(0, 7)) +
          '<div class="kn-calendar">' +
          ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]
            .map((x) => "<small>" + x + "</small>")
            .join("") +
          "<i></i>".repeat(new Date(first + "T12:00Z").getUTCDay()) +
          Array.from({ length: +last.slice(-2) }, (_, i) => {
            const date = shift(first, i),
              count = attempts.filter(
                (a) => localDay(a.at, settings.timezone) === date,
              ).length;
            return (
              '<div class="' +
              (count ? "kn-active" : "") +
              '" title="' +
              e(date) +
              '"><b>' +
              (i + 1) +
              "</b><small>" +
              count +
              " <span>logs</span></small></div>"
            );
          }).join("") +
          "</div>",
      );
    } else if (page === "planner") {
      title = "Placement planner";
      subtitle = "Two independent passes, one curriculum.";
      body = section(
        "Pass progress",
        '<div class="kn-metrics">' +
          metric(s.pass1, "Pass 1 qualified") +
          metric(s.pass2, "Pass 2 qualified") +
          metric(s.projected || "—", "Projected finish") +
          metric(s.pace ?? "—", "Required daily pace") +
          "</div>" +
          nav("settings", "Edit availability and deadline"),
      );
      body += section(
        "Schedule assessment",
        "<p>" +
          e(
            !settings.deadline && !settings.interviewDate
              ? "Set a target date for a feasibility assessment."
              : s.feasible
                ? "Projected to finish by your target."
                : "Current availability falls short. Increase available study time, use rolling passes, or move the target date.",
          ) +
          "</p>",
      );
      body += section(
        "Curriculum progress",
        problems
          .map((p) => {
            const r = progress(p, attempts, settings);
            return (
              '<div class="kn-row">' +
              nav("detail", p.title, p.id) +
              "<span>Pass 1 " +
              (r.pass1 ? "✓" : "—") +
              " · Pass 2 " +
              (r.pass2 ? "✓" : "—") +
              "</span></div>"
            );
          })
          .join("") || "<p>Import your curriculum to estimate workload.</p>",
      );
    } else {
      title = "Practice analytics";
      subtitle = "Evidence from your attempt history.";
      const params = new URLSearchParams(id || "");
      const filters = [
        ["topic", "Topic", problems.map((p) => p.topic)],
        ["pattern", "Pattern", problems.map((p) => p.pattern)],
        [
          "difficulty",
          "Personal difficulty",
          attempts.map((a) => a.difficulty),
        ],
        ["mode", "Attempt type", attempts.map((a) => a.mode)],
        ["outcome", "Outcome", attempts.map((a) => a.outcome)],
        ["platform", "Platform", problems.map((p) => p.platform)],
      ];
      body =
        '<details class="kn-card"><summary>Filter history</summary><form data-form="filter">' +
        field("from", "From", params.get("from"), "date") +
        field("to", "Through", params.get("to"), "date") +
        filters
          .map(([key, label, v]) =>
            pick(
              key,
              label,
              [
                ["", "All"],
                ...[...new Set(v.filter(Boolean))].map((x) => [x, x]),
              ],
              params.get(key),
            ),
          )
          .join("") +
        "<button>Apply filters</button></form></details>";
      forms.filter = (f) =>
        go(
          "analytics",
          new URLSearchParams(
            Object.entries(f).filter(([, v]) => v),
          ).toString(),
        );
      const lookup = new Map(problems.map((p) => [p.id, p]));
      const logs = attempts.filter((a) => {
        const d = localDay(a.at, settings.timezone),
          p = lookup.get(a.problemId) || {};
        return (
          (!params.get("from") || d >= params.get("from")) &&
          (!params.get("to") || d <= params.get("to")) &&
          filters.every(
            ([key]) =>
              !params.get(key) || (a[key] ?? p[key]) === params.get(key),
          )
        );
      });
      const times = logs
        .map((a) => Number(a.minutes) || 0)
        .sort((a, b) => a - b);
      const ind = logs.filter((a) => a.outcome === "independent"),
        reviews = logs.filter((a) => a.mode === "review" || a.mode === "pass2");
      body += section(
        "Practice summary",
        '<div class="kn-metrics">' +
          metric(
            new Set(logs.map((a) => a.problemId)).size,
            "Distinct problems",
          ) +
          metric(ind.length, "Independent solves") +
          metric(
            logs.filter((a) => a.outcome !== "independent" && a.verified)
              .length,
            "Verified assisted",
          ) +
          metric(
            logs.filter((a) => a.outcome === "failed").length,
            "Unsolved attempts",
          ) +
          metric(total(times), "Minutes invested") +
          metric(
            times.length
              ? average(
                  times.slice(
                    Math.floor((times.length - 1) / 2),
                    Math.floor(times.length / 2) + 1,
                  ),
                )
              : "—",
            "Median minutes",
          ) +
          metric(
            percent(
              reviews.filter((a) => a.rating === "again").length,
              reviews.length,
            ),
            "Failed review rating",
          ) +
          "</div>",
      );
      const logsByProblem = new Map();
      for (const a of [...logs].sort((x, y) => x.at.localeCompare(y.at))) {
        if (!logsByProblem.has(a.problemId)) logsByProblem.set(a.problemId, []);
        logsByProblem.get(a.problemId).push(a);
      }
      let easier = 0,
        stillHard = 0,
        hardMedium = 0,
        mediumEasy = 0,
        forgotten = 0;
      const levels = ["easy", "medium", "hard", "could not solve"];
      for (const rows of logsByProblem.values()) {
        if (rows.length < 2) continue;
        const first = String(rows[0].difficulty).toLowerCase(),
          last = String(rows.at(-1).difficulty).toLowerCase();
        if (
          levels.includes(first) &&
          levels.includes(last) &&
          levels.indexOf(last) < levels.indexOf(first)
        )
          easier++;
        if (first === "hard" && last === "hard") stillHard++;
        if (first === "hard" && last === "medium") hardMedium++;
        if (first === "medium" && last === "easy") mediumEasy++;
        let successSeen = false;
        for (const a of rows) {
          if (
            successSeen &&
            a.mode !== "learn" &&
            (a.outcome === "failed" ||
              String(a.rating).toLowerCase() === "again")
          ) {
            forgotten++;
            break;
          }
          if (a.outcome === "independent") successSeen = true;
        }
      }
      body += section(
        "Changes across attempts",
        '<div class="kn-metrics">' +
          metric(easier, "Problems feeling easier") +
          metric(hardMedium, "Hard ? medium") +
          metric(mediumEasy, "Medium ? easy") +
          metric(stillHard, "Consistently hard") +
          metric(forgotten, "Lapsed after a solve") +
          "</div>",
      );
      const recent = [...logs]
        .sort((x, y) => x.at.localeCompare(y.at))
        .slice(-14);
      const buckets = new Map();
      for (const a of recent) {
        const d = localDay(a.at, settings.timezone);
        const b = buckets.get(d) || { minutes: 0, count: 0, help: 0 };
        b.minutes += Number(a.minutes) || 0;
        b.count++;
        if (["minor", "major", "editorial", "video"].includes(a.outcome))
          b.help++;
        buckets.set(d, b);
      }
      if (recent.length)
        body += section(
          "Last 14 attempts",
          [...buckets]
            .map(
              ([d, b]) =>
                '<div class="kn-row"><b>' +
                e(d) +
                "</b><span>" +
                b.minutes +
                " min ? " +
                b.help +
                "/" +
                b.count +
                " assisted</span></div>",
            )
            .join(""),
        );
      const predicted = logs.filter(
        (a) =>
          Number(a.confidenceBefore) >= 1 && Number(a.confidenceBefore) <= 5,
      );
      if (predicted.length)
        body += section(
          "Confidence before attempting",
          [1, 2, 3, 4, 5]
            .map((v) => {
              const xs = predicted.filter(
                (a) => Number(a.confidenceBefore) === v,
              );
              return (
                '<div class="kn-row"><b>' +
                v +
                " / 5</b><span>" +
                xs.filter((a) => a.outcome === "independent").length +
                " of " +
                xs.length +
                " independent</span></div>"
              );
            })
            .join(""),
        );
      const groups = new Map();
      for (const a of logs) {
        const key = lookup.get(a.problemId)?.pattern || "Unassigned";
        groups.set(key, [...(groups.get(key) || []), a]);
      }
      body += section(
        "Independent success by pattern",
        [...groups]
          .map(
            ([name, rows]) =>
              "<article><strong>" +
              e(name) +
              "</strong><small>" +
              rows.filter((a) => a.outcome === "independent").length +
              " of " +
              rows.length +
              " attempts independent" +
              (rows.length < 3 ? " · limited evidence" : "") +
              '</small><progress max="' +
              rows.length +
              '" value="' +
              rows.filter((a) => a.outcome === "independent").length +
              '"></progress></article>',
          )
          .join("") ||
          "<p>Log a practice attempt to see your pattern breakdown.</p>",
      );
    }
  }
  root.innerHTML =
    '<div class="kn"><header><h1>' +
    e(title) +
    "</h1><p>" +
    e(subtitle) +
    "</p></header>" +
    (tabs
      ? '<nav class="kn-tabs" aria-label="Related views">' + tabs + "</nav>"
      : "") +
    body +
    "</div>";
  const container = root.querySelector(".kn");
  container.onclick = (event) => {
    const b = event.target.closest("button");
    if (!b) return;
    if (b.dataset.go) go(b.dataset.go, b.dataset.id);
    else if (b.dataset.act) actions[b.dataset.act]?.();
  };
  container.onsubmit = (event) => {
    const key = event.target.dataset.form;
    if (!forms[key]) return;
    event.preventDefault();
    forms[key](Object.fromEntries(new FormData(event.target)));
  };
}
