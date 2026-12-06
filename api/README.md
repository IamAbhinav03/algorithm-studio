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
uvicorn app.main:app --host 127.0.0.1 --port 8000
```

`python -m app.db` applies the initial schema and idempotently creates synthetic identities. Set the database URL explicitly; do not use production credentials. Test against a separate empty database with `STUDIO_TEST_DATABASE_URL=... pytest`. Fixture mode must be explicitly enabled; no supplied header is trusted when disabled. The only implemented template is merge-sort. Local practice scores the answer to the first public case as 0 or 100; this is not a course grading rubric and hidden cases are not evaluated yet.
