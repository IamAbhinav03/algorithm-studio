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

Open http://127.0.0.1:4173/ and choose **Lessons** to see the catalogue. Lessons run in the browser and are available anonymously. The sign-in page uses the backend authentication options documented below.

Use a dedicated feature branch for each major addition. Merge feature branches into `dev` for joint testing before promoting changes to `main`. See the [branch workflow](AGENTS.md#branch-workflow) for the integration checks.

## Local practice backend

Use Node.js 22.12+ for the frontend tests and provision two PostgreSQL databases, one for development and one for tests. Install the API requirements in its virtual environment.

    cd api
    python3 -m venv .venv
    .venv/bin/python -m pip install -r requirements.txt
    cd ..
    export STUDIO_DATABASE_URL=postgresql://127.0.0.1/studio_dev
    export STUDIO_ENABLE_FIXTURES=true
    export STUDIO_SEED_SAMPLE=1
    ./infra/run-local-api.sh

The script applies migrations before starting FastAPI on port 8000. Stop with Ctrl-C. To start clean, use a new empty development database. Keep the development database separate from the disposable test database. Fixture identities are for local testing. The Challenges page has a fixture actor selector.

Start Vite in another terminal. Its development proxy forwards /api to FastAPI. Verify the frontend and backend with:

    npm --prefix studio ci
    npm --prefix studio test
    npm --prefix studio run build
    cd api
    STUDIO_TEST_DATABASE_URL=postgresql://127.0.0.1/studio_test .venv/bin/python -m pytest -q

[Implementation and verification plan](docs/remaining-features-plan.md)

With the local fixture API running, install Chromium once and run the browser suite:

    cd studio
    npx playwright install chromium
    npm run test:e2e

Browser checks create synthetic attempts and a challenge. Point the backend at a disposable database for a clean verification run. Run the API with a private STUDIO_RESOURCE_DIR to try PDF attachments. The optional local ranking and achievement views are enabled only when STUDIO_ENABLE_REWARDS=true.

[Institutional sign-in and local account setup](api/README.md#institutional-sign-in)
