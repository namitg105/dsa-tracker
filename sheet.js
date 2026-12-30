import { progress, localDay } from "./engine.js";
import { sheet } from "./a2z.js";

export function renderSheet({ root, state, go, save, esc, toast }) {
  const items = state.problems.filter((p) => p.sheet === sheet && p.sourceId);
  const day = localDay(new Date(), state.settings.timezone);
  items.sort((a, b) => a.order - b.order);
  const sections = new Map(items.map((p) => [p.step, p.topic]));
  const byId = new Map(items.map((p) => [p.id, p]));
  const selected = new Set();
  const get = (id) => root.querySelector("#az-" + id);
  const info = (p) => progress(p, state.attempts, state.settings);
  const label = (p) =>
    p.kind === "problem"
      ? "Problem"
      : p.kind === "theory"
        ? "Lesson"
        : "Contest";
  root.innerHTML = `<div class="pr-heading"><h1>Striver A-to-Z</h1><a class="link" href="https://takeuforward.org/strivers-a2z-dsa-course/strivers-a2z-dsa-course-sheet-2/" target="_blank" rel="noopener noreferrer">Official sheet ↗</a></div>
 <p>Mark questions you’ve solved before. This counts toward Pass 1 and schedules recall without adding practice time or streaks.</p>
 <section class="box"><div id="az-progress"></div>
 <div class="pr-toolbar"><input type="search" id="az-search" placeholder="Search questions or patterns" aria-label="Search sheet">
 <select id="az-step" aria-label="Section"><option value="">All sections</option>${[...sections].map(([n, t]) => `<option value="${n}">${n}. ${esc(t)}</option>`).join("")}</select>
 <select id="az-filter" aria-label="Status"><option value="all">All questions</option><option value="todo">Not completed</option><option value="done">Completed</option><option value="marked">Marked by me</option><option value="due">Due for review</option><option value="queued">Scheduled reviews</option><option value="pass2">Pass 2 pending</option><option value="theory">Lessons</option><option value="contest">Contests</option></select></div>
 <div class="actions"><label>Completed on <input type="date" id="az-date" value="${day}" max="${day}" required></label><button id="az-select">Select visible</button><button id="az-mark" class="primary" disabled>Mark selected</button><button id="az-queue" disabled>Review selected</button></div>
 <p id="az-count" aria-live="polite"></p><div id="az-list"></div></section>`;
  if (
    items.some((p) => p.kind === "problem" && p.primary === false) ||
    (state.settings.primarySheet && state.settings.primarySheet !== sheet)
  ) {
    const activate = document.createElement("button");
    activate.textContent = "Use A-to-Z for my daily plan";
    activate.onclick = async () => {
      if (
        !confirm(
          "Use the A-to-Z questions for your daily plan? Other sheets and their history stay in your library.",
        )
      )
        return;
      state.settings.primarySheet = sheet;
      for (const p of items) p.primary = p.kind === "problem";
      await save();
      activate.remove();
      toast("A-to-Z is now your primary sheet");
    };
    get("progress").before(activate);
  }
  const pick = () => {
    get("mark").disabled = get("queue").disabled = !selected.size;
    get("mark").textContent = selected.size
      ? "Mark " + selected.size + " selected"
      : "Mark selected";
  };
  let visible = [];
  function show() {
    selected.clear();
    pick();
    const query = get("search").value.trim().toLowerCase(),
      step = get("step").value,
      status = get("filter").value;
    const rows = items.map((p) => ({ p, r: info(p) }));
    const questions = rows.filter(({ p }) => p.kind === "problem");
    const count = questions.filter(({ r }) => r.pass1).length;
    get("progress").innerHTML =
      `<div class="strip"><strong>Pass 1 · ${count} / ${questions.length}</strong><span>Pass 2 · ${questions.filter(({ r }) => r.pass2).length}</span></div><div class="track"><i style="width:${(100 * count) / Math.max(1, questions.length)}%"></i></div>`;
    visible = rows.filter(({ p, r }) => {
      if (step && +step !== p.step) return false;
      if (
        ![p.title, p.topic, p.subtopic, p.pattern]
          .join(" ")
          .toLowerCase()
          .includes(query)
      )
        return false;
      if (status === "theory" || status === "contest") return p.kind === status;
      return (
        p.kind === "problem" &&
        {
          all: true,
          todo: !r.pass1,
          done: r.pass1,
          marked: !!p.completedOn,
          due: r.due && r.due <= day,
          queued: !!r.due,
          pass2: r.pass1 && !r.pass2,
        }[status]
      );
    });
    get("count").textContent = visible.length + " matching entries";
    const parts = [];
    let section;
    for (const { p, r } of visible) {
      if (p.step !== section) {
        section = p.step;
        parts.push(`<h3 class="az-section">${p.step}. ${esc(p.topic)}</h3>`);
      }
      const id = esc(p.id),
        question = p.kind === "problem";
      const status = r.pass2
        ? "Pass 2 complete"
        : r.pass1
          ? p.completedOn
            ? "Marked complete"
            : "Pass 1 complete"
          : r.last
            ? "Attempted"
            : "To do";
      parts.push(`<article class="az-row">
    ${question ? `<input type="checkbox" data-pick="${id}" aria-label="Select ${esc(p.title)}">` : ""}
    <div><a href="${esc(p.url)}" target="_blank" rel="noopener noreferrer"><strong>${esc(p.title)} ↗</strong></a>
    <small>${esc([p.subtopic, p.pattern, question ? status : label(p), r.due ? "Review " + r.due : ""].filter(Boolean).join(" · "))}</small></div>
    <div class="az-actions">${p.leetcode ? `<a href="${esc(p.leetcode)}" target="_blank" rel="noopener noreferrer">LeetCode ↗</a>` : ""}
    ${
      question
        ? `<button data-mark="${id}" ${r.pass1 && !p.completedOn ? "disabled" : ""}>${p.completedOn ? "Unmark" : r.pass1 ? "Done" : "Mark done"}</button>
    <button data-review="${id}">Review</button><button data-queue="${id}">${p.reviewOn ? "Remove reminder" : "Review later"}</button>
    <button data-detail="${id}">Details</button>`
        : ""
    }</div></article>`);
    }
    get("list").innerHTML =
      parts.join("") || "<p>No matches. Try another section or filter.</p>";
    get("select").disabled = !visible.some(({ p }) => p.kind === "problem");
  }
  async function update(ids, action) {
    const date = get("date");
    if (action === "mark" && !date.reportValidity()) return;
    let changes = 0;
    for (const id of ids) {
      const p = byId.get(id),
        r = info(p);
      if (action === "mark" && !r.pass1) {
        p.completedOn = date.value;
        changes++;
      }
      if (action === "undo") {
        delete p.completedOn;
        changes++;
      }
      if (action === "queue") {
        p.reviewOn = day;
        p.reviewFor = r.last?.id;
        changes++;
      }
      if (action === "remove") {
        delete p.reviewOn;
        delete p.reviewFor;
        changes++;
      }
    }
    if (!changes) return toast("Already complete.");
    const offset = window.scrollY;
    await save();
    show();
    window.scrollTo(0, offset);
    toast(
      action === "queue" ? "Added to the revision queue" : changes + " updated",
    );
  }
  get("list").onchange = (ev) => {
    const box = ev.target;
    if (!box.dataset.pick) return;
    box.checked
      ? selected.add(box.dataset.pick)
      : selected.delete(box.dataset.pick);
    pick();
  };
  get("list").onclick = (ev) => {
    const b = ev.target.closest("button");
    if (!b) return;
    const { mark, review, queue, detail } = b.dataset;
    if (mark) update([mark], byId.get(mark).completedOn ? "undo" : "mark");
    if (queue) update([queue], byId.get(queue).reviewOn ? "remove" : "queue");
    if (review) go("blind", review);
    if (detail) go("detail", detail);
  };
  get("select").onclick = () => {
    const boxes = get("list").querySelectorAll("[data-pick]");
    const all = [...boxes].every((box) => box.checked);
    selected.clear();
    for (const box of boxes) {
      box.checked = !all;
      if (!all) selected.add(box.dataset.pick);
    }
    pick();
  };
  get("mark").onclick = () => update(selected, "mark");
  get("queue").onclick = () => update(selected, "queue");
  get("search").oninput = show;
  get("step").onchange = get("filter").onchange = show;
  show();
}
