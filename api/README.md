# Local API

Requires Python 3.10+ and a separate local PostgreSQL database. Institutional sign-in requires the project-specific Google OAuth settings below.

```sh
cd api
python3 -m venv .venv
. .venv/bin/activate
pip install -r requirements.txt
export STUDIO_DATABASE_URL='postgresql://localhost/studio_dev'
export STUDIO_ENABLE_FIXTURES=true
python -m app.db
python -m app.seed_sample  # optional, repeatable example
uvicorn app.main:app --host 127.0.0.1 --port 8000
```

`python -m app.db` applies the schema without adding synthetic identities. The separate seed command creates a synthetic sample and local fixture identities. Set the database URL explicitly; do not use production credentials. Test against a separate test database where the test user can create and drop its own temporary schemas with `STUDIO_TEST_DATABASE_URL=... python -m pytest -q`. Fixture mode must be explicitly enabled; no supplied header is trusted when disabled. The only implemented template is merge-sort. Local practice accepts `answer` for the first public case or `answers` for all public cases, and reports rubric, scored_cases and total_cases. The array-answer format scores public cases. The strategy format below evaluates hidden cases too. Scores are local practice results. Staff can review attempts for challenges they own and leave feedback visible to the student; administrators can review all attempts.


Private PDFs require `STUDIO_RESOURCE_DIR` and accept raw `application/pdf` uploads; the default byte limit is 1048576, adjustable with `STUDIO_PDF_MAX_BYTES`. Publication resources are public; attempt resources require the learner, challenge owner with staff privileges, or administrator. Only PDF signature and end marker are checked, not full PDF integrity. Files are written with generated names and removed if metadata insertion fails. The storage directory must be private and should be backed up with the database.

`STUDIO_ENABLE_REWARDS=true` enables local practice rankings and achievements. Rankings only show learners who explicitly opt in via `PUT /api/me/rewards`; best score on the current publication is used, with fixture ID as tie-breaker. Achievements are derived from saved attempts and cannot duplicate. These are synthetic rules, not a course rubric.

A submission may instead provide `strategy: {"order":"ascending", "tie":"left"}`. This fixed strategy chooses only merge ordering and tie handling; the server executes its own merge sort on every public and hidden case and checks both ascending order and original order of equal values. The receipt reports only the aggregate score and number of cases; hidden inputs and individual outcomes are not disclosed. `order` accepts `ascending` or `descending`, and `tie` accepts `left` or `right`. This remains a synthetic local practice rubric.

## Institutional sign-in

For the hosted app, follow the [production Google Workspace and Key Vault guide](../docs/google-workspace.md).

Configure a Google OAuth web client for the approved Workspace. Register the exact callback for each browser origin. For the local preview it is **http://127.0.0.1:4177/api/auth/google/callback**. Set the following in the backend process or the host's secret store:

| Setting | Purpose |
| --- | --- |
| STUDIO_PUBLIC_ORIGIN | Exact browser origin, for example http://127.0.0.1:4177 locally. Use the HTTPS origin on Azure. |
| STUDIO_GOOGLE_CLIENT_ID | OAuth web client ID. |
| STUDIO_GOOGLE_CLIENT_SECRET | OAuth web client secret. Store it outside Git. |
| STUDIO_GOOGLE_HOSTED_DOMAIN | Exact verified Google Workspace hosted domain. |
| STUDIO_STUDENT_EMAIL_PATTERN | Approved regular expression for the full student email address, matched against a lowercase address. Leave unset until the exact rule is confirmed. |

Google signs the identity token. The server checks the token, client audience, verified email, Workspace and nonce. Each account is keyed by Google's stable subject ID. A verified account gets the student role only when the approved rule matches on first sign-in. A staff-looking email conveys no role. The first administrator signs in once, then an authorized database operator bootstraps that named identity from a trusted environment:

```sh
cd api
.venv/bin/python -m app.db
.venv/bin/python -m app.manage_auth bootstrap-admin '<verified Workspace email>'
```

The administrator can grant or remove teaching roles in the Access page. Signed-in requests use revocable, eight-hour HttpOnly sessions. The server checks the active roles and resource ownership on private requests and verifies the browser origin on writes. Use HTTPS outside loopback. Avoid recording authorization codes or session cookies in access logs. Keep both development flags below off in a hosted environment.

### Allowlisted local test accounts

Set **STUDIO_ENABLE_TEST_LOGIN=true** with a loopback public origin, then allowlist an account. The command prompts for the password without echoing it. Setting a new password or disabling the account revokes its existing sessions.

```sh
cd api
.venv/bin/python -m app.db
.venv/bin/python -m app.manage_auth allow-test tester@example.test --name 'Test learner'
.venv/bin/python -m app.manage_auth disable-test tester@example.test
```

The separate **STUDIO_ENABLE_FIXTURES=true** switch is for automated browser checks. The fixture header is accepted only in loopback development with Google configuration absent. It cannot override a real session. Public lessons and published challenge descriptions remain available without a session.
