# Algorithm Studio

Development handoff for **Ashoka’s Algorithm Visualization and Challenge Platform**, Team Em_Dash. Algorithm Studio is a working folder name. The new merge sort lesson is in [studio/](studio/).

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

When development starts, a focused first request would be:

> Read AGENTS.md and the first milestone in docs/build-order.md. Build the local merge sort lesson and playback slice. Use the UI, writing and playback skills. Keep the public lesson, the step controls and the recorded trace connected to the same real run.

## Run the lesson

From this workspace:

    npm --prefix studio ci
    npm --prefix studio run dev

Open http://127.0.0.1:4173/ for the home page, or go directly to /lessons/merge-sort. The /sign-in page demonstrates the intended institutional entry. Its demo button sets a tab-local indicator and opens the lesson. It creates no account and grants no permissions. The lesson needs no server account or Azure resources. See the [lesson design notes](docs/design/merge-sort.md) for the rationale and research.
