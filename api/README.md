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

`python -m app.db` applies the initial schema and idempotently creates synthetic identities. Set the database URL explicitly; do not use production credentials. Test against a separate empty database with `STUDIO_TEST_DATABASE_URL=... pytest`. Fixture mode must be explicitly enabled; no supplied header is trusted when disabled. The only implemented template is merge-sort. Local practice accepts `answer` for the first public case or `answers` for all public cases, and reports rubric, scored_cases and total_cases. Hidden cases are not evaluated; this is not a course grading rubric. Staff can review attempts for challenges they own and leave feedback visible to the student; administrators can review all attempts.
