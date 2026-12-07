#!/bin/sh
# Copy .env.example to .env when .env is missing, then fill empty local-dev
# values. Existing non-empty values are left in place. The JWT signing key
# is generated only when it is missing or empty.
set -eu

ROOT=$(CDPATH='' cd -- "$(dirname "$0")/.." && pwd)
# shellcheck source=.devcontainer/env-lib.sh
. "$ROOT/.devcontainer/env-lib.sh"

ENV_FILE=${YALA_ENV_FILE:-$ROOT/.env}
EXAMPLE_FILE=${YALA_ENV_EXAMPLE:-$ROOT/.env.example}

generate_key() {
  if ! command -v openssl >/dev/null 2>&1; then
    echo "openssl is required to generate a 32-byte key." >&2
    return 1
  fi
  generated=$(openssl rand -base64 32 | tr -d '\n')
  nbytes=$(printf '%s' "$generated" | base64 -d | wc -c | tr -d ' ')
  if [ "$nbytes" -ne 32 ]; then
    echo "openssl produced a key of ${nbytes} bytes; expected 32." >&2
    return 1
  fi
  printf '%s' "$generated"
}

ensure_key() {
  file=$1
  key=$2
  current=$(env_get "$key" "$file")
  if [ -n "$current" ]; then
    return 0
  fi
  generated=$(generate_key)
  set_if_empty "$file" "$key" "$generated"
  echo "Generated ${key} because it was empty."
}

if [ ! -f "$ENV_FILE" ]; then
  if [ ! -f "$EXAMPLE_FILE" ]; then
    echo "Cannot create ${ENV_FILE}: ${EXAMPLE_FILE} is missing." >&2
    exit 1
  fi
  cp "$EXAMPLE_FILE" "$ENV_FILE"
  echo "Created ${ENV_FILE} from ${EXAMPLE_FILE}."
fi

set_if_empty "$ENV_FILE" YALA_DB_PATH data/yala.db
set_if_empty "$ENV_FILE" YALA_PUBLIC_URL http://localhost:5080
set_if_empty "$ENV_FILE" YALA_ALLOW_REGISTRATION true
set_if_empty "$ENV_FILE" YALA_PORT 8080

ensure_key "$ENV_FILE" YALA_JWT_SIGNING_KEY

chmod 600 "$ENV_FILE"
echo "Local env file is ready at ${ENV_FILE}."
