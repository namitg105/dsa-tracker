import { renderSheet } from "./sheet.js";
import { progress, localDay } from "./engine.js";

const outcomes = {
  independent: "Independent",
  minor: "Minor hint",
  major: "Major hint",
  editorial: "Read solution",
  video: "Watched video",
  failed: "Could not solve",
};
import {
  headers as fields,
  readCurriculumExcel,
  exportTemplate,
} from "./workbook.js";
const e = (value) =>
  String(value ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const uid = () => crypto.randomUUID();
const reflectionFields = {
  brute: "Brute-force approach",
  optimized: "Optimized approach",
  observation: "Missing observation",
  trigger: "Recognition trigger",
  click: "What made it click?",
  edgeCases: "Edge cases",
  timeComplexity: "Time complexity",
  spaceComplexity: "Space complexity",
  alternatives: "Alternative approaches",
  interview: "Interview reminder",
  solutionLink: "Solution link",
  videoTime: "Video timestamps",
  similar: "Related problems",
  followUp: "Follow-up questions",
};
const options = (values, current) =>
  values
    .map(
      (v) =>
        `<option value="${e(v)}" ${v === current ? "selected" : ""}>${e(v)}</option>`,
    )
    .join("");
const date = (at) => new Date(at).toLocaleString();
const todayLocal = () => {
  const d = new Date();
  return new Date(+d - d.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16);
};
function safeUrl(value) {
  if (!value) return "";
  try {
    const url = new URL(value);
    return ["http:", "https:"].includes(url.protocol) &&
      !url.username &&
      !url.password
      ? url.href
      : "";
  } catch {
    return "";
  }
}
function history(state, id) {
  return state.attempts
    .filter((a) => a.problemId === id)
    .sort((a, b) => b.at.localeCompare(a.at));
}
function title(text, action = "") {
  return `<header class="pr-heading"><h1>${e(text)}</h1>${action}</header>`;
}
function button(text, id, primary = false) {
  return `<button type="button" id="${id}" class="${primary ? "pr-primary" : ""}">${e(text)}</button>`;
}
function listen(root, id, handler, event = "click") {
  root.querySelector("#" + id)?.addEventListener(event, handler);
}
function download(name, text) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], { type: "text/csv" }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
function modal(root, html) {
  const d = document.createElement("dialog");
  d.className = "pr-dialog";
  d.innerHTML = html;
  root.append(d);
  d.showModal();
  d.addEventListener("close", () => d.remove());
  d.querySelectorAll("[data-close]").forEach(
    (b) => (b.onclick = () => d.close()),
  );
  return d;
}
export function parseRows(input) {
  const src = input.replace(/^\uFEFF/, "").trim();
  if (!src) throw Error("Paste at least one problem.");
  const delimiter = src.split(/\r?\n/)[0].includes("\t") ? "\t" : ",";
  const rows = [];
  let row = [],
    cell = "",
    quoted = false;
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (c === '"' && quoted && src[i + 1] === '"') {
      cell += '"';
      i++;
    } else if (c === '"') quoted = !quoted;
    else if (!quoted && (c === delimiter || c === "\n")) {
      row.push(cell.trim());
      cell = "";
      if (c === "\n") {
        rows.push(row);
        row = [];
      }
    } else cell += c;
  }
  if (quoted) throw Error("A quoted field is missing its closing quote.");
  row.push(cell.trim());
  rows.push(row);
  const headers = rows[0].map((v) =>
    v
      .toLowerCase()
      .replace("problem name", "title")
      .replace(/^name$/, "title"),
  );
  const hasHeaders = headers.includes("title");
  const names = hasHeaders ? headers : ["title", "url"];
  return (hasHeaders ? rows.slice(1) : rows)
    .filter((r) => r.some(Boolean))
    .map((r, i) => {
      if (!hasHeaders && r.length === 1) {
        const match = r[0].match(/^(.*?)\s+(https?:\/\/\S+)$/);
        if (match) r = [match[1], match[2]];
      }
      if (r.length > names.length)
        throw Error(
          "Extra columns in row " +
            (i + 1) +
            ". Put titles with commas in double quotes.",
        );
      const item = Object.fromEntries(
        names
          .map((k, j) => [k, r[j] ?? ""])
          .filter(([k]) => fields.includes(k)),
      );
      if (!item.title || item.title.length > 500)
        throw Error("Invalid title in row " + (i + 1));
      if (item.url && !safeUrl(item.url))
        throw Error("Invalid practice URL in row " + (i + 1));
      if (
        item.order &&
        (!Number.isInteger(Number(item.order)) || Number(item.order) < 0)
      )
        throw Error("Invalid order in row " + (i + 1));
      return item;
    });
}
export function reconcile(existing, rows, sheet, primary = true) {
  const result = existing.map((p) => ({ ...p }));
  let added = 0,
    updated = 0,
    duplicates = 0;
  for (const row of rows) {
    const sheetName = row.sheet || sheet;
    if (["__proto__", "constructor", "prototype"].includes(row.id))
      throw Error("Reserved problem ID.");
    const matches = result.filter(
      (p) =>
        (row.id && p.id === row.id) ||
        (p.sheet === sheetName &&
          (row.url
            ? safeUrl(p.url) === safeUrl(row.url)
            : p.title.toLowerCase() === row.title.toLowerCase())),
    );
    if (
      !matches.length &&
      primary &&
      (!row.id || existing.some((p) => p.id === row.id)) &&
      row.url
    ) {
      const starter = result.find(
        (p) =>
          p.sheet === "Starter selection" &&
          safeUrl(p.url) === safeUrl(row.url),
      );
      if (starter) {
        starter.sheet = sheetName;
        starter.primary = true;
        matches.push(starter);
      }
    }
    if (
      matches.length > 1 ||
      (row.id && matches[0] && row.id !== matches[0].id)
    )
      throw Error("Conflicting identifiers for " + row.title);
    const data = Object.fromEntries(
      Object.entries(row).filter(([, v]) => v !== ""),
    );
    if (data.order) data.order = Number(data.order);
    if (data.kind) data.type = data.kind;
    if (matches.length) {
      const p = matches[0];
      const changed = Object.keys(data).some((k) => p[k] !== data[k]);
      Object.assign(p, data);
      changed ? updated++ : duplicates++;
    } else {
      result.push({
        id: uid(),
        primary,
        sheet: sheetName,
        order: result.length + 1,
        topic: "Unsorted",
        pattern: "",
        url: "",
        difficulty: "",
        kind: "problem",
        ...data,
      });
      added++;
    }
  }
  return { result, added, updated, duplicates };
}
function importer(ctx) {
  const { root, state, save, toast } = ctx;
  const d = modal(
    root,
    `<h2>Import curriculum</h2><p>Use your authorized CSV export, or paste a title and URL per line, separated by a tab.</p><label>Sheet name<input id="pr-sheet" value="${e("My curriculum")}" required></label><label class="pr-check"><input id="pr-primary-sheet" type="checkbox"> Use this import as my primary curriculum</label><label>CSV or Excel file<input type="file" id="pr-file" accept=".csv,.tsv,.txt,.xlsx"></label><label>Curriculum rows<textarea id="pr-rows" rows="6" placeholder="title,url,topic,pattern"></textarea></label><div id="pr-preview" role="status"></div><div class="pr-actions">${button("CSV template", "pr-template") + button("Excel template", "pr-xlsx")}${button("Preview", "pr-check")}<button id="pr-import" class="pr-primary" disabled>Import</button><button data-close>Cancel</button></div>`,
  );
  const rows = d.querySelector("#pr-rows"),
    sheet = d.querySelector("#pr-sheet"),
    status = d.querySelector("#pr-preview"),
    submit = d.querySelector("#pr-import");
  let accepted = false;
  d.oninput = () => {
    accepted = false;
    submit.disabled = true;
    status.textContent = "";
  };
  listen(d, "pr-template", () =>
    download("curriculum-template.csv", fields.join(",") + "\r\n"),
  );
  listen(d, "pr-xlsx", () =>
    exportTemplate().catch((err) => {
      status.textContent = err.message;
    }),
  );
  listen(
    d,
    "pr-file",
    async (ev) => {
      const file = ev.target.files[0];
      try {
        if (file)
          rows.value = /\.xlsx$/i.test(file.name)
            ? await readCurriculumExcel(await file.arrayBuffer())
            : await file.text();
      } catch (err) {
        rows.value = "";
        status.textContent = err.message;
      }
    },
    "change",
  );
  function preview() {
    if (!sheet.value.trim()) throw Error("Enter a sheet name.");
    return reconcile(
      state.problems,
      parseRows(rows.value),
      sheet.value.trim(),
      d.querySelector("#pr-primary-sheet").checked,
    );
  }
  listen(d, "pr-check", () => {
    try {
      const r = preview();
      status.textContent = `${r.added} new · ${r.updated} updated · ${r.duplicates} unchanged. Omitted problems keep their history.`;
      accepted = true;
      submit.disabled = false;
    } catch (err) {
      status.textContent = err.message;
    }
  });
  listen(d, "pr-import", async () => {
    if (!accepted) return;
    try {
      const r = preview();
      submit.disabled = true;
      state.problems = r.result;
      if (
        d.querySelector("#pr-primary-sheet").checked &&
        sheet.value.trim() !== "Starter selection"
      ) {
        state.settings.primarySheet = sheet.value.trim();
        for (const p of state.problems)
          if (
            p.sheet === state.settings.primarySheet &&
            p.kind !== "theory" &&
            p.kind !== "contest"
          )
            p.primary = true;
        state.problems
          .filter((p) => p.sheet === "Starter selection")
          .forEach((p) => (p.primary = false));
      }
      await save();
      d.close();
      toast("Curriculum imported");
      problems(ctx);
    } catch (err) {
      status.textContent = err.message;
    }
  });
}
function problems(ctx) {
  const { root, state, go } = ctx;
  root.innerHTML =
    title(
      "Problem library",
      button("Import curriculum", "pr-add", true) +
        button("Add problem", "pr-new"),
    ) +
    `<div class="pr-toolbar"><input id="pr-query" type="search" aria-label="Search problems" placeholder="Search problems, patterns, or notes"><select id="pr-filter" aria-label="Filter problems">${options(["All problems", "Due for review", "Overdue", "Awaiting independent solve", "Pass 2 pending", "Bookmarked", "Parked", "Missing notes", "Required assistance", "Watched solution", "Hard for me", "Officially easy but hard for me", "Forgotten after solving", "No revision in 30 days", "Repeated mistakes", "Interview-ready", "Recently attempted"])}</select><select id="pr-sort" aria-label="Sort problems">${options(["Curriculum order", "Title", "Recent attempt"])}</select>${button("Save view", "pr-save-view")}<select id="pr-views" aria-label="Open saved view"><option value="My curriculum">Saved views</option>${(state.problemViews || []).map((v, i) => `<option value="${i}">${e(v.name)}</option>`).join("")}</select></div><div id="pr-list"></div>`;
  function show() {
    const q = root.querySelector("#pr-query").value.toLowerCase(),
      filter = root.querySelector("#pr-filter").value;
    const found = state.problems.filter((p) => {
      const h = history(state, p.id),
        s = progress(p, h, state.settings);
      const matches = [
        p.title,
        p.pattern,
        p.topic,
        p.platform,
        p.sheet,
        p.notes,
        p.algorithms,
        ...h.flatMap((a) => [
          a.notes,
          a.future,
          a.mistake,
          a.code,
          ...Object.keys(reflectionFields).map((k) => a[k]),
        ]),
      ]
        .join(" ")
        .toLowerCase()
        .includes(q);
      const today = localDay(new Date(), state.settings.timezone),
        age = h[0]
          ? (Date.parse(today) -
              Date.parse(localDay(h[0].at, state.settings.timezone))) /
            86400000
          : Infinity;
      const revised = h.find((a) => a.mode !== "learn");
      const hard = ["hard", "could not solve"].includes(
        h[0]?.difficulty?.toLowerCase(),
      );
      const mistakeTypes = h
        .map((a) => a.mistakeCategory || a.mistake)
        .filter(Boolean);
      return (
        matches &&
        ({
          Overdue: s.due && s.due < today,
          "Watched solution": h.some((a) => a.outcome === "video"),
          "Hard for me": hard,
          "Officially easy but hard for me":
            hard && p.difficulty?.toLowerCase() === "easy",
          "Forgotten after solving": h.some(
            (a, i) =>
              (a.outcome === "failed" || a.rating === "again") &&
              h.slice(i + 1).some((b) => b.outcome === "independent"),
          ),
          "No revision in 30 days":
            h.length > 0 &&
            (Date.parse(today) -
              Date.parse(
                localDay((revised || h.at(-1)).at, state.settings.timezone),
              )) /
              86400000 >=
              30,
          "Repeated mistakes": new Set(mistakeTypes).size < mistakeTypes.length,
          "Interview-ready": s.mastery === "Interview Ready",
          "Recently attempted": age <= 7,
          "Due for review":
            s.due && s.due <= localDay(new Date(), state.settings.timezone),
          "Awaiting independent solve": !h.some(
            (a) => a.outcome === "independent",
          ),
          "Pass 2 pending": s.pass1 && !s.pass2,
          Bookmarked: p.bookmark,
          Parked: p.parked,
          "Missing notes": !h.some((a) => a.notes || a.future),
          "Required assistance": h.some((a) =>
            ["minor", "major", "video", "editorial"].includes(a.outcome),
          ),
        }[filter] ??
          filter === "All problems")
      );
    });
    const sort = root.querySelector("#pr-sort").value;
    const byDate = new Map();
    if (sort === "Recent attempt")
      for (const a of state.attempts) {
        if ((byDate.get(a.problemId) || "") < a.at)
          byDate.set(a.problemId, a.at);
      }
    found.sort((a, b) =>
      sort === "Title"
        ? a.title.localeCompare(b.title)
        : sort === "Recent attempt"
          ? (byDate.get(b.id) || "").localeCompare(byDate.get(a.id) || "")
          : a.order - b.order,
    );
    root.querySelector("#pr-list").innerHTML =
      `<p class="pr-meta">${found.length} entries</p><div class="pr-table">${found.map((p) => `<button class="pr-row" data-problem="${e(p.id)}"><span><strong>${e(p.title)}</strong><small>${e([p.topic, p.pattern].filter(Boolean).join(" / "))}</small></span><span>${e(p.kind === "theory" ? "Theory" : p.difficulty || "Practice")} →</span></button>`).join("") || "<p>No matching problems. Import your curriculum or adjust the filter.</p>"}</div>`;
    root
      .querySelectorAll("[data-problem]")
      .forEach((b) => (b.onclick = () => go("detail", b.dataset.problem)));
  }
  listen(root, "pr-sort", show, "change");
  listen(
    root,
    "pr-views",
    (ev) => {
      if (!ev.target.value) return;
      const v = state.problemViews[Number(ev.target.value)];
      for (const key of ["query", "filter", "sort"])
        root.querySelector("#pr-" + key).value = v[key];
      show();
    },
    "change",
  );
  listen(root, "pr-save-view", async () => {
    const name = prompt("Name this search view")?.trim();
    if (!name) return;
    const view = { name };
    for (const key of ["query", "filter", "sort"])
      view[key] = root.querySelector("#pr-" + key).value;
    state.problemViews ??= [];
    const i = state.problemViews.findIndex((v) => v.name === name);
    if (i < 0) state.problemViews.push(view);
    else state.problemViews[i] = view;
    await ctx.save();
    problems(ctx);
    ctx.toast("Search view saved");
  });
  listen(root, "pr-query", show, "input");
  listen(root, "pr-filter", show, "change");
  listen(root, "pr-add", () => importer(ctx));
  listen(root, "pr-new", () => {
    const dialog = modal(
      root,
      '<form><h2>Add a problem</h2><label>Title<input name="title" required maxlength="500"></label><label>Practice URL<input type="url" name="url"></label><label>Source<input name="platform" list="sources"></label><datalist id="sources">' +
        [
          "LeetCode",
          "GeeksforGeeks",
          "Code360",
          "HackerRank",
          "Take U Forward",
          "Codeforces",
        ]
          .map((n) => '<option value="' + n + '">')
          .join("") +
        '</datalist><label>Topic<input name="topic"></label><label>Pattern<input name="pattern"></label><label>Sheet<input name="sheet" value="Personal"></label><label class="pr-check"><input type="checkbox" name="primary">Count toward my target</label><button class="pr-primary">Save problem</button></form>',
    );
    dialog.querySelector("form").onsubmit = async (ev) => {
      ev.preventDefault();
      const data = Object.fromEntries(new FormData(ev.target));
      if (!data.title.trim() || (data.url && !safeUrl(data.url)))
        return ctx.toast("Enter a title and a valid HTTP or HTTPS link.");
      const primary = !!data.primary;
      delete data.primary;
      const result = reconcile(state.problems, [data], data.sheet, primary);
      if (!result.added)
        return ctx.toast("This problem already exists in the sheet.");
      state.problems = result.result;
      await ctx.save();
      dialog.close();
      go("detail", result.result.at(-1).id);
    };
  });
  show();
}
function detail(ctx, p) {
  const { root, state, go, save } = ctx,
    h = history(state, p.id),
    s = progress(p, h, state.settings);
  root.innerHTML =
    title(p.title) +
    `<p class="pr-meta">${e([p.sheet, p.step, p.topic, p.pattern].filter(Boolean).join(" / "))}</p><div class="pr-actions">${p.kind === "theory" ? "" : button("Start practice", "pr-start", true) + button("Blind revision", "pr-blind")}${button(p.bookmark ? "Unbookmark" : "Bookmark", "pr-book")}${button(p.parked ? "Return to practice" : "Park problem", "pr-park")}${button("Edit problem", "pr-edit-problem")}</div><div class="pr-summary"><div><small>Attempts</small><b>${h.length}</b></div><div><small>Total time</small><b>${Math.round(h.reduce((n, a) => n + Number(a.minutes || 0), 0))} min</b></div><div><small>Next revision</small><b>${e(s.due || "After practice")}</b></div></div><p>${e(s.reason || "")}</p><h2>Attempt history</h2>${
      h
        .map(
          (a) =>
            `<article class="pr-entry"><header><b>${e(outcomes[a.outcome] || a.outcome)}</b><time>${e(date(a.at))}</time></header><p>${e(a.difficulty)} · ${e(a.minutes)} min · ${e(a.mode)} · Confidence ${e(a.confidence)}/5</p>${[
              ["My approach", a.notes],
              ["Mistake", a.mistake],
              ["Next time", a.future],
              ["Scratchpad", a.code],
              ...Object.entries(reflectionFields).map(([k, l]) => [l, a[k]]),
            ]
              .filter(([, v]) => v)
              .map(([l, v]) => `<p><strong>${l}</strong><br>${e(v)}</p>`)
              .join(
                "",
              )}<div class="pr-actions"><button data-edit="${e(a.id)}">Correct entry</button><button data-delete="${e(a.id)}">Remove</button></div></article>`,
        )
        .join("") || "<p>Your first attempt will appear here.</p>"
    }`;
  if (p.completedOn)
    root
      .querySelector(".pr-summary")
      .insertAdjacentHTML(
        "afterend",
        "<p>Marked complete on " + e(p.completedOn) + " · Pass 1</p>",
      );
  if (p.sourceId)
    root
      .querySelector(".pr-actions")
      .insertAdjacentHTML(
        "afterbegin",
        '<a href="#a2z">Back to A-to-Z</a> ' +
          (safeUrl(p.url)
            ? '<a href="' +
              e(safeUrl(p.url)) +
              '" target="_blank" rel="noopener noreferrer">Open question ?</a>'
            : ""),
      );
  if (h.length) {
    root
      .querySelector(".pr-summary")
      .insertAdjacentHTML(
        "afterend",
        '<details class="pr-reschedule"><summary>Reschedule review</summary><form><label>Review date<input name="due" type="date" required value="' +
          e(s.due) +
          '"></label><button>Change date</button><button type="button" id="pr-reset-date">Use automatic date</button></form></details>',
      );
    const reschedule = root.querySelector(".pr-reschedule form");
    reschedule.onsubmit = async (ev) => {
      ev.preventDefault();
      p.reviewOverride = {
        attemptId: s.last.id,
        due: reschedule.elements.due.value,
      };
      await save();
      detail(ctx, p);
    };
    listen(root, "pr-reset-date", async () => {
      delete p.reviewOverride;
      await save();
      detail(ctx, p);
    });
    const solved = h.filter(
      (a) =>
        a.outcome === "independent" &&
        !a.reveals?.length &&
        (!a.revisionType || a.revisionType === "full"),
    );
    const revisions = h.filter((a) => a.mode !== "learn"),
      first = h.at(-1),
      latest = h[0];
    function relative(a) {
      if (!a) return "None yet";
      const days = Math.max(
        0,
        Math.round(
          (Date.parse(localDay(new Date(), state.settings.timezone)) -
            Date.parse(localDay(a.at, state.settings.timezone))) /
            86400000,
        ),
      );
      return (
        (days ? days + " days ago" : "Today") +
        " · " +
        new Date(a.at).toLocaleString(undefined, {
          timeZone: state.settings.timezone,
        })
      );
    }
    const values = {
      "First attempted": relative(first),
      "Latest attempt": relative(latest),
      "First qualifying completion": s.first?.manual
        ? p.completedOn + " (marked)"
        : relative(s.first),
      "First independent solve": relative(solved.at(-1)),
      "Latest independent solve": relative(solved[0]),
      "Last revised": relative(revisions[0]),
      "First difficulty": first.difficulty,
      "Current difficulty": latest.difficulty,
      "Independent solves": solved.length,
      "Revision attempts": revisions.length,
      "First attempt": first.minutes + " min",
      "Fastest independent solve": solved.length
        ? Math.min(...solved.map((a) => a.minutes)) + " min"
        : "None yet",
      "Average independent time": solved.length
        ? Math.round(
            solved.reduce((n, a) => n + a.minutes, 0) / solved.length,
          ) + " min"
        : "None yet",
      "Mastery evidence": s.mastery,
      "Previous interval": s.previousInterval
        ? s.previousInterval + " days"
        : "None",
      "Current interval": s.interval + " days",
      "Recall lapses": s.lapses,
      "Pass 1": s.pass1 ? "Qualified" : "Pending",
      "Pass 2": s.pass2 ? "Qualified" : "Pending",
    };
    root.querySelector(".pr-summary").insertAdjacentHTML(
      "afterend",
      '<details class="pr-evidence"><summary>Learning history and timing</summary><dl>' +
        Object.entries(values)
          .map(
            ([label, value]) =>
              "<dt>" + e(label) + "</dt><dd>" + e(value) + "</dd>",
          )
          .join("") +
        "</dl></details>",
    );
  }
  listen(root, "pr-start", () => go("session", p.id));
  listen(root, "pr-blind", () => go("blind", p.id));
  listen(root, "pr-book", () => {
    p.bookmark = !p.bookmark;
    save();
    detail(ctx, p);
  });
  listen(root, "pr-park", () => {
    const reason = p.parked ? "" : prompt("Why park this problem?");
    if (reason === null || (!reason.trim() && !p.parked)) return;
    const back = reason.trim()
      ? prompt("Optional return date (YYYY-MM-DD)", "")
      : "";
    if (back && !/^\d{4}-\d{2}-\d{2}$/.test(back)) {
      ctx.toast("Use YYYY-MM-DD for the return date");
      return;
    }
    p.parked = reason.trim();
    p.returnDate = back || null;
    save();
    detail(ctx, p);
  });
  listen(root, "pr-edit-problem", () => {
    const keys = fields.filter((k) => k !== "id");
    const d = modal(
      root,
      `<form><h2>Edit problem</h2>${keys.map((k) => `<label>${e(k)}<input name="${k}" value="${e(p[k])}" ${k === "title" ? "required" : ""}></label>`).join("")}<div class="pr-actions"><button class="pr-primary">Save changes</button><button type="button" data-close>Cancel</button></div></form>`,
    );
    d.querySelector("form").onsubmit = (ev) => {
      ev.preventDefault();
      const v = Object.fromEntries(new FormData(ev.target));
      if (v.url && !safeUrl(v.url)) {
        ctx.toast("Use an http or https URL");
        return;
      }
      Object.assign(p, v, { order: Number(v.order) || 1, type: v.kind });
      save();
      d.close();
      detail(ctx, p);
    };
  });
  root.querySelectorAll("[data-delete]").forEach(
    (b) =>
      (b.onclick = () => {
        if (
          confirm("Remove this attempt and recompute its learning history?")
        ) {
          state.attempts = state.attempts.filter(
            (a) => a.id !== b.dataset.delete,
          );
          save();
          detail(ctx, p);
        }
      }),
  );
  root.querySelectorAll("[data-edit]").forEach(
    (b) =>
      (b.onclick = () =>
        log(
          ctx,
          p,
          null,
          h.find((a) => a.id === b.dataset.edit),
        )),
  );
}
const elapsed = (session) =>
  session.elapsed +
  (session.started ? Math.max(0, Date.now() - session.started) : 0);
function clock(ms) {
  const sec = Math.floor(ms / 1000);
  return [Math.floor(sec / 3600), Math.floor(sec / 60) % 60, sec % 60]
    .map((n) => String(n).padStart(2, "0"))
    .join(":");
}
function log(ctx, p, session, original) {
  const { root, state, save, go, toast } = ctx;
  const values = original || session?.draft || {};
  const defaults = original?.at ? new Date(original.at) : null;
  const stamp = defaults
    ? new Date(+defaults - defaults.getTimezoneOffset() * 60000)
        .toISOString()
        .slice(0, 16)
    : todayLocal();
  const d = modal(
    root,
    `<form><h2>${original ? "Correct attempt" : "Finish attempt"}</h2><p>${e(p.title)}</p><label>How did it go?<select name="outcome">${Object.entries(
      outcomes,
    )
      .map(
        ([v, l]) =>
          `<option value="${v}" ${v === values.outcome ? "selected" : ""}>${l}</option>`,
      )
      .join(
        "",
      )}</select></label><div class="pr-pair"><label>Personal difficulty<select name="difficulty">${options(["Easy", "Medium", "Hard", "Could not solve"], values.difficulty || "Medium")}</select></label><label>Confidence after<select name="confidence">${options(["1", "2", "3", "4", "5"], String(values.confidence || 3))}</select></label></div><label>What did not click?<input name="mistake" value="${e(values.mistake)}"></label><label>What should future-you revise?<input name="future" value="${e(values.future)}"></label>${
      (original?.mode || session?.mode) !== "learn"
        ? `<label>Recall rating<select name="rating">${options(
            ["Again", "Hard", "Good", "Easy"],
            String(values.rating || "Good").replace(/^./, (s) =>
              s.toUpperCase(),
            ),
          )}</select></label>`
        : ""
    }<details><summary>Time, verification and detailed notes</summary><div class="pr-pair"><label>Minutes<input name="minutes" type="number" min="0" max="1440" step="0.1" value="${e(values.minutes ?? (session ? Math.round(elapsed(session) / 6000) / 10 : 0))}" required></label><label>Date and time<input name="when" type="datetime-local" value="${e(values.when || stamp)}" max="${todayLocal()}" required></label></div><label>Approach in your own words<textarea name="notes">${e(values.notes)}</textarea></label>${Object.entries(
      reflectionFields,
    )
      .map(
        ([k, l]) =>
          `<label>${l}<input name="${k}" value="${e(values[k])}"></label>`,
      )
      .join(
        "",
      )}<label>Mistake category<input name="mistakeCategory" value="${e(values.mistakeCategory || values.category)}" placeholder="e.g. Off-by-one error"></label><label class="pr-check"><input type="checkbox" name="verified" ${values.verified ? "checked" : ""}> I reconstructed and verified the solution myself</label><label class="pr-check"><input type="checkbox" name="meaningful" ${values.meaningful ? "checked" : ""}> I made a meaningful attempt even if unsuccessful</label></details><div class="pr-actions"><button type="submit" class="pr-primary">Save attempt</button><button type="button" data-close>Cancel</button></div><small>Ctrl / ⌘ + Enter to save</small></form>`,
  );
  const f = d.querySelector("form");
  function read() {
    const v = Object.fromEntries(new FormData(f));
    return {
      ...v,
      verified: !!v.verified,
      meaningful: !!v.meaningful,
      minutes: Number(v.minutes),
      confidence: Number(v.confidence),
    };
  }
  if (session)
    f.oninput = () => {
      session.draft = read();
      save();
    };
  f.onkeydown = (ev) => {
    if ((ev.metaKey || ev.ctrlKey) && ev.key === "Enter") {
      ev.preventDefault();
      f.requestSubmit();
    }
  };
  let saved = false;
  f.onsubmit = async (ev) => {
    ev.preventDefault();
    if (saved) return;
    if (original && !confirm("Apply this correction and recalculate progress?"))
      return;
    const v = read(),
      reveals = original?.reveals || session?.reveals || [],
      at =
        original && v.when === stamp
          ? original.at
          : !original && v.when === stamp
            ? new Date().toISOString()
            : new Date(v.when).toISOString();
    const outcome =
      v.outcome === "independent" && reveals.length
        ? reveals.includes("solution")
          ? "editorial"
          : reveals.includes("approach")
            ? "major"
            : "minor"
        : v.outcome;
    const a = {
      ...original,
      ...v,
      id: original?.id || session.id,
      problemId: p.id,
      at,
      mode: original?.mode || session.mode,
      blind: original?.blind ?? session.blind,
      outcome,
      revisionType: original?.revisionType ?? session?.revisionType ?? "full",
      obligations: original?.obligations ?? session?.obligations ?? [],
      rating: v.rating?.toLowerCase(),
      reveals,
      code: original?.code ?? session?.scratch ?? "",
      confidenceBefore:
        original?.confidenceBefore ?? session?.confidenceBefore ?? null,
    };
    delete a.when;
    saved = true;
    const index = state.attempts.findIndex((entry) => entry.id === a.id);
    if (index >= 0) state.attempts[index] = a;
    else state.attempts.push(a);
    if (session) delete state.practiceTimers[p.id];
    if (!original) {
      delete p.reviewOverride;
      delete p.reviewOn;
      delete p.reviewFor;
    }
    try {
      await save();
    } catch (err) {
      saved = false;
      toast(err.message);
      return;
    }
    d.close();
    toast(original ? "Attempt corrected" : "Attempt saved");
    go("detail", p.id);
  };
}
let interval;
function practice(ctx, p, page) {
  const { state, root, save, toast } = ctx;
  state.practiceTimers ??= {};
  let session = state.practiceTimers[p.id];
  const blind = page !== "session";
  const mode = page === "pass2" ? "pass2" : blind ? "review" : "learn";
  if (!session || session.blind !== blind || session.mode !== mode) {
    if (
      session &&
      !confirm("Replace this unfinished timer with a new session?")
    ) {
      ctx.go(
        session.mode === "pass2"
          ? "pass2"
          : session.blind
            ? "blind"
            : "session",
        p.id,
      );
      return;
    }
    const task = ctx.tasks?.find(
      (t) => t.problem.id === p.id && t.mode === mode,
    );
    session = state.practiceTimers[p.id] = {
      revisionType:
        task?.revisionType === "reconstruction"
          ? "approach"
          : task?.revisionType || "full",
      obligations: task?.obligations || [],
      id: uid(),
      started: Date.now(),
      elapsed: 0,
      mode,
      blind,
      scratch: "",
      reveals: [],
    };
    save();
  }
  const previous = history(state, p.id);
  const hints = {
    hint: p.hint,
    observation: previous.find((a) => a.future)?.future,
    pattern: p.pattern,
    approach: previous.find((a) => a.notes)?.notes,
    solution: previous.find((a) => a.code)?.code,
  };
  root.innerHTML =
    title(p.title) +
    `<p class="pr-meta">${blind ? "Blind practice" : e([p.topic, p.pattern].filter(Boolean).join(" / "))}</p><section class="pr-work"><div class="pr-clock" id="pr-clock"></div><div class="pr-actions">${button(session.started ? "Pause" : "Resume", "pr-pause")}${button("Restart", "pr-restart")}${button("Finish attempt", "pr-finish", true)}</div>${safeUrl(p.url) ? `<p><a href="${e(safeUrl(p.url))}" target="_blank" rel="noopener noreferrer">Open problem ↗</a> <small>Requires internet</small></p>` : ""}${
      mode === "review"
        ? `<label>Revision type<select id="pr-type">${Object.entries({
            full: "Full re-solve",
            flash: "Flash recall",
            approach: "Approach reconstruction",
            dry: "Dry run",
            pseudo: "Pseudocode",
            teach: "Explain it back",
            transfer: "Pattern transfer",
          })
            .map(
              ([v, l]) =>
                `<option value="${v}" ${v === (session.revisionType || "full") ? "selected" : ""}>${l}</option>`,
            )
            .join("")}</select></label>`
        : ""
    }<label>Confidence before solving<select id="pr-before">${options(["Unrated", "1", "2", "3", "4", "5"], String(session.confidenceBefore || "Unrated"))}</select></label><label>Scratchpad<textarea rows="8" id="pr-pad" placeholder="Reason through the problem or write your solution here…">${e(session.scratch)}</textarea></label><small id="pr-saved">Saved on this device</small>${
      blind
        ? `<h3>Recall support</h3><div class="pr-actions">${
            Object.keys(hints)
              .filter((k) => hints[k])
              .map((k) => `<button data-reveal="${k}">Reveal ${k}</button>`)
              .join("") || "<small>No saved hints yet.</small>"
          }</div><div id="pr-hints"></div>`
        : ""
    }</section>`;
  const clockNode = root.querySelector("#pr-clock");
  function tick() {
    if (!clockNode.isConnected) {
      clearInterval(interval);
      return;
    }
    clockNode.textContent = clock(elapsed(session));
  }
  tick();
  interval = setInterval(tick, 500);
  listen(root, "pr-pause", (ev) => {
    if (session.started) {
      session.elapsed = elapsed(session);
      session.started = null;
    } else session.started = Date.now();
    ev.target.textContent = session.started ? "Pause" : "Resume";
    save();
    tick();
  });
  listen(root, "pr-restart", () => {
    if (confirm("Restart the timer from zero? Your scratchpad will be kept.")) {
      session.elapsed = 0;
      session.started = Date.now();
      save();
      root.querySelector("#pr-pause").textContent = "Pause";
      tick();
    }
  });
  listen(
    root,
    "pr-pad",
    (ev) => {
      session.scratch = ev.target.value;
      save();
    },
    "input",
  );
  listen(
    root,
    "pr-type",
    (ev) => {
      session.revisionType = ev.target.value;
      save();
    },
    "change",
  );
  listen(
    root,
    "pr-before",
    (ev) => {
      session.confidenceBefore = Number(ev.target.value) || null;
      save();
    },
    "change",
  );
  listen(root, "pr-finish", () => {
    if (session.started) {
      session.elapsed = elapsed(session);
      session.started = null;
      root.querySelector("#pr-pause").textContent = "Resume";
      save();
    }
    log(ctx, p, session);
  });
  function reveal() {
    const node = root.querySelector("#pr-hints");
    if (node)
      node.innerHTML = session.reveals
        .map((k) => `<p><b>${e(k)}</b><br>${e(hints[k])}</p>`)
        .join("");
  }
  root.querySelectorAll("[data-reveal]").forEach(
    (b) =>
      (b.onclick = () => {
        if (!session.reveals.includes(b.dataset.reveal)) {
          session.reveals.push(b.dataset.reveal);
          save();
          toast("Reveal recorded");
        }
        reveal();
      }),
  );
  reveal();
}
export function renderPractice(ctx, page, id) {
  clearInterval(interval);
  ctx.root.onclick = null;
  ctx.root.onsubmit = null;
  ctx.root.onchange = null;
  if (page === "a2z") {
    renderSheet(ctx);
    return;
  }
  if (page === "problems") {
    problems(ctx);
    return;
  }
  const p = ctx.state.problems.find((p) => p.id === id);
  if (!p) {
    ctx.root.innerHTML =
      title("Problem unavailable") +
      button("Open problem library", "pr-library");
    listen(ctx.root, "pr-library", () => ctx.go("problems"));
    return;
  }
  if (page === "detail") detail(ctx, p);
  else practice(ctx, p, page);
}
