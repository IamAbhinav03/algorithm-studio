#!/usr/bin/env bash
set -eu

if [[ -d vendor ]]; then
    export PYTHONPATH="${PWD}/vendor${PYTHONPATH:+:${PYTHONPATH}}"
fi

if [[ -n "${STUDIO_BOOTSTRAP_DATABASE_URL:-}" ]]; then
    python -m app.bootstrap_azure
    unset STUDIO_BOOTSTRAP_DATABASE_URL
fi

exec python -m uvicorn app.main:app --host 0.0.0.0 --port "${PORT:-8000}" --no-access-log
