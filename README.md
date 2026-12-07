# Algorithm Studio

Change an input, step through the algorithm, and see why it makes each decision. Algorithm Studio is a learning lab for data structures and algorithms built by Team Em_Dash at Ashoka University.

**[Open the live app][live]** · [Browse all eight lessons][lessons] · [Compare strategies][compare]

## Explore a lesson

Start with [Merge sort][merge]. Try sorting `4, 2, 7, 2`, then watch which `2` gets picked first when the two halves meet. Step back to replay the tie, or change the list and see what happens. The lessons are open to everyone.

| Approach | Lessons | What to watch |
| --- | --- | --- |
| Divide and conquer | Merge sort, Quicksort | How a split or pivot shrinks the problem |
| Greedy algorithms | Activity selection, Fractional knapsack | Which choice comes next and why |
| Dynamic programming | 0/1 knapsack, Matrix-chain ordering | How earlier entries in a table inform the next decision |
| Branch and bound | 0/1 knapsack, Travelling salesperson | Which branches can be skipped and when the best answer is proven |

- **Read, then experiment.** Each lesson starts with the problem and a straightforward solution, walks through the featured algorithm, and explains its time and space costs. Try your own input in the visualizer, then check your understanding with practice questions.
- **Compare on the same input.** Run Merge Sort against Quicksort, or compare dynamic programming and branch and bound on the same knapsack problem.
- **Practise with an account.** Eligible Ashoka users can sign in with Google Workspace to track lesson progress and streaks and submit Python 3.12 solutions. Teaching staff can publish challenge examples and hidden tests. Students can request TA/TF access from their profile.

## Run locally

### Lessons and visualizers

With Node.js 22.12 or later, run these commands from the repository root.

```sh
npm --prefix studio ci
npm --prefix studio run dev
```

Open [127.0.0.1:4173](http://127.0.0.1:4173/). The visualizers run in browser workers, so this setup is enough to follow a lesson and try different inputs.

### Accounts and practice

Use Python 3.12 and create a local PostgreSQL database named `studio_dev`. Adjust the connection URL to match your local PostgreSQL credentials. Start the API in a second terminal from the repository root.

```sh
python3.12 -m venv api/.venv
api/.venv/bin/python -m pip install -r api/requirements.txt
export STUDIO_DATABASE_URL='postgresql://127.0.0.1/studio_dev'
export STUDIO_PUBLIC_ORIGIN='http://127.0.0.1:4173'
export STUDIO_ENABLE_FIXTURES=true
export STUDIO_SEED_SAMPLE=1
./infra/run-local-api.sh
```

Vite forwards `/api` to port 8000. The runner applies migrations and seeds local sample data. Follow the [Python judge guide](docs/python-judge.md#run-locally) to publish the Python sample and run submissions in Docker.

### Tests

Create a separate disposable PostgreSQL database named `studio_test` for the API tests. For the browser suite, run the fixture API on port 8000 with sample challenges and `STUDIO_PUBLIC_ORIGIN=http://127.0.0.1:4177`. Use the [CI workflow](.github/workflows/verify.yml) for the exact seed commands.

```sh
npm --prefix studio test
npm --prefix studio run build
(cd api && STUDIO_TEST_DATABASE_URL='postgresql://127.0.0.1/studio_test' .venv/bin/python -m pytest -q)
(cd studio && npx playwright install chromium && npm run test:e2e)
```

## Code and documentation

| Where | What’s there |
| --- | --- |
| [`studio/`](studio/) | React and TypeScript lessons, visualizers, and workspaces |
| [`api/`](api/) | FastAPI server, PostgreSQL migrations, and the Python judge worker |
| [`infra/azure/`](infra/azure/) | Bicep templates, private networking, and release instructions |
| [`reference/`](reference/) | Course submissions, wireframes, and UML diagrams |

- [Architecture](docs/architecture.md) explains how runs, playback, and saved practice fit together.
- [API development](api/README.md), [Google Workspace sign-in](docs/google-workspace.md), and [Python judging](docs/python-judge.md) cover setup and operation.
- [Contribution workflow](AGENTS.md#branch-workflow) and [design system](docs/design/design-system.md) describe how the team develops and reviews changes.

The live app serves the React frontend and FastAPI from Azure App Service. PostgreSQL, file storage, and Key Vault use private networking. See the [Azure release guide](infra/azure/README.md) for the deployment procedure.

[live]: https://astudio-web-zfiljxxwfxtk4.azurewebsites.net/
[lessons]: https://astudio-web-zfiljxxwfxtk4.azurewebsites.net/lessons
[compare]: https://astudio-web-zfiljxxwfxtk4.azurewebsites.net/compare
[merge]: https://astudio-web-zfiljxxwfxtk4.azurewebsites.net/lessons/merge-sort
