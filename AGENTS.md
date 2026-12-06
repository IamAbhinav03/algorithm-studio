# Working on Algorithm Studio

This is the development workspace for Ashoka’s data structures and algorithms learning platform. The repository starts as a handoff. Start implementation only when the current task asks for it.

## Read what the task needs

- Read [product scope and open decisions](docs/product.md) first. For implementation tasks, consult [architecture](docs/architecture.md) and [build order](docs/build-order.md).
- Use the [local course references](reference/README.md) for exact requirement IDs, examples and UML. Later confirmed decisions in the product and architecture notes resolve older A4 or defence assumptions. Treat proposed interfaces and design directions as proposals.
- On UI or copy tasks, read [visual direction](docs/design/direction.md). Open the motion and research notes when choosing effects or adapting a reference.

## Skills in this workspace

| Task | Read |
| --- | --- |
| Screens, responsive layout, interaction states or UI review | [product-ui](.agents/skills/product-ui/SKILL.md) |
| 3D, scroll effects, transitions, React Bits or animation performance | [motion-and-3d](.agents/skills/motion-and-3d/SKILL.md) |
| Explanations, labels, help, errors or editorial review | [plain-language](.agents/skills/plain-language/SKILL.md) |
| Algorithms, visual state, workers, replay or search-tree budgets | [algorithm-playback](.agents/skills/algorithm-playback/SKILL.md) |
| API, persistence, roles, diagrams or verification planning | [design-and-verification](.agents/skills/design-and-verification/SKILL.md) |

## Decisions to preserve

- Exploration is the main activity. The platform teaches data structures through observable algorithm decisions. Challenges extend the lesson.
- Run curated algorithms and exploration in the browser. The worker generates real steps. The player controls how those steps appear, including reduced motion.
- Google Workspace OIDC is institutional sign-in. Recognised students may get an account on first login once the exact policy is configured. Admins grant teaching roles and allowlist local test accounts.
- The backend checks access to each protected record and file. It owns scores and hidden tests. Submissions retain the exact published revision. The same submission ID can safely be retried.
- The planned stack is React/TypeScript/Vite, FastAPI, PostgreSQL and Azure. Read the architecture note before changing boundaries.
- Keep product copy brief and specific. Explain what changed in a run, why the algorithm chose it and what a learner can do next. Claims about correctness, speed and optimality must match the evidence.
- Maintain one useful interaction at a time. Prefer a worked input over a generic feature illustration. Every WebGL or motion-dependent teaching view needs equivalent controls and information in the static view.

Keep the handoff current as decisions are made. Record a confirmed change once in the relevant note, with its reason. Keep proposed and verified behaviour distinct when describing progress.

## Branch workflow

Give each major addition, including each new problem, its own feature branch. Add its route and catalogue entry on that branch so the lesson can be opened from Home and Lessons during review. The home page reads the same lesson data as the catalogue.

Merge feature branches into `dev` to test them together. Run the production build and check the combined navigation, catalogue filters and lesson playback before promoting changes to `main`.

## Independent verification

Write tests with each feature and name the behavior they cover. When another agent implements a feature, assign acceptance testing to a different agent. Review the actual commit in a separate worktree or against an explicitly identified integration build. Record commands, outcomes and checks still open in the relevant review notes. Use synthetic fixtures and disposable storage for any check that writes data.
