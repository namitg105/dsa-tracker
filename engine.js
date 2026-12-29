const DAY = 86400000;
const DEFAULT_INTERVALS = [1, 3, 7, 14, 30, 60, 90];
const formatters = new Map();

export function localDay(date, timezone = "Asia/Kolkata") {
  if (!formatters.has(timezone)) {
    formatters.set(
      timezone,
      new Intl.DateTimeFormat("en-CA", {
        timeZone: timezone,
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }),
    );
  }
  const parts = Object.fromEntries(
    formatters
      .get(timezone)
      .formatToParts(new Date(date))
      .map((p) => [p.type, p.value]),
  );
  return [parts.year, parts.month, parts.day].join("-");
}

export function addDays(day, count) {
  return new Date(Date.parse(day) + count * DAY).toISOString().slice(0, 10);
}
const daysBetween = (start, end) =>
  Math.round((Date.parse(end) - Date.parse(start)) / DAY);
const sum = (values) => values.reduce((total, value) => total + value, 0);
const avg = (values) => (values.length ? sum(values) / values.length : 0);
const full = (a) =>
  !a.revisionType ||
  ["full", "full-resolve", "Full Re-solve"].includes(a.revisionType);
const independent = (a) => a?.outcome === "independent" && !a.reveals?.length;
const duration = (a) => Math.max(0, Number(a.minutes) || 0);
const success = (a) =>
  full(a) &&
  (independent(a) ||
    (a.verified === true && !["failed", "independent"].includes(a.outcome)));
const practice = (a) =>
  success(a) ||
  a.meaningful === true ||
  (a.outcome !== "failed" && duration(a) > 0);
const compare = (a, b) =>
  Date.parse(a.at) - Date.parse(b.at) ||
  String(a.id).localeCompare(String(b.id));
const history = (attempts, id) =>
  attempts
    .filter((a) => a.problemId === id && Number.isFinite(Date.parse(a.at)))
    .sort(compare);
const gap = (s) => Math.max(0, Number(s.gap ?? 7));

function replay(list, settings) {
  const configured = settings.intervals;
  const intervals =
    Array.isArray(configured) &&
    configured.length &&
    configured.every(
      (v, i) =>
        Number.isInteger(v) &&
        v >= 1 &&
        v <= 3650 &&
        (!i || v >= configured[i - 1]),
    )
      ? configured
      : DEFAULT_INTERVALS;
  let stage = 0,
    lapses = 0,
    due = null,
    previousInterval = null,
    interval = null;
  let first = null,
    second = null,
    lastAdvanceDay = null,
    reason = "No attempts yet.";
  const recallDates = new Set(),
    events = [];
  for (const [i, a] of list.entries()) {
    const day = localDay(a.at, settings.timezone);
    const review = ["review", "pass2"].includes(a.mode);
    const rating = String(a.rating || "").toLowerCase();
    const independentCode = full(a) && independent(a);
    if (!first && success(a) && a.mode !== "pass2") first = a;
    else if (
      first &&
      !second &&
      independentCode &&
      a.blind === true &&
      (a.mode === "pass2" ||
        (a.mode === "review" && a.revisionType === "full")) &&
      Date.parse(a.at) > Date.parse(first.at) &&
      daysBetween(localDay(first.at, settings.timezone), day) >= gap(settings)
    )
      second = a;

    previousInterval = interval;
    if (!i) {
      interval = 1;
      reason = "Recall the first attempt tomorrow.";
    } else if (a.outcome === "failed" || rating === "again") {
      stage = 0;
      interval = 1;
      lapses += Number(review);
      reason = "Recall failed. Revisit tomorrow.";
    } else if (
      !independent(a) ||
      rating === "hard" ||
      Number(a.confidence || 3) <= 2
    ) {
      stage = Math.min(stage, 1);
      interval = Math.min(3, intervals[stage]);
      reason =
        "Assistance, low confidence or difficult recall calls for a short follow-up.";
    } else if (!review || !full(a)) {
      interval = Math.min(3, intervals[stage]);
      reason = "Use a short follow-up to check independent coding.";
    } else if (
      lastAdvanceDay !== day &&
      due <= day &&
      ["good", "easy"].includes(rating)
    ) {
      const step =
        rating === "easy" && Number(a.confidence || 3) >= 4 && lapses < 2
          ? 2
          : 1;
      stage = Math.min(intervals.length - 1, stage + step);
      interval = intervals[stage];
      lastAdvanceDay = day;
      recallDates.add(day);
      reason =
        "Independent delayed recall earned a " + interval + "-day interval.";
    } else {
      reason =
        "Keep the existing review date until a qualifying delayed recall.";
      events.push({ attemptId: a.id, stage, interval, due, reason, lapses });
      continue;
    }
    due = addDays(day, interval);
    events.push({ attemptId: a.id, stage, interval, due, reason, lapses });
  }
  const last = list.at(-1);
  const mastery = !last
    ? "Unseen"
    : !success(last) || String(last.rating).toLowerCase() === "again"
      ? "Learning"
      : !independent(last)
        ? "Understood"
        : recallDates.size >= 2 && second
          ? "Interview Ready"
          : recallDates.size &&
              first &&
              [...recallDates].some(
                (d) => d > localDay(first.at, settings.timezone),
              )
            ? "Retained"
            : "Independently Solvable";
  return {
    pass1: !!first,
    pass2: !!second,
    first,
    second,
    due,
    stage,
    lapses,
    previousInterval,
    interval,
    mastery,
    reason,
    events,
    last,
  };
}

export function progress(problem, attempts, settings = {}) {
  const list = history(attempts, problem.id);
  const marked = problem.completedOn;
  const result = replay(list, settings);
  if (
    marked &&
    /^\d{4}-\d{2}-\d{2}$/.test(marked) &&
    (!result.first || marked < localDay(result.first.at, settings.timezone))
  ) {
    result.first = { at: marked + "T12:00:00Z", manual: true };
    result.pass1 = true;
    result.second =
      list.find(
        (a) =>
          a.blind &&
          independent(a) &&
          full(a) &&
          (a.mode === "pass2" ||
            (a.mode === "review" && a.revisionType === "full")) &&
          daysBetween(marked, localDay(a.at, settings.timezone)) >=
            Math.max(1, gap(settings)),
      ) || null;
    result.pass2 = !!result.second;
    if (!result.last || localDay(result.last.at, settings.timezone) < marked) {
      result.due = addDays(marked, 1);
      result.reason = "Marked complete. Check recall tomorrow.";
      result.mastery = "Understood";
      result.interval = 1;
    }
  }
  if (
    problem.reviewOn &&
    (!result.last || problem.reviewFor === result.last.id)
  ) {
    result.due = problem.reviewOn;
    result.reason = "Review requested by you.";
  }
  const override = problem.reviewOverride;
  if (
    override &&
    result.last &&
    override.attemptId === result.last.id &&
    /^\d{4}-\d{2}-\d{2}$/.test(override.due)
  ) {
    result.due = override.due;
    result.reason = "Manually rescheduled for " + override.due + ".";
  }
  return result;
}

function budget(day, s) {
  const weekday = new Date(day).getUTCDay();
  if (Array.isArray(s.weekdays) && !s.weekdays.includes(weekday)) return 0;
  if (
    (s.breaks || []).some((b) =>
      typeof b === "string" ? b === day : b.start <= day && day <= b.end,
    )
  )
    return 0;
  return Math.max(
    0,
    Number(
      (weekday === 6 || !weekday ? s.weekendMinutes : s.minutes) ??
        s.minutes ??
        60,
    ),
  );
}
function context(state, now) {
  const s = state.settings || {},
    today = localDay(now, s.timezone);
  const grouped = new Map(),
    attempts = state.attempts
      .filter((a) => Date.parse(a.at) <= Number(new Date(now)))
      .sort(compare);
  for (const a of attempts) {
    if (!grouped.has(a.problemId)) grouped.set(a.problemId, []);
    grouped.get(a.problemId).push(a);
  }
  const rows = state.problems
    .filter(
      (p) =>
        !["theory", "contest"].includes(
          String(p.kind || p.type).toLowerCase(),
        ) &&
        !p.archived &&
        p.primary !== false &&
        (!s.primarySheet || p.sheet === s.primarySheet),
    )
    .map((p) => {
      const list = grouped.get(p.id) || [],
        r = progress(p, list, s);
      const times = list
        .filter((a) => full(a) && practice(a))
        .map(duration)
        .filter(Boolean);
      const cost = Math.ceil(
        avg(times) ||
          { easy: 20, medium: 35, hard: 50 }[
            String(p.difficulty).toLowerCase()
          ] ||
          25,
      );
      return { p, list, r, cost };
    });
  return { s, today, rows, attempts };
}

export function plan(state, now = new Date(), mode = "normal") {
  const { s, today, rows, attempts } = context(state, now);
  const todayMinutes = sum(
    attempts.filter((a) => localDay(a.at, s.timezone) === today).map(duration),
  );
  let remaining = Math.max(
    0,
    budget(today, s) * (mode === "intensive" ? 1.5 : 1) - todayMinutes,
  );
  if (["busy", "recovery", "exam"].includes(mode))
    remaining = Math.min(remaining, 15);
  let reviewTime = Math.max(
    0,
    Number(s.revisionBudget ?? remaining) -
      sum(
        attempts
          .filter(
            (a) => a.mode === "review" && localDay(a.at, s.timezone) === today,
          )
          .map(duration),
      ),
  );
  const allowPass2 =
    s.passes !== 1 &&
    (s.planningMode !== "sequential" || rows.every((x) => x.r.pass1));
  const candidates = [];
  const urgent = mode === "placement";
  for (const { p, r, cost } of rows) {
    if (p.parked && (!p.returnDate || p.returnDate > today)) continue;
    const age = r.last
      ? daysBetween(localDay(r.last.at, s.timezone), today)
      : 0;
    if (r.last && !age && r.due !== today && !p.reviewOn) continue;
    const overdue = r.due ? daysBetween(r.due, today) : -1;
    const eligible =
      allowPass2 &&
      r.first &&
      !r.second &&
      daysBetween(
        r.first.manual ? p.completedOn : localDay(r.first.at, s.timezone),
        today,
      ) >= gap(s);
    if (
      p.reviewOverride &&
      p.reviewOverride.attemptId === r.last?.id &&
      r.due > today &&
      !eligible &&
      mode !== "recovery"
    )
      continue;
    if (overdue >= 0 || eligible || (mode === "recovery" && r.last)) {
      const deep = eligible || r.stage >= 2;
      const minutes = deep ? cost : independent(r.last) ? 3 : 7;
      const obligations = [
        overdue >= 0 && "scheduled recall",
        eligible && "eligible second pass",
      ].filter(Boolean);
      candidates.push({
        problem: p,
        mode: eligible ? "pass2" : "review",
        minutes,
        revisionType: deep
          ? "full"
          : minutes === 3
            ? "flash"
            : "reconstruction",
        reason:
          overdue > 0
            ? "Review overdue by " + overdue + " days."
            : overdue === 0
              ? r.reason
              : eligible
                ? "Ready for a separate blind re-solve."
                : "Check recall after your break.",
        score:
          50 +
          Math.max(0, overdue) +
          Math.min(8, r.lapses * 2) +
          (!independent(r.last) ? 4 : 0),
        obligations,
      });
    } else if (
      !r.pass1 &&
      !(p.reviewOn && r.due === p.reviewOn) &&
      !["exam", "revision", "revision-only"].includes(mode)
    ) {
      candidates.push({
        problem: p,
        mode: "learn",
        revisionType: "full",
        minutes: cost,
        reason: r.last
          ? "Reconstruct and verify the earlier attempt."
          : "Next in curriculum order.",
        score: urgent ? 45 : 10,
        obligations: ["first pass"],
      });
    }
  }
  candidates.sort(
    (a, b) =>
      b.score - a.score ||
      (a.problem.order || 0) - (b.problem.order || 0) ||
      String(a.problem.id).localeCompare(String(b.problem.id)),
  );
  const tasks = [];
  const fresh = candidates.find((c) => c.mode === "learn");
  if (
    fresh &&
    remaining >= 20 &&
    mode === "normal" &&
    candidates[0].mode === "review" &&
    candidates[0].minutes + fresh.minutes > remaining
  ) {
    reviewTime = Math.min(reviewTime, Math.max(3, remaining - 15));
  }
  for (const c of candidates) {
    const limit =
      c.mode === "review" ? Math.min(remaining, reviewTime) : remaining;
    if (limit < 3) continue;
    if (c.minutes > limit) {
      if (
        c.mode === "learn" &&
        !["busy", "recovery", "exam"].includes(mode) &&
        tasks.length
      )
        continue;
      if (c.mode !== "learn") {
        c.mode = "review";
        c.revisionType = "flash";
        c.obligations = c.obligations.filter(
          (x) => x !== "eligible second pass",
        );
      }
      c.minutes = Math.min(limit, c.mode === "review" ? 3 : 15);
      c.reason +=
        c.mode === "review"
          ? " Use brief recall today."
          : " Start with a timed attempt.";
    }
    tasks.push(c);
    remaining -= c.minutes;
    if (c.mode === "review") reviewTime -= c.minutes;
  }
  return tasks;
}
function streaks(dates, today) {
  const unique = [...new Set(dates)].sort();
  let longest = 0,
    run = 0,
    previous = null;
  for (const date of unique) {
    run = previous && daysBetween(previous, date) === 1 ? run + 1 : 1;
    longest = Math.max(longest, run);
    previous = date;
  }
  return {
    current: previous && daysBetween(previous, today) <= 1 ? run : 0,
    longest,
    activeDays: unique.length,
  };
}

function projection(rows, s, today, todayMinutes) {
  const two = Number(s.passes ?? 2) > 1;
  const jobs = rows
    .filter((x) => (two ? !x.r.pass2 : !x.r.pass1))
    .map(({ p, r, cost, list }) => {
      const successes = list.filter(success).length;
      const multiplier = (list.length + 3) / (successes + 3);
      const firstCost = Math.ceil(cost * multiplier);
      return {
        order: p.order || 0,
        first: r.first ? 0 : firstCost,
        second: two ? Math.ceil(firstCost * 0.85) : 0,
        eligible: r.first
          ? addDays(
              r.first.manual ? p.completedOn : localDay(r.first.at, s.timezone),
              gap(s),
            )
          : null,
      };
    })
    .sort((a, b) => a.order - b.order);
  const remaining = jobs.reduce(
    (n, j) => n + Number(j.first > 0) + Number(j.second > 0),
    0,
  );
  const workloadMinutes = sum(jobs.map((j) => j.first + j.second));
  let pending = remaining,
    projected = !remaining ? today : null;
  // Carry study minutes across days so a 45-minute problem can fit short sessions.
  const reserve = Math.min(
    0.8,
    Math.max(0, Number(s.revisionFraction ?? 0.25)),
  );
  const hasCapacity = Array.from({ length: 7 }, (_, i) =>
    budget(addDays(today, i), { ...s, breaks: [] }),
  ).some(Boolean);
  for (
    let day = today, i = 0;
    hasCapacity && pending && i < 3653;
    i++, day = addDays(day, 1)
  ) {
    let available = Math.max(
      0,
      budget(day, s) * (1 - reserve) - (i === 0 ? todayMinutes : 0),
    );
    const allowSecond =
      s.planningMode !== "sequential" || jobs.every((j) => !j.first);
    for (const phase of ["second", "first"]) {
      if (!available || (phase === "second" && !allowSecond)) continue;
      for (const j of jobs) {
        if (
          !j[phase] ||
          (phase === "second" && (!j.eligible || j.eligible > day))
        )
          continue;
        const used = Math.min(available, j[phase]);
        available -= used;
        j[phase] -= used;
        if (!j[phase]) {
          pending--;
          if (phase === "first") j.eligible = addDays(day, Math.max(1, gap(s)));
        }
        if (!available) break;
      }
    }
    if (!pending) projected = day;
  }
  const interviewEnd = s.interviewDate
    ? addDays(s.interviewDate, -Number(s.bufferDays || 0))
    : null;
  const end = s.deadline
    ? interviewEnd && interviewEnd < s.deadline
      ? interviewEnd
      : s.deadline
    : interviewEnd;
  let availableDays = 0;
  if (end)
    for (let d = today; d <= end; d = addDays(d, 1))
      if (budget(d, s) > (d === today ? todayMinutes : 0)) availableDays++;
  return {
    remaining,
    workloadMinutes,
    projected,
    availableDays,
    pace: end && availableDays ? remaining / availableDays : null,
    feasible: end ? !!projected && projected <= end : null,
    marginDays: end && projected ? daysBetween(projected, end) : null,
    dailyMinutes: availableDays
      ? Math.ceil(workloadMinutes / (1 - reserve) / availableDays)
      : null,
  };
}

export function stats(state, now = new Date()) {
  const { s, today, rows, attempts } = context(state, now);
  const dates = attempts.map((a) => localDay(a.at, s.timezone));
  const practiced = attempts.filter(practice);
  const activity = streaks(
    practiced.map((a) => localDay(a.at, s.timezone)),
    today,
  );
  const minutes = sum(
    attempts.map((a, i) => (dates[i] === today ? duration(a) : 0)),
  );
  const groups = new Map();
  for (const { p, list } of rows) {
    if (!list.length) continue;
    const key = p.pattern || p.topic || "Uncategorized";
    const g = groups.get(key) || {
      pattern: key,
      problems: 0,
      attempts: 0,
      independent: 0,
      lapses: 0,
    };
    g.problems++;
    g.attempts += list.length;
    g.independent += list.filter(independent).length;
    g.lapses += list.filter(
      (a) =>
        a.mode !== "learn" &&
        (String(a.rating).toLowerCase() === "again" || a.outcome === "failed"),
    ).length;
    groups.set(key, g);
  }
  const patterns = [...groups.values()].sort(
    (a, b) =>
      a.independent / a.attempts - b.independent / b.attempts ||
      b.lapses - a.lapses ||
      a.pattern.localeCompare(b.pattern),
  );
  const weak = patterns.find((p) => p.independent < p.attempts);
  const last = practiced.at(-1);
  const missedDays = last
    ? Math.max(0, daysBetween(localDay(last.at, s.timezone), today) - 1)
    : 0;
  return {
    minutes,
    weekMinutes: sum(
      attempts.map((a, i) =>
        daysBetween(dates[i], today) < 7 ? duration(a) : 0,
      ),
    ),
    streak: activity.current,
    longest: activity.longest,
    activeDays: activity.activeDays,
    solveStreak: streaks(
      attempts
        .filter((a) => full(a) && independent(a))
        .map((a) => localDay(a.at, s.timezone)),
      today,
    ).current,
    revisionStreak: streaks(
      attempts
        .filter((a) => a.mode !== "learn")
        .map((a) => localDay(a.at, s.timezone)),
      today,
    ).current,
    pass1: rows.filter((x) => x.r.pass1).length,
    pass2: rows.filter((x) => x.r.pass2).length,
    total: rows.length,
    unique: rows.filter((x) => x.list.length).length,
    overdue: rows.filter((x) => x.r.due && x.r.due < today).length,
    missedDays,
    recovery:
      missedDays >= 21
        ? "diagnostic"
        : missedDays >= 7
          ? "assessment"
          : missedDays >= 3
            ? "recovery"
            : "normal",
    patterns,
    weak: weak
      ? weak.pattern +
        " (" +
        weak.independent +
        "/" +
        weak.attempts +
        " independent)"
      : "Insufficient evidence",
    ...projection(rows, s, today, minutes),
  };
}
