# Algorithm Studio architecture

[System context](architecture/c4-context.md) · [Application containers](architecture/c4-containers.md) · [Azure infrastructure and build](../infra/azure/README.md) · [Production Google sign-in](google-workspace.md)

## What runs where

| Place | Work | What a failure affects |
| --- | --- | --- |
| Browser | React screens, input validation, lesson algorithms, Web Workers, replay and comparison | A lesson run lives in the current browser tab. The lesson can still work if the API is temporarily down, once the assets are loaded. |
| FastAPI | Serves the production React build, manages sessions and roles, publishes challenges, grades submissions and authorizes PDF access | API-dependent screens and saved work require the backend. In local development Vite serves the UI separately and proxies `/api` to FastAPI. |
| PostgreSQL | Users, verified identities, roles, sessions, challenge versions, attempts, feedback and PDF metadata | Protected and database-backed public endpoints need this connection. Stored attempts and their version history survive app deployments. |
| Blob Storage | PDF bytes addressed by generated keys | Attachment operations need Blob access. A database record links a particular key to its publication or attempt. |
| Key Vault | Runtime database connection secret and, after OAuth setup, the Google client secret | App Service resolves secret references through its managed identity. A valid reference is required before opening the corresponding connection. |

## Lessons and playback

The [catalogue](../studio/src/lesson-catalogue.ts) registers eight lesson routes across divide and conquer, greedy algorithms, dynamic programming, and branch and bound. The homepage and catalogue use the same lesson data. [Lesson guides](../studio/src/lesson-guides.ts) contain worked steps and complexity explanations. [App.tsx](../studio/src/App.tsx) connects routes to workspaces.

1. The learner opens a worked example or enters a new input. The workspace validates it and starts a run in the lesson's Web Worker.
2. The worker executes the real algorithm. The trace describes decisions in order. The lesson can show which values were compared, which table cell changed, or why a branch was pruned.
3. Playback reconstructs the state to display at a chosen step. On merge sort, a comparison is an event. The array and which values are highlighted together make up the visual state. A delta records changed fields of that state and a checkpoint stores the whole state at a particular step. To make rewind fast, [PlaybackHistory](../studio/src/playback.ts) starts at the nearest prior checkpoint and applies only the intervening deltas. It checks run IDs, sequence order, and memory bounds before accepting a batch. Other lessons use their own trace shapes and playback adapters.
4. The controls select the step, speed and display mode. Expanding a visualizer changes how it is displayed and keeps the position in the run. Comparison uses separate worker execution on a shared input where the strategies are compatible. Branch-and-bound displays the best result found and distinguishes it from a result proved optimal when a search budget stops the run early.

The trace for browser exploration lives in memory. The database stores practice records, publications and roles.

## Accounts, permissions and practice

[Authentication](../api/app/auth.py) checks a Google ID token on the server and associates its stable subject with a user. A session cookie lets the browser make later requests. PostgreSQL stores a digest of the session token, so the server can revoke it. HTTPS deployments use secure, HttpOnly cookies. State-changing requests require the expected origin and application request header. Permission checks use the database roles and the record being accessed.

| Actor | Typical actions |
| --- | --- |
| Anonymous visitor | Run lessons and compare supported strategies. |
| Verified Workspace user | Browse published challenges and submit the built-in sample. Student permissions are granted on first login when the approved email rule matches. |
| Student | Submit practice, see their attempts and feedback, and request TA access. |
| TA or professor | Draft and publish supported challenges. Review and give feedback on attempts for their own challenges. |
| Administrator | Manage roles and TA requests. Admin access is initially granted to a named, verified account by an authorized database operator. |

[API routes](../api/app/main.py) implement this lifecycle:

1. A teacher saves a draft with public and hidden cases. The current template is merge sort. Editing advances the revision so an earlier editor cannot overwrite new work silently.
2. Publish checks the submitted draft revision, requires public and hidden cases, and verifies that expected arrays are correctly sorted. A successful publish creates an immutable publication and moves the challenge's current publication pointer to it.
3. A student submits an answer tied to that publication and a client-generated submission ID. Retrying the same submission returns its receipt. Reusing the ID with different content or submitting against an outdated publication fails with a conflict. Database locks coordinate submit with publish.
4. The server grades typed array answers against public cases or runs its own merge logic against all cases for a structured strategy submission. The API returns the score and rubric summary. Hidden cases stay on the server. The practice editor does not execute arbitrary submitted programs.
5. A teacher can leave feedback on a permitted attempt. Publication PDFs are available to signed-in users. Attempt PDFs are restricted to the student, the challenge owner with teaching access, and administrators. The [PDF adapter](../api/app/resource_files.py) stores bytes in local private storage during development and in a private Blob container in Azure. The API checks access before retrieving bytes and attempts cleanup if metadata insertion fails.

The [migrations](../api/migrations/) define the database. Migrations and sample seeding are separate. Hosted releases use production tables and a restricted database login. Local fixtures and rewards are separately enabled for development or testing.

## Release and verification

`studio/dist` is built by Vite. [The release script](../infra/azure/build-release.sh) packs it as `site/` with FastAPI, startup code, migrations and `RELEASE_SHA`. In production FastAPI serves hashed assets and the React entry point while keeping unknown API routes as API errors. The app is deployed from an identified `main` revision. GitHub Actions runs verification on pushes and pull requests. Publishing to Azure is an operator step.

| Check | What it tells you |
| --- | --- |
| Vitest and TypeScript production build | Algorithm examples, bounded cases, playback and types run against the current code. |
| pytest against disposable PostgreSQL | Roles, session policy, publication conflicts, retry behavior, privacy, and PDF storage behavior. Google tests use controlled claims. |
| Playwright | Browser catalogue navigation, playback, layout and authenticated practice workflows with synthetic local data. |
| Live smoke checks | `/_release` identifies the deployed build. `/health` checks the process. A signed-in request to `/api/challenges` also exercises PostgreSQL. Anonymous access to protected API routes should return `401`. |
| Production OAuth acceptance | A real Workspace student and a non-student account exercise the actual Google callback, token checks and access rules. Run this after configuration. |

The checked-in [CI workflow](../.github/workflows/verify.yml) lists the runnable steps. The [product brief](product.md) and [course references](../reference/README.md) distinguish course requirements and open decisions from what the current software does.
