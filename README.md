# Algorithm Studio

Team Em_Dash's interactive platform for learning data structures and algorithms at Ashoka. Eight lessons cover divide and conquer, greedy algorithms, dynamic programming, and branch and bound. Learners can change inputs, step through a run and compare supported strategies. The practice workspace lets teaching staff publish challenges and review student attempts.

[Open the live site](https://astudio-web-zfiljxxwfxtk4.azurewebsites.net/lessons)

| Start here | Contents |
| --- | --- |
| [Architecture](docs/architecture.md) | Components, data flows, permissions, playback and verification |
| [Google Workspace sign-in](docs/google-workspace.md) | OAuth setup for the live site and private Key Vault storage |
| [Azure infrastructure](infra/azure/README.md) | Bicep, network design, estimated costs and release procedure |
| [Local operations guide](docs/deployment.local.md) | Git-ignored, operator-specific deployment walkthrough. Available in the checkout where it was written. |
| [API development](api/README.md) | Local authentication, practice, testing and PDF setup |
| [Product brief](docs/product.md) and [course references](reference/README.md) | Course scope, assignments, wireframes and UML |
| [AGENTS.md](AGENTS.md) and [design system](docs/design/design-system.md) | Contribution workflow and UI conventions |

## Run the lessons locally

Use Node.js 22.12 or newer. From the repository root:

```sh
npm --prefix studio ci
npm --prefix studio run dev
```

Open [localhost:4173](http://127.0.0.1:4173/) and choose **Lessons**. Lesson visualizers run in the browser. Use the local API for saved practice, staff tools and fixture sign-in.

## Run the local API

Create a local PostgreSQL development database and a separate disposable test database. Use Python 3.12 to match production. Set a connection URL that matches your local PostgreSQL configuration.

```sh
python3 -m venv api/.venv
api/.venv/bin/python -m pip install -r api/requirements.txt
export STUDIO_DATABASE_URL='postgresql://127.0.0.1/studio_dev'
export STUDIO_ENABLE_FIXTURES=true
export STUDIO_SEED_SAMPLE=1
./infra/run-local-api.sh
```

Run Vite in a separate terminal. It sends `/api` calls to port 8000. The API runner applies migrations, then adds synthetic data if seeding is enabled. Point all fixture and browser tests at disposable local data.

## Verify changes

```sh
npm --prefix studio test
npm --prefix studio run build
(cd api && STUDIO_TEST_DATABASE_URL='postgresql://127.0.0.1/studio_test' .venv/bin/python -m pytest -q)
(cd studio && npx playwright install chromium && npm run test:e2e)
```

The browser suite starts a Vite server and expects the local fixture API to be running. GitHub Actions runs frontend, API and browser checks. Merge major additions through a feature branch into `dev`, verify the combined build, then promote it to `main`. See the [branch workflow](AGENTS.md#branch-workflow).

## Production

Azure App Service serves the React build and API at one HTTPS address. PostgreSQL, PDF storage and Key Vault are private. `/_release` identifies the deployed commit, `/health` checks the process, and a signed-in request to `/api/challenges` checks the catalogue and its database connection. See the [Azure release instructions](infra/azure/README.md) for packaging and smoke checks.
