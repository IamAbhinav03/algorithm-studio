# Python challenges

**Challenges** opens the Python 3.12 catalogue. **Manage challenges** opens the Python authoring workspace for professors, TAs/TFs and administrators. Authors describe what a program reads and prints, then publish public examples and hidden tests. Learners solve the problem in the editor. **Run examples** executes only the public cases and shows the program's output beside the expected output. **Submit solution** grades the full case set and saves the result. Saved comparison exercises remain available from history.

The built-in **Merge two sorted lists** problem takes two sorted integer lists and prints their merged values. Its old sample link leads to the new Python problem.

## Run locally

Use a disposable local PostgreSQL database. Install the API dependencies and start Docker Desktop or a local Linux Docker daemon, then run this once to pull the exact worker image:

```sh
docker pull python@sha256:5b5fe805d367f8f5a359ded6ab2652b7f9a206453ee6ee789c0045ba6ec15016
```

Set `STUDIO_ENABLE_PYTHON_JUDGE=true` in the API and worker shells. Give both the same disposable `STUDIO_DATABASE_URL`. Start the API with `./infra/run-local-api.sh` so its schema is applied. To publish the built-in sample, run `python -m app.publish_python_sample` with the same database URL. Start Vite in another terminal. In a third terminal, run:

```sh
cd api
.venv/bin/python -m app.judge_worker
```

Use `--slot 1` and `--slot 2` to run two workers on the same host. Each slot has an exclusive lock and a fixed container name. The worker can process a single queued job with `--once`. Fixture accounts allow local role switching from the Practice page. A professor fixture can author a problem and a student fixture can submit it.

For a first smoke check, ask the program to double an integer. Use public input `3` with output `6`, and hidden input `12` with output `24`. Try `print(2 * int(input()))`, a wrong answer, and a tiny loop. The page reports the aggregate grade and the verdict. Hidden inputs, expected outputs, and process diagnostics stay in the judge.

## What happens when a student submits

1. FastAPI checks the student session and published revision. It copies the case set into the submission, so later edits cannot change what that submission is graded against. A per-user submission ID makes a retry safe. The API limits each user to three pending jobs and the queue to 100 pending jobs.
2. The worker claims a PostgreSQL row with a lock and lease. It can recover a job left by a crashed worker. The token prevents a worker from overwriting another worker's result. The worker stops retrying an abandoned job after three deliveries.
3. The worker starts a fresh container per case. It passes the source and that case's input through standard input. The expected answer remains in the worker. The container runs as an unprivileged user, with networking off, a read-only root filesystem, dropped capabilities, no host mounts or Docker socket, and bounded processes, CPU, memory, time and captured output.
4. The judge compares output tokens, allowing differences in whitespace. It reports Accepted, Wrong answer, Time limit exceeded, Memory limit exceeded, Runtime error or Output limit exceeded. A timeout means a case exceeded the budget. A memory failure comes from the Python memory exception or Docker's out-of-memory state. An infrastructure failure is shown as a judge error.
5. The student page polls the private receipt. A submitted solution records activity for the learner's profile. Running examples leaves submission history and profile statistics alone. Other users cannot read that receipt.

## Production deployment boundary

The [judge host template](../infra/azure/judge-host.bicep) provisions a single Central India Linux VM with a Standard SSD and an outbound IPv4 address. Its subnet denies all inbound traffic. The host reaches the existing PostgreSQL database over the peered virtual networks, with TLS certificate validation. It has no managed identity and no route to the application's private storage or Key Vault. Host HTTPS egress is available for installation and updates. Student containers have no network, host mounts or Docker socket.

Install Docker and gVisor on the judge VM, pre-pull the pinned Python image from the local run instructions, and install the worker under `/opt/algorithm-studio`. Enable the two instances of [studio-judge@.service](../infra/azure/studio-judge@.service). The root-owned `/etc/algorithm-studio/judge.env` holds the queue-only PostgreSQL connection. This login can read the queue and update scores and lease fields. It has no access to the accounts table, and it cannot add queue records. Use a protected Azure Run Command parameter for the initial connection string. Validate the exact runtime with successful, timeout and memory-limited cases before enabling `STUDIO_ENABLE_PYTHON_JUDGE` on the web app.

Use the existing PostgreSQL queue. There is no additional queue service. Keep one VM and the two worker instances on that VM to preserve the two-container cap. Disable submission intake on the app before stopping the worker for maintenance. Apply network changes carefully when rerunning the main Azure template because it declares the VNet subnet list.

## Verification

The API tests exercise publication, queue idempotency, case filtering, ownership and lease completion. Set `STUDIO_TEST_JUDGE_DOCKER=true` when running pytest to exercise the real Docker outcomes. Set `STUDIO_RUN_JUDGE_E2E=true` for Playwright with the local API and worker running to verify authoring through a returned grade.
