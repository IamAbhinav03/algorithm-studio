# Python challenges

Teaching staff can create a Python 3.12 problem, add examples and hidden cases, save a draft and publish a revision. Open **Practice → Python authoring** with teaching access. The statement should describe input, expected output and constraints. The author supplies the expected outputs. Students read the problem and examples beside the editor, then submit a complete program that uses standard input and output. The original merge-sort strategy challenges still use their own routes and grader.

## Run locally

Use a disposable local PostgreSQL database. Install the API dependencies and start Docker Desktop or a local Linux Docker daemon, then run this once to pull the exact worker image:

```sh
docker pull python@sha256:5b5fe805d367f8f5a359ded6ab2652b7f9a206453ee6ee789c0045ba6ec15016
```

Set `STUDIO_ENABLE_PYTHON_JUDGE=true` in the API and worker shells. Give both the same disposable `STUDIO_DATABASE_URL`. Start the API with `./infra/run-local-api.sh` so its schema is applied. Start Vite in another terminal. In a third terminal, run:

```sh
cd api
.venv/bin/python -m app.judge_worker
```

The worker can process a single queued job with `--once`. Fixture accounts allow local role switching from the Practice page. A professor fixture can author a problem and a student fixture can submit it.

For a first smoke check, ask the program to double an integer. Use public input `3` with output `6`, and hidden input `12` with output `24`. Try `print(2 * int(input()))`, a wrong answer, and a tiny loop. The page reports the aggregate grade and the verdict. Hidden inputs, expected outputs, and process diagnostics stay in the judge.

## What happens when a student submits

1. FastAPI checks the student session and published revision. It copies the case set into the submission, so later edits cannot change what that submission is graded against. A per-user submission ID makes a retry safe. The API limits each user to three pending jobs and the queue to 100 pending jobs.
2. The worker claims a PostgreSQL row with a lock and lease. It can recover a job left by a crashed worker. The token prevents a worker from overwriting another worker's result. The worker stops retrying an abandoned job after three deliveries.
3. The worker starts a fresh container per case. It passes the source and that case's input through standard input. The expected answer remains in the worker. The container runs as an unprivileged user, with networking off, a read-only root filesystem, dropped capabilities, no host mounts or Docker socket, and bounded processes, CPU, memory, time and captured output.
4. The judge compares output tokens, allowing differences in whitespace. It reports Accepted, Wrong answer, Time limit exceeded, Memory limit exceeded, Runtime error or Output limit exceeded. A timeout means a case exceeded the budget. A memory failure comes from the Python memory exception or Docker's out-of-memory state. An infrastructure failure is shown as a judge error.
5. The student page polls the private receipt. Each accepted submission records activity for the learner's profile. Other users cannot read that receipt.

## Production deployment boundary

Keep the Azure web app's judge flag disabled until there is a separate, reviewed judge host. Do not give App Service or a student container a Docker socket. Use a dedicated worker VM whose control process can reach a narrowly scoped PostgreSQL queue role. The student containers need no network route, credentials or volume mounts. Choose a stronger execution boundary for the public service, such as a sandboxed container runtime or per-submission VM. Restrict outbound access from the worker host and keep it out of the Key Vault and storage subnets. The Docker runner accepts an operator-selected `STUDIO_JUDGE_RUNTIME` if that runtime has been installed and verified. Establish job alerts, capacity and cleanup procedures before opening the system to students. Container flags help bound resources. Public service isolation still depends on the selected host and runtime. [Docker runtime settings](https://docs.docker.com/engine/containers/run/) · [Docker resource limits](https://docs.docker.com/engine/containers/resource_constraints/)

## Verification

The API tests exercise publication, queue idempotency, case filtering, ownership and lease completion. Set `STUDIO_TEST_JUDGE_DOCKER=true` when running pytest to exercise the real Docker outcomes. Set `STUDIO_RUN_JUDGE_E2E=true` for Playwright with the local API and worker running to verify authoring through a returned grade.
