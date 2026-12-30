# Revision and placement planning

The engine replays attempts in UTC timestamp order, with record ID as the tie breaker. Each replay builds qualifications and a decision history. Correcting a timestamp or deleting an incorrect attempt recalculates all later decisions. Settings apply retrospectively. Export a backup before changing interval rules if you need to preserve an earlier interpretation.

## Review intervals

A first attempt schedules a next-day recall in the configured local timezone. The default stages are 1, 3, 7, 14, 30, 60 and 90 calendar days. A due, independent full review rated Good moves one stage. Easy can move two with confidence of at least four and fewer than two recorded lapses. Early or repeated same-day successes retain the existing date. Again or failed resets to stage zero and schedules tomorrow. Hard, assistance or confidence at most two caps the stage at one and schedules within three days. Conceptual recall receives a short follow-up. These intervals and thresholds are product heuristics.

## Qualification and evidence

Pass 1 accepts independent full attempts or explicit self-verification that an assisted solution was reconstructed. Reading or watching by itself earns no qualification. Pass 2 requires a distinct independent blind full attempt after the minimum calendar-day separation (default seven). A blind revision needs explicit full re-solve classification to count. A hint or observation reveal disqualifies independence. Success is self-reported. A later lapse keeps historical qualifications and changes the current mastery evidence.

The Retained label requires a good independent delayed full recall after the first qualifying day. Interview Ready additionally requires two delayed recall dates and the second pass. Pattern evidence reports unique problems, attempts, lapses and independent outcomes. Small samples should be interpreted individually.

## Daily selection

Supply a fixed instant when reproducing a plan. The engine filters future records, theory, archived entries and records outside the configured primary sheet. Each problem has at most one candidate. Already-practiced problems wait until a later local day. Reviews score 50 plus overdue days, up to eight points for accumulated lapses and four for prior assistance or failure. First-pass tasks score 10. Ties follow curriculum order and then stable ID. A combined due/second-pass task retains both obligations when time allows a full attempt. Shortening the task to flash recall drops second-pass credit. An age bonus raises the rank of long-overdue reviews. Continuous review overload can defer new problems.

Daily budgets subtract active minutes already logged. Intensive mode multiplies capacity by 1.5. Busy, recovery and exam modes cap remaining work at fifteen minutes. Exam and revision-only modes suppress new problems. A short first-pass attempt can be logged without marking a solve.

## Projection

Minimum pace divides outstanding qualifications by available study dates through the target less the configured buffer. A zero denominator returns no finite pace. Each problem's historical mean session duration supplies its time estimate, otherwise easy/medium/hard defaults are 20/35/50 minutes. The model multiplies time by (attempts + 3)/(successful full attempts + 3) to account for failed efforts. Second passes cost 85% of the estimated first-pass duration. By default 25% of study time is reserved for revision. These assumptions are estimates. Simulation allocates study minutes across available weekdays and weekends, skips breaks, respects minimum separation, and can require all first passes to finish before scheduling second passes. No forecast within ten years yields an unknown projection. Estimates adapt as session times and available dates change.

The engine currently models one or two passes. It has no externally verified judge integration. Weekly/monthly notebook coverage and manual reminder delivery are separate from the daily engine. All calculations run without network services.
