#!/bin/sh
# Database backups. Runs inside the "backup" service of docker-compose.yml:
#   backup.sh daily   one backup a day, for ever (what the service does)
#   backup.sh once    one backup now
#   backup.sh check   fails if the newest backup is too old (the health check)
# The database address comes from the PG* variables, and files go to /backups.

set -eu
umask 077 # the files hold personal data: readable by their owner only

DIR=/backups
KEEP_DAYS=${KEEP_DAYS:-14}

backup() {
  file="$DIR/studentops-$(date -u +%Y%m%d-%H%M%S).dump"
  # Written under another name first, so an unfinished file never looks usable.
  rm -f "$DIR"/*.partial
  pg_dump --format=custom --no-owner --no-privileges --file="$file.partial"
  # Reads the whole file, which finds a damaged one now and not on the bad day.
  pg_restore --file=/dev/null "$file.partial"
  mv "$file.partial" "$file"
  echo "Backup saved: $(basename "$file"), $(du -h "$file" | cut -f1)"

  # Only after a new one succeeded, so failing backups never delete good ones.
  find "$DIR" -name 'studentops-*.dump' -mtime "+$KEEP_DAYS" -print -delete
}

# Anything newer than this many minutes?
recent() {
  [ -n "$(find "$DIR" -name 'studentops-*.dump' -mmin "-$1" | head -n 1)" ]
}

case "${1:-}" in
  once) backup ;;
  check) recent 1560 ;; # 26 hours
  daily)
    while true; do
      # In a separate shell: a failure is reported and tried again in 15 minutes.
      recent 1435 || sh "$0" once || echo "BACKUP FAILED" >&2
      sleep 900
    done
    ;;
  *)
    echo "Use: backup.sh daily | once | check" >&2
    exit 2
    ;;
esac
