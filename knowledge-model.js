const catalog = [
  [
    "Arrays",
    "Arrays",
    "Inspect adjacent elements or maintain a running summary.",
    "Track exactly what the scanned prefix represents.",
  ],
  [
    "Hashing",
    "Hash map",
    "You need repeated membership or frequency lookups.",
    "Map each key to information about values seen so far.",
  ],
  [
    "Arrays",
    "Prefix sums",
    "Several queries ask for sums over contiguous ranges.",
    "Subtract the prefix ending before the range.",
  ],
  [
    "Arrays",
    "Difference arrays",
    "Many interval additions precede one final scan.",
    "Record the change at each boundary, then accumulate.",
  ],
  [
    "Arrays",
    "Two pointers",
    "Sorted order lets you eliminate candidates from either end.",
    "Prove that moving one pointer cannot skip a valid answer.",
  ],
  [
    "Windows",
    "Fixed sliding window",
    "You compare contiguous segments of equal length.",
    "Remove the leaving element and add the entering one.",
  ],
  [
    "Windows",
    "Variable sliding window",
    "A contiguous range has a validity rule that changes monotonically as it expands.",
    "Shrink until the chosen invariant holds.",
  ],
  [
    "Linked lists",
    "Fast and slow pointers",
    "Repeated successor steps may enter a cycle.",
    "Different traversal speeds expose repeated positions.",
  ],
  [
    "Search",
    "Binary search",
    "A sorted sequence splits into two regions.",
    "Keep the answer inside a shrinking search interval.",
  ],
  [
    "Search",
    "Binary search on answer",
    "A numeric answer has a monotonic feasibility check.",
    "Find the transition between impossible and feasible values.",
  ],
  [
    "Stacks",
    "Monotonic stack",
    "You need the next greater or smaller element.",
    "Pending indices stay ordered by their values.",
  ],
  [
    "Windows",
    "Monotonic queue",
    "A moving range needs its minimum or maximum.",
    "Remove stale indices and discard dominated candidates.",
  ],
  [
    "Linked lists",
    "Linked list manipulation",
    "You change node connections in place.",
    "Save the next link before overwriting a pointer.",
  ],
  [
    "Recursion",
    "Recursion",
    "A smaller instance has the same structure.",
    "State a base case and a decreasing measure.",
  ],
  [
    "Recursion",
    "Backtracking",
    "You enumerate constrained choices.",
    "Undo every choice when returning to its caller.",
  ],
  [
    "Optimization",
    "Greedy",
    "A locally optimal choice could be safe globally.",
    "Supply an exchange argument before committing.",
  ],
  [
    "Optimization",
    "Intervals",
    "Ranges overlap or compete for time.",
    "Choose endpoint ordering to match the target.",
  ],
  [
    "Ordering",
    "Heaps",
    "Priorities change while extracting extremes.",
    "The root always has the most urgent remaining priority.",
  ],
  [
    "Ordering",
    "Top K",
    "You need only a small number of ranked results.",
    "Keep the worst retained candidate at the root.",
  ],
  [
    "Trees",
    "Tree traversal",
    "Child subtrees contribute independent summaries.",
    "Choose traversal order from the required dependencies.",
  ],
  [
    "Trees",
    "Binary search trees",
    "Keys on either side obey a search order.",
    "Preserve ancestor bounds during descent.",
  ],
  [
    "Graphs",
    "DFS",
    "Explore one path deeply before considering alternatives.",
    "Track visited state and distinguish active from finished nodes.",
  ],
  [
    "Graphs",
    "BFS",
    "You need minimum hop count with equal edge costs.",
    "Process the frontier one distance layer at a time.",
  ],
  [
    "Graphs",
    "Graph traversal",
    "Reachability depends on neighboring vertices.",
    "Mark a vertex when scheduling its exploration.",
  ],
  [
    "Graphs",
    "Topological sorting",
    "Precedence constraints form a directed acyclic graph.",
    "Emit only nodes whose prerequisites are complete.",
  ],
  [
    "Graphs",
    "Union Find",
    "Repeated queries ask whether nodes are connected.",
    "Each component has one representative root.",
  ],
  [
    "Graphs",
    "Shortest paths",
    "You minimize cumulative edge cost.",
    "Select the relaxation order based on edge weight assumptions.",
  ],
  [
    "Graphs",
    "Minimum spanning trees",
    "All vertices must connect at minimum total cost.",
    "Use a safe edge crossing a cut.",
  ],
  [
    "Strings",
    "Tries",
    "Many keys share prefixes.",
    "Each path corresponds to a prefix.",
  ],
  [
    "Numbers",
    "Bit manipulation",
    "Small flags or binary structure encode state.",
    "Check bit width and signedness assumptions.",
  ],
  [
    "Dynamic programming",
    "Dynamic programming",
    "Subproblems recur and their answers compose.",
    "Define the meaning of a state before deriving transitions.",
  ],
  [
    "Dynamic programming",
    "Knapsack",
    "Choices compete for a limited capacity.",
    "Track capacity and which items are available.",
  ],
  [
    "Dynamic programming",
    "Subsequences",
    "You may skip elements while preserving order.",
    "Separate taking and skipping the current element.",
  ],
  [
    "Dynamic programming",
    "Grid DP",
    "Paths enter cells from earlier neighbors.",
    "Accumulate contributions in dependency order.",
  ],
  [
    "Dynamic programming",
    "Interval DP",
    "A solution splits a contiguous range.",
    "Build shorter intervals before longer ones.",
  ],
  [
    "Dynamic programming",
    "State machine DP",
    "Allowed actions depend on a small discrete state.",
    "Transition only between permitted states.",
  ],
  [
    "Strings",
    "String algorithms",
    "You compare prefixes, suffixes, or repeated substrings.",
    "Define exactly which characters the current match covers.",
  ],
];
export const patterns = catalog.map(([topic, name, clue, invariant], i) => ({
  id: "pattern-" + i,
  topic,
  name,
  clue,
  invariant,
}));
export const algorithms = [
  {
    id: "alg-bounds",
    name: "Lower bound",
    topic: "Binary search",
    clue: "Locate the first element greater than or equal to a target.",
    invariant: "Use a sorted array and half-open bounds.",
    pseudo:
      "lo = 0, hi = length\nwhile lo < hi:\n  mid = lo + floor((hi - lo) / 2)\n  if array[mid] < target: lo = mid + 1\n  else: hi = mid\nreturn lo",
    complexity: "O(log n) time, O(1) space",
  },
  {
    id: "alg-bfs",
    name: "Breadth-first traversal",
    topic: "BFS",
    clue: "Measure minimum hop counts in an unweighted graph.",
    invariant: "Visit each vertex when it enters the queue.",
    pseudo:
      "enqueue source and record distance 0\nwhile queue is nonempty:\n  remove front vertex u\n  enqueue each unseen neighbor v with distance[u] + 1",
    complexity: "O(V + E) time, O(V) space with adjacency lists",
  },
];
export function localDay(at, timezone = "UTC") {
  const p = new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone || "UTC",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date(at));
  return ["year", "month", "day"]
    .map((k) => p.find((v) => v.type === k).value)
    .join("-");
}
export const shift = (date, days) =>
  new Date(Date.parse(date + "T12:00:00Z") + days * 86400000)
    .toISOString()
    .slice(0, 10);
export function period(date, monthly, startDay = 0) {
  const weekday = new Date(date + "T12:00:00Z").getUTCDay();
  return monthly
    ? date.slice(0, 7) + "-01"
    : shift(date, -((weekday - startDay + 7) % 7));
}
const canon = (value) =>
  String(value || "")
    .toLowerCase()
    .trim();
export function linked(problems, note) {
  return problems.filter(
    (p) =>
      !p.archived &&
      !["theory", "contest"].includes(p.kind || p.type) &&
      [p.pattern, ...(Array.isArray(p.patterns) ? p.patterns : [])].some(
        (v) => canon(v) === canon(note.name),
      ),
  );
}
export function representatives(problems, attempts, note) {
  const candidates = linked(problems, note);
  const info = candidates.map((problem) => {
    const logs = attempts.filter((a) => a.problemId === problem.id);
    const hard = logs.filter(
      (a) => a.outcome !== "independent" || canon(a.difficulty) === "hard",
    ).length;
    return {
      problem,
      hard,
      independent: logs.some((a) => a.outcome === "independent"),
    };
  });
  const pins = (note.pins || []).map((id) =>
    candidates.find((p) => p.id === id),
  );
  const first =
    pins[0] ||
    info
      .filter((x) => x.problem.id !== pins[1]?.id)
      .sort(
        (a, b) =>
          Number(b.independent) - Number(a.independent) ||
          a.hard - b.hard ||
          a.problem.order - b.problem.order,
      )[0]?.problem;
  const second =
    pins[1] ||
    info
      .filter((x) => x.problem.id !== first?.id)
      .sort(
        (a, b) =>
          b.hard - a.hard ||
          Number(canon(b.problem.difficulty) === "hard") -
            Number(canon(a.problem.difficulty) === "hard") ||
          a.problem.order - b.problem.order,
      )[0]?.problem;
  return [first, second];
}
export function records(base, edits = {}) {
  return [
    ...new Map(
      [...base, ...Object.values(edits)].map((r) => [
        r.id,
        { ...base.find((b) => b.id === r.id), ...r },
      ]),
    ).values(),
  ];
}
export function reviewItems(state, date, monthly) {
  const { knowledge: k = {}, problems, attempts, settings } = state;
  const end = date,
    start = monthly ? date.slice(0, 7) + "-01" : shift(end, -6);
  const inPeriod = attempts.filter((a) => {
    const d = localDay(a.at, settings.timezone);
    return d >= start && d <= end;
  });
  const notes = records(patterns, k.patterns),
    algs = records(algorithms, k.algorithms);
  const items = new Map();
  const add = (kind, id, label, reason) => {
    const key = kind + "/" + id;
    if (!items.has(key)) items.set(key, { key, kind, id, label, reason });
  };
  for (const a of [...inPeriod].sort(
    (a, b) =>
      Number(a.outcome === "independent") - Number(b.outcome === "independent"),
  )) {
    const p = problems.find((x) => x.id === a.problemId);
    if (p)
      add(
        "detail",
        p.id,
        p.title,
        a.outcome === "independent"
          ? "Practiced this period"
          : "Needed support this period",
      );
  }
  for (const n of notes
    .filter((n) => linked(problems, n).length || k.patterns?.[n.id])
    .sort(
      (a, b) =>
        (a.last || "").localeCompare(b.last || "") ||
        a.name.localeCompare(b.name),
    )
    .slice(0, monthly ? 8 : 3)) {
    add(
      "notebook",
      n.id,
      n.name,
      "Notebook rotation · least recently reviewed first",
    );
    for (const p of representatives(problems, attempts, n).filter(Boolean))
      add("detail", p.id, p.title, "Representative for " + n.name);
  }
  for (const a of algs
    .filter((a) => !a.next || a.next <= date)
    .sort((a, b) => (a.last || "").localeCompare(b.last || ""))
    .slice(0, monthly ? 4 : 1))
    add("algorithms", a.id, a.name, "Algorithm recall due");
  for (const m of Object.values(k.mistakes || {}).filter((m) => !m.resolved))
    add("mistakes", m.id, m.category, "Unresolved mistake");
  return [...items.values()];
}
