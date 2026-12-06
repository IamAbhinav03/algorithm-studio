# Local API

Requires Python 3.10+ and a separate local PostgreSQL database. No institutional sign-in or deployment is configured.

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

`python -m app.db` applies the initial schema and idempotently creates synthetic identities. Set the database URL explicitly; do not use production credentials. Test against a separate test database where the test user can create and drop its own temporary schemas with `STUDIO_TEST_DATABASE_URL=... python -m pytest -q`. Fixture mode must be explicitly enabled; no supplied header is trusted when disabled. The only implemented template is merge-sort. Local practice accepts `answer` for the first public case or `answers` for all public cases, and reports rubric, scored_cases and total_cases. The array-answer format scores public cases. The strategy format below evaluates hidden cases too. Scores are local practice results. Staff can review attempts for challenges they own and leave feedback visible to the student; administrators can review all attempts.


Private PDFs require `STUDIO_RESOURCE_DIR` and accept raw `application/pdf` uploads; the default byte limit is 1048576, adjustable with `STUDIO_PDF_MAX_BYTES`. Publication resources are public; attempt resources require the learner, challenge owner with staff privileges, or administrator. Only PDF signature and end marker are checked, not full PDF integrity. Files are written with generated names and removed if metadata insertion fails. The storage directory must be private and should be backed up with the database.

`STUDIO_ENABLE_REWARDS=true` enables local practice rankings and achievements. Rankings only show learners who explicitly opt in via `PUT /api/me/rewards`; best score on the current publication is used, with fixture ID as tie-breaker. Achievements are derived from saved attempts and cannot duplicate. These are synthetic rules, not a course rubric.

A submission may instead provide `strategy: {"order":"ascending", "tie":"left"}`. This fixed strategy chooses only merge ordering and tie handling; the server executes its own merge sort on every public and hidden case and checks both ascending order and original order of equal values. The receipt reports only the aggregate score and number of cases; hidden inputs and individual outcomes are not disclosed. `order` accepts `ascending` or `descending`, and `tie` accepts `left` or `right`. This remains a synthetic local practice rubric.
