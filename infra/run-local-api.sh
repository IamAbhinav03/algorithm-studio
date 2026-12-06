#!/usr/bin/env sh
set -eu

if [ -z "${STUDIO_DATABASE_URL:-}" ]; then
  printf '%s\n' 'Set STUDIO_DATABASE_URL to a local PostgreSQL development database.' >&2
  exit 2
fi

cd "$(dirname "$0")/../api"
studio_python="${STUDIO_PYTHON:-.venv/bin/python}"
"$studio_python" -m app.db
if [ "${STUDIO_SEED_SAMPLE:-0}" = 1 ]; then
  "$studio_python" -m app.seed_sample
fi
exec "$studio_python" -m uvicorn app.main:app --host 127.0.0.1 --port 8000
