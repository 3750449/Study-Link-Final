#!/usr/bin/env bash
set -euo pipefail

variant="${1:-}"
if [[ "$variant" != "test" && "$variant" != "team" ]]; then
  echo "Usage: $0 <test|team>" >&2
  exit 1
fi

here="$(cd "$(dirname "$0")" && pwd)"
cd "$here"

# ensure src-<variant> exists
if [[ ! -d "src-$variant" ]]; then
  echo "Missing folder: src-$variant" >&2
  exit 2
fi

# Install deps if node_modules missing
if [[ ! -d node_modules ]]; then
  (npm ci || npm i)
fi

# Replace live src/ with the chosen variant
rm -rf src
cp -a "src-$variant" src

# Build
npm run build
