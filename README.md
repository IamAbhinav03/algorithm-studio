# Algorithm Studio

Development workspace for **Ashoka’s Algorithm Visualization and Challenge Platform**, Team Em_Dash. The app and browser-based lessons are in [studio/](studio/).

| Start here | What it answers |
| --- | --- |
| [AGENTS.md](AGENTS.md) | What should an agent read and preserve? |
| [Product brief](docs/product.md) | What can students, teaching staff and admins do? |
| [Architecture](docs/architecture.md) | What belongs in the browser, server and Azure? |
| [Build order](docs/build-order.md) | Which feature should the first development task cover? |
| [UI direction](docs/design/direction.md) | How should the lesson, workspace and forms feel? |
| [Motion plan](docs/design/motion.md) | Where do 3D, parallax and React Bits fit? |
| [Reference review](docs/design/research.md) | Which sites, tools and writing skills informed those choices? |
| [Course material](reference/README.md) | Where are the assignments, wireframes and editable UML? |

Open this directory as the workspace. Agents that support repository skills can discover the five skill folders under .agents/skills. Other agents can follow the direct links in AGENTS.md and read the applicable SKILL.md files.

## Run the app

From this workspace:

    npm --prefix studio ci
    npm --prefix studio run dev

Open http://127.0.0.1:4173/ and choose **Lessons** to see the catalogue. The demo button on `/sign-in` sets a tab-local indicator and opens merge sort. It creates no account and grants no permissions. The lessons run locally in the browser.

Use a dedicated feature branch for each major addition. Merge feature branches into `dev` for joint testing before promoting changes to `main`. See the [branch workflow](AGENTS.md#branch-workflow) for the integration checks.
