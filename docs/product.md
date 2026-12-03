# Product brief

A student should be able to answer, “Why did the algorithm do that?” without reading its source code. They choose a worked input, change it, step through the run and see the data structure change. The interface should make it easy to go backwards and compare decisions. The practice feature gives students a reason to apply what they just saw.

## Scope

| Person | Main tasks |
| --- | --- |
| Student | Browse examples and published challenges. Explore with editable inputs. Compare compatible strategies on the same input. Submit a structured response, revisit attempts and request TA access. |
| TA or professor | Prepare challenge drafts from supported templates, add cases and PDFs, validate and publish revisions where permitted, and review attempts and give feedback where authorised. |
| Administrator | Review TA requests, grant teaching roles and manage allowlisted test accounts. Administrative overrides belong in server policy. |

The first library is the eight demonstrations in A4 §7.3 and A5 §6.3. A problem can share several algorithms if their input and objective match.

| Paradigm | Demonstrations | What students inspect |
| --- | --- | --- |
| Greedy | Activity selection, fractional knapsack | Candidate order, acceptance/rejection and why capacity or overlap matters |
| Dynamic programming | 0/1 knapsack, matrix-chain ordering | Which earlier cells a decision reads, the candidate values and the chosen entry |
| Divide and conquer | Merge sort, last-pivot quicksort | Recursive ranges, comparisons, writes and partition decisions |
| Branch and Bound | Best-first 0/1 knapsack, depth-first symmetric TSP | Partial choices, promising branches, safe bounds and proof status |

The proposed limits and wireframes are in A5, with the full course requirements and constraints in A4. User-submitted program execution and general-purpose data structure authoring are outside the current scope. Minimax and alpha-beta can be explained by comparison with Branch and Bound. They are outside the library.

## Confirmed project decisions

- Google Workspace / OIDC for institutional sign-in. Only administrator-allowlisted test accounts can use local email/password login.
- Eligible, verified students can be created at first sign-in. The user reported an undergraduate address marker of the form ug_<batch>. The full address grammar and approved Google hosted domain need confirmation. An email that looks like a professor’s confers no privilege.
- Students can request TA access. An administrator grants teaching roles. Azure is the deployment platform.
- Browser exploration is separate from saved challenge attempts. Scoring is authoritative on the backend. The scope and checker for structured responses need a course decision.

## Open decisions

| Decision | Safe way to keep work moving |
| --- | --- |
| Hosted domain and exact student address rule | Use synthetic identities and a fake provider in development. Leave production auto-provisioning off until policy is configured. |
| Grading format, partial credit, feedback visibility and rankings | Build the editor and version-safe submission path around a proposed contract. Keep real grading and policy-dependent features behind the unresolved decision. |
| Input limits, run budgets and performance targets | Use conservative, configurable limits for demonstration. Record machine, input, measurements and test results before calling a limit supported. |
| PDF byte boundary, Azure region and service tier | Keep the PDF limit configurable and separate staging from the live app. Select cloud tiers against the team’s budget when deployment is requested. |
| Repository URL | This workspace has no course remote. Use the assigned GitHub Classroom repository once it is supplied. |
