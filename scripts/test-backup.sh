#!/bin/sh
# Proves that a backup can really be put back. It EMPTIES the database it uses,
# so it runs only where ALLOW_BACKUP_TEST=yes is set (see checks.yml):
#   docker compose run --rm -e ALLOW_BACKUP_TEST=yes backup sh /scripts/test-backup.sh

set -eu
[ "${ALLOW_BACKUP_TEST:-}" = yes ] || { echo "Refused: see the top of this file." >&2; exit 2; }

DIR=/backups
export PGOPTIONS="--client-min-messages=warning"
q() { psql -qAt -v ON_ERROR_STOP=1 -c "$1"; }
fail() { echo "FAILED: $1" >&2; exit 1; }
ok() { echo "ok   $1"; }
# The structure and every row, without the random key newer versions print.
state() { pg_dump --no-owner --no-privileges | grep -v '^\\.*restrict' | sort | sha256sum; }
newest() { ls -1t "$DIR"/studentops-*.dump | head -n 1; }
backups() { ls -1 "$DIR" | grep -c '\.dump$' || true; }
restore() { sh /scripts/restore.sh "$1" --replace-everything >/dev/null 2>&1; }

q "TRUNCATE \"User\", \"Notice\" CASCADE"
q "INSERT INTO \"User\"(id,email,password,name,role,\"updatedAt\")
   SELECT 'u'||n, 'u'||n||'@example.test', '-', 'সজল ₹ '||n, 'STUDENT', now() FROM generate_series(1,500) n"
q "INSERT INTO \"Student\"(id,\"userId\",\"rollNumber\",department,batch,semester,\"updatedAt\")
   VALUES ('st','u1','R1','CSE','2023-2027',1,now())"
q "INSERT INTO \"Subject\"(id,code,name,credits,\"updatedAt\") VALUES ('s','S1','Subject',3,now())"
q "INSERT INTO \"Assignment\"(id,\"subjectId\",title,\"dueDate\",\"updatedAt\") VALUES ('a','s','Work',now(),now())"
q "INSERT INTO \"AssignmentSubmission\"(id,\"assignmentId\",\"studentId\",\"fileName\",\"fileData\",\"updatedAt\")
   VALUES ('f','a','st','x.zip',decode(repeat('00ff10',100000),'hex'),now())"

before=$(state)
sleep 1 && sh /scripts/backup.sh once >/dev/null
good=$(newest)
[ "$(stat -c %a "$good")" = 600 ] || echo "note: this disk does not keep file permissions"
sh /scripts/backup.sh check || fail "a new backup is not seen as recent"
ok "a backup is saved"

q "DELETE FROM \"User\"; DROP TABLE \"Notice\"; CREATE TABLE extra(id int)"
[ "$(state)" != "$before" ] || fail "the test changed nothing"
sleep 1 && restore "$good" || fail "restore"
[ "$(state)" = "$before" ] || fail "the restored data is different"
ok "everything comes back exactly, including files and other alphabets"

safety=$(newest)
[ "$safety" != "$good" ] || fail "no copy was made before restoring"
sleep 1 && restore "$safety" || fail "restore of the safety copy"
[ "$(q "SELECT count(*) FROM \"User\"")" = 0 ] || fail "the safety copy is wrong"
ok "a restore can be undone with the copy it makes first"
sleep 1 && restore "$good" || fail "second restore"
[ "$(state)" = "$before" ] || fail "the second restore is different"

head -c 20000 "$good" > "$DIR/studentops-damaged.dump"
if restore studentops-damaged.dump; then fail "a damaged file was accepted"; fi
[ "$(state)" = "$before" ] || fail "a damaged file changed the data"
rm "$DIR/studentops-damaged.dump"
ok "a damaged file is refused and changes nothing"

# Restoring fails in the middle, because this schema is already there.
q "CREATE SCHEMA other"
sleep 1 && sh /scripts/backup.sh once >/dev/null
half=$(newest)
now=$(state)
if restore "$half"; then fail "expected this restore to fail"; fi
[ "$(state)" = "$now" ] || fail "a failed restore left the data half changed"
q "DROP SCHEMA other"
ok "a restore that fails half-way changes nothing"

if sh /scripts/restore.sh "$good" >/dev/null 2>&1; then fail "restored without confirmation"; fi
ok "it needs --replace-everything"

touch -d '2020-01-01' "$DIR/studentops-old.dump"
count=$(backups)
if PGPASSWORD=wrong sh /scripts/backup.sh once >/dev/null 2>&1; then fail "a wrong password worked"; fi
[ "$(backups)" = "$count" ] || fail "a failed backup changed the files"
sleep 1 && sh /scripts/backup.sh once >/dev/null
[ ! -e "$DIR/studentops-old.dump" ] || fail "the old backup was kept"
[ -e "$good" ] || fail "a recent backup was deleted"
ok "old backups go only after a new one succeeded"

echo "All backup checks passed."
