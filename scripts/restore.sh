#!/bin/sh
# Puts a backup back. EVERYTHING now in the database is replaced by the backup.
#   docker compose stop app
#   docker compose run --rm backup sh /scripts/restore.sh <file name> --replace-everything
#   docker compose up -d
# The last command also runs the migrations that are newer than the backup.

set -eu
umask 077

name=${1:-}
file="/backups/$(basename "$name")"

if [ -z "$name" ] || [ "${2:-}" != "--replace-everything" ]; then
  echo "Use: sh /scripts/restore.sh <file name> --replace-everything" >&2
  echo "Backups, newest last:" >&2
  ls -1 /backups 2>/dev/null | grep '\.dump$' >&2 || echo "  none" >&2
  exit 2
fi
if [ ! -f "$file" ]; then
  echo "There is no backup called $(basename "$name")." >&2
  exit 1
fi

sql=$(mktemp)
trap 'rm -f "$sql"' EXIT

# Unpacked completely before anything is touched, so a damaged file changes nothing.
pg_restore --no-owner --no-privileges --file="$sql" "$file"

echo "Saving the current data first..."
# Nothing is cleared away here: that could be the very file being restored.
KEEP_DAYS=36500 sh /scripts/backup.sh once

# One transaction: either all of it is restored, or nothing changes.
psql --quiet --set=ON_ERROR_STOP=1 --single-transaction --output=/dev/null \
  --command='DROP SCHEMA IF EXISTS public CASCADE' \
  --command='CREATE SCHEMA public' \
  --command='ALTER SCHEMA public OWNER TO pg_database_owner' \
  --command='GRANT USAGE ON SCHEMA public TO PUBLIC' \
  --command="COMMENT ON SCHEMA public IS 'standard public schema'" \
  --file="$sql"

echo "Restored $(basename "$file"). Now run: docker compose up -d"
