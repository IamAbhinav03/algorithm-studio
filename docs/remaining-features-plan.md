# Remaining features and independent verification

Baseline: dev at 502ee6a. Merge Sort, Quicksort, Activity Selection, and 0/1 Knapsack DP have worker-backed lessons. Keep their routes, custom inputs and teaching diagrams. Use [A4 FR3–FR17](../reference/A4_Em_Dash.pdf), [A5 §§4–9](../reference/assignment-5/A5_Em_Dash.pdf), and the [product decisions](product.md). The catalogue and browser lessons remain public. Institutional sign-in, registration, password handling and Azure are outside this round.

## Delivery and review

1. Work in isolated worktrees and one branch per major addition, including each lesson. Branch from dev when a feature depends on integrated work. Put route and catalogue metadata on the lesson branch so both entry points are reviewable. Keep commits scoped and descriptive. Merge into dev, review together and leave main for a separate release decision.
2. Implementers write unit and integration tests with the feature and supply commands and a commit for handoff. A separate reviewer checks out that commit, runs the tests, adds independent black-box examples or fault probes and records actual outcomes. Nobody signs off their own work. Record commit, command, environment, exit status and pass/fail counts. A fix needs an independent rerun.
3. Use Vitest for pure TypeScript and playback, pytest for services, real isolated PostgreSQL for database integration, and browser tests for visual and end-to-end behavior. Check desktop, tablet and 320px mobile layouts, keyboard/focus, zoom, reduced motion, accessible labels and state communicated in words. Review loading, empty, invalid, denied and interrupted states where applicable.
4. Keep design choices and evidence distinct. Mark checks planned, implemented, passed, failed or blocked. Do not claim a performance target or course grading outcome without evidence or an approved rubric.

## 1. Fractional Knapsack and Matrix-Chain Ordering

### Fractional Knapsack · FR6–FR8

Add /lessons/fractional-knapsack. Read positive integer weights, nonnegative integer values and capacity. Sort by exact ratio cross-products and use original order on ties. Return whole or fractional picks and show remaining capacity and running value. Round only for display.

- **Validation and UI.** Show units and clear limits. Close the loop from an edited item to the next decision. Identify the partial take numerically and in words. Test zero capacity, invalid weights, ties and long labels. Keep the worked example resettable.
- **Black box.** Capacity 50 and items (10,60), (20,100), (30,120) must pick two whole items and two thirds of the last, total 240. Capacity zero gives zero. Test with pointer and keyboard.
- **White box and unit.** Exercise whole, partial and exhausted branches, equal ratios, zero values and ordering. Check that weight never exceeds capacity. Compare small cases with an independent enumeration of possible whole-item sets plus at most one partial item.
- **Integration.** Submit through the actual worker, back up from a partial pick, restart, resubmit during a run and verify that both the home and catalogue links resolve.

### Matrix-Chain Ordering · FR6–FR8

Add /lessons/matrix-chain. Accept between two and a bounded count of positive dimensions. Highlight each interval, candidate split, dependency cells and resulting scalar-multiplication cost. Keep the first split on ties and recover the parenthesisation from the split table.

- **Validation and UI.** Explain that four dimensions describe three matrices. Keep table headings associated with cells. Confine wide work to the table’s scroll area and show split details beside the highlighted cell.
- **Black box.** Dimensions 10,30,5,60 give ((A1 A2) A3) and 4,500. One matrix costs zero. Reject zero/negative dimensions and an overlong input.
- **White box and unit.** Exercise diagonal entries, first candidate, improvement and ties. Enumerate all parenthesisations on small inputs and independently calculate the cost of the returned grouping.
- **Integration.** Trace a worker-produced candidate into its chosen cell. Change dimensions during playback, navigate back, and confirm that the answer and table are from the current run.

## 2. Branch and Bound

### Best-first 0/1 Knapsack · FR6–FR8

Add /lessons/knapsack-bnb. Reuse the DP knapsack input contract. Use a max-heap ordered by conservative fractional upper bound, with a stable tie rule. Show include/exclude, overweight, best feasible solution and reasons for pruning. Detailed mode retains a bounded tree, while summary mode retains exact counts, current path and selected decisions.

- **Validation and UI.** Bound item/weight/value sizes. Show the bound beside the best feasible value. Distinguish pruned, collapsed and unvisited branches using labels. At a limit, show the best valid packing and mark the proof incomplete.
- **Black box.** Items (2,3), (3,4), (4,5), capacity 5 give 7 from the first two items. A deliberately tiny node budget reports an incomplete run.
- **White box and unit.** Compare to subset enumeration. Verify each recorded upper bound against exact completions of small prefixes. Cover overweight, equal bound, incumbent update, stable queue ties and frontier limits.
- **Integration.** Compare detailed and summary modes at identical logical budgets. Verify worker cancellation and restart, retained decisions and correct proof status.

### Travelling Salesperson · FR6–FR8

Add /lessons/travelling-salesperson. Accept a bounded complete symmetric matrix of finite nonnegative costs. Use fixed-start deterministic depth-first search and add the closing edge to every complete path. Bound remaining travel with the cheapest distinct-city edge.

- **Validation and UI.** Identify invalid or asymmetric cells. Label city, partial cost, remaining legs, bound and best tour. Distinguish an unfinished search and an optimal result in both tree modes.
- **Black box.** Edges AB=10, AC=15, AD=20, BC=35, BD=25, CD=30 give a tour costing 80. An all-equal graph gives a valid tour. A forced limit shows the correct stop reason.
- **White box and unit.** Compare small graphs to fixed-start permutation enumeration. Check lower-bound admissibility against exact completions of prefixes. Cover tied and zero edges, return leg, equality prune and exhaustion.
- **Integration.** Enter an edited matrix, run both modes, inspect a prune, and confirm return leg, retained state and proof status.

## 3. Shared worker playback · FR6–FR8

Define typed run identity, state zero, ordered events, visual deltas, checkpoints and stop reasons. Worker computes outcomes. Player owns the cursor, speed, seek, pause, step, restart and cancel. Store bounded history and restore from the nearest checkpoint. Migrate existing lessons through adapters, keeping each renderer’s semantic state.

- **Validation and UI.** Validate identity and sequence before applying a batch. Keep usable focus and controls while loading, stepping, or stopped. Announce limits and let learners inspect retained history. Verify reduced motion, speed and keyboard controls.
- **Black box.** Start a known example, pause, seek both directions, cancel and run new input. Diagram, counters and step explanation must agree.
- **White box and unit.** Compare direct replay and checkpoint replay, including highlights and counters. Test stale run ID, malformed batch, sequence gaps/overlap, invalid delta, empty trace and exact cap boundaries. Invalid batches leave no partial mutation.
- **Integration.** Test real workers plus a message source that can delay and repeat events. Walk every migrated lesson from route and worker through visual state.

## 4. Strategy comparison · FR9

Compare Merge Sort and Quicksort on the same cloned array, and DP and Branch and Bound on the same integer knapsack input. Show results and per-algorithm trace. Label counters individually and distinguish worker calculation time from rendering.

- **Validation and UI.** One validated input and one compatible pair selector. Stack panes at narrow widths. Announce loading, failure, incomplete and cancelled per pane. Show stable identity when sorting duplicates.
- **Black box.** Run duplicates and a known knapsack case. Compare results, then enter invalid input and verify both panes hold until it is corrected.
- **White box and unit.** Test compatible pairs, independent input clones, metric units, result normalisation, mixed outcomes and obsolete responses.
- **Integration.** Use two actual workers, cancel one pane independently, and rerun before an old message arrives. Verify both traces refer to the exact same accepted input.

## 5. Local backend and role administration · A5 §§4–6

Create FastAPI with PostgreSQL migrations, synthetic fixtures and reproducible local startup. Bind API to loopback and proxy /api through Vite. Provide GET /health and GET /api/me. Local fixture identities are student, student-2, ta, professor and admin. Resolve X-Studio-Actor only with STUDIO_ENABLE_FIXTURES explicitly enabled. Load roles from the database. The UI identifies the fixture and provides a local-only actor switch. Students request TA privileges. Admins approve, decline, grant and revoke roles.

- **Validation and UI.** Show request status and protected actions. Ask confirmation for role changes, handle duplicate requests and refresh permissions after any change. Fixture mode is visibly labelled.
- **Black box.** A student requests TA access and an admin grants it. Another student cannot approve a request or see protected attempt data. Fixture headers cannot grant access when the flag is off.
- **White box and unit.** Exercise actor lookup, capability checks, ownership, pending uniqueness, repeated grants and transaction rollback. No endpoint accepts client-supplied role claims.
- **Integration.** Migrate real PostgreSQL from zero, seed twice without duplication, verify data survives restart, and drive distinct actors through API and browser. Use a separate test database.

## 6. Teaching dashboard and publication · FR3–FR5, FR12

Implement staff draft list, editor, public examples, hidden cases, validation, student preview, and publication. The mutable draft produces an immutable published version. The student catalogue sees only published entries and identifies the active version.

- **Validation and UI.** Show draft and published states, field errors and validation summary. Separate public and hidden cases. Handle stale edit/publish and access denial. Offer a preview and a revision confirmation.
- **Black box.** Draft is invisible to students. Publish yields one public entry. Edit and republish yields a new version while the prior one retains its original content. Hidden cases stay out of responses.
- **White box and unit.** Exercise template validation, missing cases, access/ownership, immutable copies, version increment and write rollback.
- **Integration.** Run two concurrent publishes and submit-versus-publish in both controlled orders against real PostgreSQL. Exercise authoring through the React form and preview response.

## 7. Challenges, evaluation and profile · FR3, FR10–FR14

Add published challenge catalogue and detail, structured answer editor, result and attempt history. Store exact publication ID. Accept a client submission ID and make repeated accepted submissions idempotent. A deliberate new attempt gets a new ID. Evaluate in the backend against public and private cases, storing status and score. Use a labelled local practice rubric until the course rubric is agreed.

- **Validation and UI.** Explain answer format, preserve in-progress text on stale version, and show pending, score or recoverable failure. Keep retries distinct from new attempts and provide profile filters. Never disclose hidden fixtures.
- **Black box.** Submit correct, wrong and malformed answers. Simulate a lost response and resend the same ID. View one saved attempt. Try another student’s attempt URL and expect denial.
- **White box and unit.** Check scoring, validation and authorisation, repeat with mismatched body, version checks and recoverable scoring failure. Turn symbolic DP paths (too heavy, improves, fits without improvement) into concrete regression fixtures.
- **Integration.** Verify idempotency and publication races with real PostgreSQL. Run browse, submit, review and profile navigation in browser. Test evaluator failure and retry with the same attempt ID.

## 8. PDF resources, feedback and optional rewards · FR11, FR15–FR17

Attach PDFs to a publication or attempt using an adapter over private local files. Check format and configured byte limit and authorise downloads by resource ownership. Staff feedback is visible only to authorised reviewers and the relevant student. Implement version-scoped rankings and achievements behind default-off switches, with synthetic rules for testing.

- **Validation and UI.** Show PDF limits and upload/download errors. Display feedback in context. When enabled, label ranking rule, tie order and achievement requirements. Respect visibility and display-name controls.
- **Black box.** Submit a small PDF and retrieve as the correct actor; try malformed/oversized files and another student’s resource. Verify feedback privacy and that optional rewards are absent when disabled.
- **White box and unit.** Test file key generation, byte checks, write/DB cleanup, feedback permissions, tie ordering, score aggregation, duplicate awards and policy gating.
- **Integration.** Restart and retrieve an attachment, inject a metadata write failure and verify cleanup, run concurrent evaluations, and verify that repeated results cannot award twice.

## 9. Verification and local release

- Add CI for frontend build/unit checks, backend unit and PostgreSQL integration, and browser journeys per role. Retain failure artifacts and report actual counts. Independently compare algorithms against small exhaustive oracles and displayed traces against known examples.
- For performance record machine/browser, workload, latency, retained bytes and stop reason. Treat browser smoke results, case coverage and performance measurements as separate evidence.
- Deliver start/stop/reset and test commands for a clean checkout. Verify local PostgreSQL, migrations, repeatable fixture seed, FastAPI health and the proxied frontend. Keep live development data separate from test data. Add no hosted deployment or institutional identity wiring.

## Review evidence

Independent review of the feature commits used Chromium, Vitest and isolated PostgreSQL databases. Browser assertions used fixture identities. The local database now also contains synthetic attempts and a pending TA request from the browser checks.

| Area | Independent evidence |
| --- | --- |
| Fractional Knapsack and Matrix-Chain Ordering | 6 checked-in unit cases passed on the feature commits. Separate enumerators checked 360 fractional instances and 140 matrix chains. The expected 240 and 4,500 examples were inspected in Chrome. |
| Branch and Bound algorithms | 8 checked-in cases passed. Independent checks compared 50 knapsack inputs with subset enumeration and 25 symmetric graphs with permutation enumeration, including bound admissibility and incomplete search budgets. |
| Local practice API | The PostgreSQL suite passed at each API milestone, reaching 5 cases at ee55744. Independent probes covered fixture gating, rejection paths, real PostgreSQL publication races, idempotent submissions, role and feedback permissions, hidden-case confidentiality, PDF bytes and access, and opted-in rankings. Concurrent duplicate submissions created one row. |
| Integrated browser | Desktop comparison returned 2, 2, 4, 7 for both sorts and value 7 for both packing strategies. Merge Sort rewound and restarted. Eight routes fit at 320px after layout fixes. Synthetic strategy and public-example submissions scored and persisted. A second student could not read the first student's attempt. |
| Remaining verification | Collect a full branch-coverage report, measure runtime and memory on a lower-powered laptop, run a broader assistive-technology and zoom review, and add fault injection for file-store interruptions and evaluator recovery. Local practice currently implements the merge-sort challenge template. The course rubric remains open. |

Preserve this record alongside the CI result. A planned case is not a result. Tests that exercise destructive operations must use generated schemas or a disposable test database.

The committed Playwright suite passed five journeys covering all lesson links, sorting and packing comparison, saved strategy results and cross-student denial, compact layouts, and staff publication with hidden-case privacy. The isolated database suite passed five tests and left no test schemas behind. Worker histories share checkpoint replay in Merge Sort, Quicksort, Activity Selection and dynamic-programming Knapsack. The other four lessons use common controls over bounded worker results. Per-batch backpressure across all workers remains open.

After the checkpoint migrations, the independent frontend rerun passed 27 tests across 9 files, TypeScript and the production build. Chrome checks confirmed Quicksort keyboard/seek/restart and repeated edits, Activity Selection overlap and touching endpoints, and Knapsack backtracking and recalculation after changing capacity.
