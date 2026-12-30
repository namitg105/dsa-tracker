import {
  initial,
  openStore,
  read,
  write,
  validate,
  download,
  csv,
} from "./storage.js";
import { plan, stats, localDay, progress } from "./engine.js";
import { installCurriculum } from "./a2z.js";
import { renderPractice } from "./practice.js";
import { renderKnowledge } from "./knowledge.js";
import { renderCloud } from "./cloud.js";
import { exportWorkbook } from "./workbook.js";
const $ = (id) => document.getElementById(id),
  root = $("main");
const esc = (v) =>
  String(v ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const groups = {
  Practice: {
    today: "Today",
    a2z: "A-to-Z Sheet",
    problems: "Problem library",
    revision: "Revision queue",
    interview: "Mock interview",
  },
  Knowledge: {
    notebook: "Patterns",
    algorithms: "Algorithms",
    mistakes: "Mistake journal",
  },
  Progress: {
    analytics: "Analytics",
    calendar: "Calendar",
    planner: "Placement planner",
    weekly: "Weekly review",
    monthly: "Monthly review",
  },
  System: {
    settings: "Settings",
    backup: "Backups",
    integrations: "Integrations",
  },
};
const pages = Object.assign(
  {
    detail: "Problem details",
    session: "Practice",
    pass2: "Second pass",
    blind: "Blind recall",
    teach: "Explain it back",
    onboarding: "Welcome",
  },
  ...Object.values(groups),
);
const icons = [
  "M3 4h18v16H3z M3 9h18 M8 2v4 M16 2v4",
  "M4 5h16M4 12h16M4 19h16",
  "M4 8a9 9 0 1 1-1 7M4 3v5h5M12 7v5l3 2",
  "M3 4h18v13H9l-6 4z",
  "M12 5Q7 2 2 5v15q5-3 10 0 5-3 10 0V5q-5-3-10 0v15",
  "M8 6 2 12l6 6m8-12 6 6-6 6M14 3l-4 18",
  "M12 2 2 21h20z M12 9v5m0 3v1",
  "M5 20v-7m7 7V4m7 16V9",
];
const icon = (i) =>
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' +
  icons[i % icons.length] +
  '"/></svg>';
const link = (page, id = "") =>
  "#" + page + (id ? "/" + encodeURIComponent(id) : "");
function go(page, id) {
  const hash = link(page, id);
  if (location.hash === hash) render();
  else location.hash = hash;
}
let timer;
function toast(msg) {
  $("toast").textContent = msg;
  clearTimeout(timer);
  timer = setTimeout(() => ($("toast").textContent = ""), 4500);
}
const db = await openStore().catch(() => null);
if (!db) {
  root.textContent =
    "Storage unavailable. Allow site data and reload before practicing.";
  throw Error("IndexedDB unavailable");
}
const stored = await read(db);
let state = stored?.value || initial(),
  revision = stored?.revision || 0,
  queue = Promise.resolve(),
  mode = "normal";
function save() {
  const snapshot = structuredClone(state);
  const indicator = $("pr-saved");
  if (indicator) indicator.textContent = "Saving…";
  queue = queue
    .then(async () => {
      revision = await write(db, snapshot, revision);
    })
    .catch((err) => {
      toast(err.message);
      $("pr-saved")?.replaceChildren("Save failed. Export your backup.");
      throw err;
    });
  const pending = queue;
  if (indicator)
    pending.then(
      () => {
        if (pending === queue) indicator.textContent = "Saved on this device";
      },
      () => {},
    );
  queue.catch(() => {
    const notice = document.createElement("button");
    notice.id = "save-error";
    notice.textContent =
      "Save failed. Download this tab’s data before reloading.";
    notice.onclick = () =>
      download("dsa-os-recovery.json", JSON.stringify(state, null, 2));
    if (!$("save-error")) document.body.append(notice);
  });
  return queue;
}
if (installCurriculum(state)) await save();
const ctx = { root, state, go, toast, save, esc };
function theme() {
  document.documentElement.dataset.theme =
    state.settings.theme === "system"
      ? matchMedia("(prefers-color-scheme:dark)").matches
        ? "dark"
        : "light"
      : state.settings.theme;
}
matchMedia("(prefers-color-scheme:dark)").onchange = theme;
function settings(first) {
  const s = { ...initial().settings, ...state.settings };
  const field = (key, label, type = "text", min = 0) =>
    "<label>" +
    label +
    '<input name="' +
    key +
    '" type="' +
    type +
    '" ' +
    (type === "number" ? 'required min="' + min + '" max="1440"' : "") +
    ' value="' +
    esc(s[key]) +
    '"></label>';
  const select = (key, label, vals) =>
    "<label>" +
    label +
    '<select name="' +
    key +
    '">' +
    vals
      .map(
        ([v, t]) =>
          '<option value="' +
          v +
          '" ' +
          (String(s[key]) === String(v) ? "selected" : "") +
          ">" +
          t +
          "</option>",
      )
      .join("") +
    "</select></label>";
  root.innerHTML =
    "<h1>" +
    (first ? "Set your practice rhythm" : "Settings") +
    '</h1><p>Leave the deadline blank for flexible planning. You can adjust your schedule anytime.</p><form class="box"><div class="settingsgrid">' +
    field("name", "Display name") +
    field("deadline", "Placement or completion date", "date") +
    field("interviewDate", "Interviews begin", "date") +
    field("bufferDays", "Buffer before interviews (days)", "number") +
    select("experience", "DSA experience", [
      ["beginner", "Starting out"],
      ["returning", "Returning to practice"],
      ["advanced", "Interview preparation"],
    ]) +
    field("revisionBudget", "Daily review limit (minutes)", "number") +
    field("monthlyDay", "Monthly review day (0 for month end)", "number") +
    field("reminderHour", "Telegram reminder hour (0–23)", "number") +
    "<fieldset><legend>Study days</legend>" +
    ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]
      .map(
        (d, i) =>
          '<label><input type="checkbox" name="studyDay" value="' +
          i +
          '" ' +
          (!s.weekdays || s.weekdays.includes(i) ? "checked" : "") +
          ">" +
          d +
          "</label>",
      )
      .join("") +
    "</fieldset>" +
    field("language", "Programming language") +
    field("timezone", "Time zone") +
    field("minutes", "Weekday minutes", "number") +
    field("weekendMinutes", "Weekend minutes", "number") +
    field("daily", "Daily practice goal", "number", 1) +
    select("passes", "Passes", [
      [1, "One"],
      [2, "Two"],
    ]) +
    select("planningMode", "Pass order", [
      ["rolling", "Rolling"],
      ["sequential", "Sequential"],
    ]) +
    field("gap", "Minimum days between passes", "number", 1) +
    field("weeklyMinutes", "Weekly review minutes", "number") +
    select(
      "weeklyDay",
      "Weekly review day",
      "Sunday Monday Tuesday Wednesday Thursday Friday Saturday"
        .split(" ")
        .map((n, i) => [i, n]),
    ) +
    select(
      "theme",
      "Appearance",
      ["system", "light", "dark"].map((n) => [n, n]),
    ) +
    '<label>Unavailable dates (YYYY-MM-DD, separated by commas)<input name="breaks" value="' +
    esc((s.breaks || []).join(", ")) +
    '"></label><label>Revision intervals in days<input name="intervals" value="' +
    esc(s.intervals.join(", ")) +
    '"></label></div><div class="actions"><button class="primary">Save and continue</button>' +
    (first ? '<button type="button" id="skip">Skip setup</button>' : "") +
    "</div></form>";
  async function finish() {
    state.onboarded = true;
    await save();
    go("today");
  }
  if (first) $("skip").onclick = finish;
  root.querySelector("form").onsubmit = async (ev) => {
    ev.preventDefault();
    const v = Object.fromEntries(new FormData(ev.target));
    try {
      new Intl.DateTimeFormat("en", { timeZone: v.timezone });
    } catch {
      return toast("Enter a valid time zone, such as Asia/Kolkata.");
    }
    for (const k of [
      "minutes",
      "weekendMinutes",
      "daily",
      "passes",
      "gap",
      "weeklyMinutes",
      "weeklyDay",
      "monthlyDay",
      "bufferDays",
      "revisionBudget",
      "reminderHour",
    ])
      v[k] = Number(v[k]);
    v.weekdays = new FormData(ev.target).getAll("studyDay").map(Number);
    delete v.studyDay;
    if (v.monthlyDay > 31 || v.reminderHour > 23)
      return toast("Use a monthly day from 0 to 31 and an hour from 0 to 23.");
    v.breaks = v.breaks
      .split(",")
      .map((x) => x.trim())
      .filter(Boolean);
    if (
      v.breaks.some(
        (x) => !/^\d{4}-\d\d-\d\d$/.test(x) || !Number.isFinite(Date.parse(x)),
      )
    )
      return toast("Use YYYY-MM-DD for unavailable dates.");
    v.intervals = v.intervals.split(",").map(Number);
    if (
      v.intervals.some(
        (x, i) =>
          !Number.isInteger(x) || x < 1 || x > 3650 || x < v.intervals[i - 1],
      )
    )
      return toast("Use increasing whole-day intervals.");
    Object.assign(state.settings, v);
    await finish();
  };
}
function backup() {
  root.innerHTML =
    '<h1>Backups</h1><section class="box"><h2>Export your workspace</h2><p>Keep a JSON copy outside this browser. Clearing site data removes local history.</p><div class="actions"><button class="primary" id="json">Complete JSON</button><button id="problemsCsv">Problems CSV</button><button id="attemptsCsv">Attempts CSV</button><button id="excel">Excel workbook</button></div></section><section class="box"><h2>Restore a backup</h2><input id="file" type="file" accept=".json"><p id="preview"></p><button id="restore" disabled>Replace workspace</button></section>';
  $("json").onclick = () =>
    download("dsa-os-backup.json", JSON.stringify(state, null, 2));
  for (const k of ["problems", "attempts"])
    $(k + "Csv").onclick = () =>
      download(k + ".csv", csv(state[k]), "text/csv");
  $("excel").onclick = () =>
    exportWorkbook(state).catch((e) => toast(e.message));
  let candidate,
    previewId = 0;
  $("file").onchange = async () => {
    const current = ++previewId;
    candidate = null;
    $("restore").disabled = true;
    try {
      const file = $("file").files[0];
      if (!file) return;
      const content = await file.text();
      if (current !== previewId) return;
      candidate = validate(JSON.parse(content));
      $("preview").textContent =
        candidate.problems.length +
        " problems, " +
        candidate.attempts.length +
        " attempts. " +
        candidate.attempts.filter((a) =>
          state.attempts.some((b) => b.id === a.id),
        ).length +
        " matching attempts.";
      $("restore").disabled = false;
    } catch (e) {
      if (current === previewId) $("preview").textContent = e.message;
    }
  };
  $("restore").onclick = async () => {
    if (
      !candidate ||
      !confirm(
        "Replace this workspace? A copy of your current data will download first.",
      )
    )
      return;
    $("json").click();
    state = ctx.state = candidate;
    installCurriculum(state);
    await save();
    go("today");
  };
}
function today(reviews) {
  const s = state.settings,
    now = new Date(),
    day = localDay(now, s.timezone),
    m = stats(state, now);
  const tasks = plan(state, now, reviews ? "revision" : mode);
  const active = Object.values(state.practiceTimers || {})[0];
  const countdown = s.interviewDate
    ? Math.round((Date.parse(s.interviewDate) - Date.parse(day)) / 86400000)
    : null;
  const first = tasks[0],
    done = new Set(
      state.attempts
        .filter(
          (a) =>
            localDay(a.at, s.timezone) === day &&
            (a.outcome !== "failed" || a.meaningful),
        )
        .map((a) => a.problemId),
    ).size;
  const due = state.problems.filter((p) => {
    if (p.archived || (p.parked && (!p.returnDate || p.returnDate > day)))
      return false;
    const d = progress(p, state.attempts, s).due;
    return d && d <= day;
  });
  ctx.tasks = tasks;
  const route = (t) =>
    link(
      t.mode === "learn" ? "session" : t.mode === "pass2" ? "pass2" : "blind",
      t.problem.id,
    );
  const items = reviews
    ? due.map(
        (problem) =>
          tasks.find((t) => t.problem.id === problem.id) || {
            problem,
            mode: "review",
            reason: progress(problem, state.attempts, s).reason,
          },
      )
    : tasks;
  if (reviews) ctx.tasks = items;
  const deferred = due.filter(
    (p) => !tasks.some((t) => t.problem.id === p.id),
  ).length;
  const rows = items
    .map(
      (t) =>
        '<div class="queue-row"><span class="rowicon">' +
        icon(t.mode === "learn" ? 1 : 2) +
        '</span><div><a href="' +
        esc(route(t)) +
        '">' +
        esc(t.problem.title) +
        "</a><small>" +
        esc(t.reason) +
        '</small></div><span class="tail">' +
        (t.minutes ? t.minutes + " min" : "Due") +
        " &nbsp; →</span></div>",
    )
    .join("");
  const metric = (label, value, unit) =>
    '<div class="metric"><span>' +
    label +
    "</span><strong>" +
    value +
    " <small>" +
    unit +
    "</small></strong></div>";
  const bar = (label, n) =>
    '<div class="strip">' +
    label +
    "<b>" +
    n +
    " / " +
    m.total +
    '</b></div><div class="track"><i style="width:' +
    (m.total ? (100 * n) / m.total : 0) +
    '%"></i></div>';
  root.innerHTML =
    '<div class="headrow"><div><h1>' +
    (reviews ? "Revision queue" : "Today") +
    "</h1><p>" +
    new Intl.DateTimeFormat("en", {
      dateStyle: "full",
      timeZone: s.timezone,
    }).format(now) +
    '</p></div><select id="mode" aria-label="Practice mode">' +
    Object.entries({
      normal: "Normal day",
      busy: "15-minute session",
      recovery: "Resume after a break",
      exam: "Exam mode",
      intensive: "Intensive",
      placement: "Placement prep",
      revision: "Revision only",
    })
      .map(
        ([v, l]) =>
          '<option value="' +
          v +
          '" ' +
          (v === mode ? "selected" : "") +
          ">" +
          l +
          "</option>",
      )
      .join("") +
    "</select></div>" +
    (reviews
      ? '<div class="box">' +
        (rows ||
          "<p>No reviews due. Your next review appears here when it’s ready.</p>") +
        "</div>"
      : '<section class="hero"><div class="eyebrow"><span class="dot"></span> Today’s plan</div><h2>' +
        (active
          ? "Continue your session"
          : first
            ? tasks.length +
              " " +
              (tasks.length === 1 ? "problem" : "problems") +
              " · " +
              tasks.reduce((sum, t) => sum + t.minutes, 0) +
              " min"
            : "Plan complete") +
        "</h2><p>" +
        (first
          ? "Start with " + esc(first.problem.title) + ". " + esc(first.reason)
          : "Check your library or adjust your study time.") +
        '</p><button id="start">' +
        (active
          ? "Resume session"
          : first
            ? "Start today’s session"
            : "Open problem library") +
        ' &nbsp; →</button><svg class="hero-art" viewBox="0 0 360 310" aria-hidden="true">' +
        Array.from(
          { length: 14 },
          (_, i) =>
            '<path d="M180 ' +
            (8 + i * 14) +
            'l145 67 -145 67 -145 -67z" stroke="' +
            (i < 3 ? "#ff625a" : "#80413f") +
            '" stroke-width="1.3" fill="' +
            (i === 0 ? "#3a2424" : "none") +
            '"/>',
        )
          .reverse()
          .join("") +
        "</svg></section>" +
        '<div class="metrics">' +
        metric("Daily goal", done, "/ " + s.daily) +
        metric("Practice streak", m.streak, "days") +
        metric("Time today", Math.round(m.minutes * 10) / 10, "min") +
        metric("Reviews due", due.length, m.overdue + " overdue") +
        '</div><div class="dashgrid"><section class="box"><div class="sectionhead"><h2>Up next</h2><a class="link" href="#revision">All reviews →</a></div>' +
        (rows || "<p>No tasks fit the remaining budget.</p>") +
        '<footer><a class="link" href="#problems">Browse problems →</a></footer></section><section class="box"><div class="sectionhead"><h2>Sheet progress</h2><a class="link" href="#planner">Planner →</a></div>' +
        bar("Pass 1 · Learning", m.pass1) +
        bar("Pass 2 · Independent", m.pass2) +
        '<p class="micro">Projected completion</p><h3>' +
        esc(m.projected || "Set availability") +
        "</h3><p>" +
        (!(s.deadline || s.interviewDate)
          ? "Flexible schedule"
          : m.feasible
            ? "On track"
            : "Adjust your pace") +
        '</p><p class="micro">Focus area</p><p>' +
        esc(m.weak) +
        '</p></section></div><div class="actions"><button id="busy">I only have 15 minutes</button><button id="resume">Resume after a break</button></div>');
  if (!reviews && countdown !== null)
    root
      .querySelector(".headrow p")
      .insertAdjacentText(
        "beforeend",
        countdown > 0
          ? " · " + countdown + " days to interviews"
          : countdown === 0
            ? " · Interviews begin today"
            : " · Interviews started",
      );
  if (!reviews && deferred)
    root
      .querySelector(".dashgrid .box footer")
      .insertAdjacentHTML(
        "afterbegin",
        "<p>" +
          deferred +
          " reviews outside this plan. Open the queue to review them.</p>",
      );
  if (reviews) {
    $("mode").hidden = true;
    return;
  }
  $("mode").onchange = (e) => {
    mode = e.target.value;
    today(false);
  };
  $("busy").onclick = () => {
    mode = "busy";
    today(false);
  };
  $("resume").onclick = () => {
    mode = "recovery";
    today(false);
  };
  $("start").onclick = () => {
    if (active) {
      const id = Object.keys(state.practiceTimers)[0];
      go(
        active.mode === "pass2" ? "pass2" : active.blind ? "blind" : "session",
        id,
      );
    } else if (first) location.hash = route(first);
    else go("problems");
  };
}
function render() {
  const [page, id] = location.hash.slice(1).split("/");
  let decodedId;
  try {
    decodedId = decodeURIComponent(id || "");
  } catch {
    decodedId = "";
  }
  const current = Object.hasOwn(pages, page)
    ? page
    : state.onboarded
      ? "today"
      : "onboarding";
  document.body.classList.remove("menu-open");
  theme();
  $("crumb").textContent = pages[current];
  let n = 0;
  $("sidebar").innerHTML =
    '<a class="brand" href="#today"><img src="logo.svg" alt="">DSA <i>OS</i></a>' +
    Object.entries(groups)
      .map(
        ([g, items]) =>
          '<div class="navlabel">' +
          g +
          "</div>" +
          Object.entries(items)
            .map(
              ([key, label]) =>
                '<a class="navlink ' +
                (key === current ? "active" : "") +
                '" href="#' +
                key +
                '">' +
                icon(n++) +
                label +
                "</a>",
            )
            .join(""),
      )
      .join("") +
    '<div class="profile"><span class="avatar">' +
    esc((state.settings.name || "P")[0]) +
    "</span><div>" +
    esc(state.settings.name || "Personal") +
    "<small>Local workspace</small></div></div>";
  root.replaceChildren();
  root.focus();
  window.scrollTo(0, 0);
  if (["settings", "onboarding"].includes(current))
    settings(current === "onboarding");
  else if (["today", "revision"].includes(current))
    today(current === "revision");
  else if (current === "backup") backup();
  else if (current === "integrations") renderCloud(ctx);
  else if (
    ["detail", "session", "pass2", "blind", "problems", "a2z"].includes(current)
  )
    renderPractice(ctx, current, decodedId);
  else renderKnowledge(ctx, current, decodedId);
}
$("menu").onclick = () => document.body.classList.toggle("menu-open");
$("search").onclick = () => {
  $("palette").showModal();
  $("query").value = "";
  $("query").focus();
  $("query").oninput();
};
$("query").oninput = () => {
  const q = $("query").value.toLowerCase();
  $("results").innerHTML =
    [
      ...Object.entries(pages)
        .filter(
          ([p]) =>
            !["detail", "session", "blind", "pass2", "teach"].includes(p),
        )
        .map(([p, title]) => [link(p), title, title]),
      ...state.problems.map((p) => [
        link("detail", p.id),
        p.title,
        JSON.stringify([p, state.attempts.filter((a) => a.problemId === p.id)]),
      ]),
    ]
      .filter((x) => x[2].toLowerCase().includes(q))
      .slice(0, 30)
      .map(
        ([url, title]) => '<a href="' + esc(url) + '">' + esc(title) + "</a>",
      )
      .join("") || "No matches";
};
$("results").onclick = () => $("palette").close();
document.onkeydown = (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key === "k") {
    e.preventDefault();
    $("search").click();
  }
  if (e.key === "Escape") document.body.classList.remove("menu-open");
};
window.onhashchange = render;
render();
if ("serviceWorker" in navigator)
  navigator.serviceWorker
    .register("./sw.js")
    .catch(() => toast("Offline cache unavailable."));
