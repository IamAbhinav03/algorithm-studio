#!/usr/bin/env bash
set -euo pipefail

if [[ $# -ne 1 || "$1" != /* ]]; then
    echo "Usage: $0 /absolute/path/to/release.zip" >&2
    exit 2
fi

root="$(cd "$(dirname "$0")/../.." && pwd)"
archive="$1"
staging="$(mktemp -d)"
trap 'rm -rf "$staging"' EXIT

if [[ -e "$archive" ]]; then
    echo "Release archive already exists: $archive" >&2
    exit 2
fi

npm --prefix "$root/studio" run build
cp -R "$root/api/app" "$root/api/migrations" "$root/api/requirements.txt" "$root/api/startup.sh" "$staging/"
cp -R "$root/studio/dist" "$staging/site"
if [[ "${STUDIO_BUNDLE_PYTHON:-0}" == 1 ]]; then
    python3 -m pip install --no-compile --ignore-installed --only-binary=:all: \
        --platform manylinux_2_34_x86_64 --platform manylinux_2_28_x86_64 \
        --platform manylinux2014_x86_64 --implementation cp --python-version 3.12 --abi cp312 \
        --target "$staging/vendor" -r "$root/api/requirements.txt"
fi
git -C "$root" rev-parse HEAD > "$staging/RELEASE_SHA"
(cd "$staging" && zip -q -r "$archive" . -x '*/__pycache__/*' '*.pyc')
