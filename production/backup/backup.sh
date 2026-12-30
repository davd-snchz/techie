#!/usr/bin/env bash
# The encrypted copies of Techie. README.md says when to use each command.
set -euo pipefail
umask 077

home=/var/lib/postgresql
settings=$home/settings
# Its age says when the last good copy of this container ended. The health of the service looks at it.
copied=/tmp/copied
# What `alerts` looks at, to tell David.
signs=/signs
# What marks a copy that `deploy` or a person asked for, such as the one before a migration. The next hourly one
# would take its place otherwise.
asked_for=asked-for

export RESTIC_CACHE_DIR=$home/cache RESTIC_PROGRESS_FPS=0.01
export PGHOST=db PGUSER=techie PGDATABASE=techie

# When its container is stopped, it waits for restic, which is told too, to take its lock off the repository.
trap 'exit 143' TERM INT

say() { printf '%s\n' "$*" >&2; }
fail() { say "$@"; exit 1; }

# What comes from `.env` arrives in files, so that `docker inspect` does not show it.
read_secrets() {
  local file
  for file in repository key_id key password postgres_password; do
    [[ -s /run/secrets/$file ]] || fail 'The values of the backups are missing in .env: README.md says which ones.'
  done
  RESTIC_REPOSITORY=$(< /run/secrets/repository)
  AWS_ACCESS_KEY_ID=$(< /run/secrets/key_id)
  AWS_SECRET_ACCESS_KEY=$(< /run/secrets/key)
  RESTIC_PASSWORD=$(< /run/secrets/password)
  PGPASSWORD=$(< /run/secrets/postgres_password)
  export RESTIC_REPOSITORY AWS_ACCESS_KEY_ID AWS_SECRET_ACCESS_KEY RESTIC_PASSWORD PGPASSWORD
}

# Another command may be using the repository. A computer that was turned off suddenly leaves a lock that nobody owns.
repository() { restic --retry-lock 10m "$@"; }

# A folder of its own for each command, on disk, because the database may not fit in memory.
make_work() {
  work=$(mktemp -d "$home/work.XXXXXX")
  trap 'rm -rf "$work"' EXIT
}

# One copy: the database, as it was at one moment, and the files that `deploy` left in `settings`. What it is given
# goes to restic.
copy() {
  [[ -f $settings/.env ]] || fail 'There are no settings to copy yet: deploy a version first.'
  make_work
  cp -R "$settings" "$work/settings"
  # Without compressing, so that restic finds what has not changed since the last copy. It compresses by itself.
  pg_dump --format=custom --compress=none --file="$work/database.dump"
  restic unlock --quiet
  cd "$work"
  # Always with the same name, because each container has another.
  repository backup --quiet --host techie --group-by '' "$@" .
}

# What a person deletes must leave the copies too. Within 22 days there are always 4 weekly ones, counting this
# week's. After that, Backblaze still keeps for 4 days what has been deleted here: 4 weeks in all.
forget() {
  repository forget --quiet --group-by '' --keep-hourly 24 --keep-daily 7 --keep-weekly 4 --keep-tag "$asked_for"
  # Counted from the last copy, so after a long absence the first new one would take away all the others: they wait for
  # copies of three days.
  local since days
  since=$(date -u -d "@$(($(date +%s) - 22 * 86400))" +%F)
  days=$(repository snapshots --json | grep -o '"time":"[0-9-]*' | cut -d '"' -f 4 | awk -v since="$since" '$0 > since' | sort -u | wc -l)
  ((days < 3)) || repository forget --quiet --group-by '' --keep-within 22d
  # Forgetting only takes them off the list. This deletes what they had, once a day because it moves more data.
  if [[ -z $(find "$home/pruned" -mmin -1430 2> /dev/null) ]]; then
    repository prune --quiet --max-unused 0
    touch "$home/pruned"
  fi
}

every_hour() {
  local next
  # What a computer that was turned off suddenly left half done.
  find "$home" -maxdepth 1 -name 'work.*' -mmin +1440 -exec rm -rf {} +
  while :; do
    [[ ! -f $home/rehearsed ]] || cp -p "$home/rehearsed" "$signs/rehearsed"
    # In a process of its own, so that the first error stops it.
    if backup hour; then
      touch "$copied" "$signs/copied"
      say "$(date -u +%FT%TZ) Copied."
      next=$(($(date +%s) + 3600))
    else
      say "$(date -u +%FT%TZ) THE BACKUP FAILED. It is tried again in 10 minutes."
      touch "$signs/copy-failed"
      next=$(($(date +%s) + 600))
    fi
    # Looking at the clock, because a computer that sleeps does not count that time.
    while (($(date +%s) < next)); do sleep 30; done
  done
}

# Brings the last copy, or the one that is asked for, to `$work`.
bring() {
  make_work
  repository restore --quiet "${1:-latest}" --target "$work" >&2
  [[ -s $work/database.dump && -f $work/settings/.env ]] || fail 'That copy is not whole.'
}

# In one transaction: all of it or nothing. What it says of an error may repeat a row, so only its first line is shown.
restore_database() {
  local errors=$work/errors
  pg_restore --exit-on-error --single-transaction --no-owner --dbname "$PGDATABASE" "$work/database.dump" 2> "$errors" || {
    grep '^pg_restore: error:' "$errors" >&2 || true
    return 1
  }
}

ask() { psql --no-psqlrc --quiet --tuples-only --no-align --set ON_ERROR_STOP=1 --command "$1"; }

what_is_in_it() {
  ask "select format('%s accounts, %s Opportunities and %s Posts', (select count(*) from \"user\"),
    (select count(*) from opportunity), (select count(*) from post))"
}

# Whether Backblaze deletes for good what is deleted here, 4 days later: `yes`, `no`, or nothing if it does not say.
# Only its own address knows, and the key of the copies can ask there.
bucket_forgets() {
  local account token rules url=https://api.backblazeb2.com
  [[ $RESTIC_REPOSITORY == *.backblazeb2.com[:/]* ]] || return 0
  value() { grep -o "\"$1\": *\"[^\"]*" <<< "$account" | head -n 1 | sed 's/.*"//'; }
  account=$(wget -q -T 20 -O - --header "Authorization: Basic $(printf %s "$AWS_ACCESS_KEY_ID:$AWS_SECRET_ACCESS_KEY" | base64 -w 0)" \
    "$url/b2api/v4/b2_authorize_account" 2> /dev/null) || return 0
  url=$(value apiUrl) token=$(value authorizationToken)
  rules=$(wget -q -T 20 -O - --header "Authorization: $token" \
    --post-data "{\"accountId\":\"$(value accountId)\",\"bucketName\":\"${RESTIC_REPOSITORY##*/}\"}" \
    "$url/b2api/v4/b2_list_buckets" 2> /dev/null | tr -d ' \n') || return 0
  [[ $rules == *'"lifecycleRules":'* ]] || return 0
  # A rule for all the files, and not only for some.
  if grep -o '{[^{}]*}' <<< "$rules" | grep -F '"fileNamePrefix":""' | grep -q '"daysFromHidingToDeleting":4[,}]'; then echo yes; else echo no; fi
}

# Restores the last copy into a Postgres of its own, inside this container, that nobody else reaches.
rehearse() {
  local name found
  say 'Reading all the copies, to see that none is damaged'
  repository check --quiet --no-cache --read-data
  say 'Bringing the last one'
  repository snapshots --no-cache --compact latest
  bring
  for name in POSTGRES_PASSWORD AUTH_SECRET BACKUP_PASSWORD; do
    grep -q "^$name=." "$work/settings/.env" || fail "$name is not in the .env of the copy."
  done
  [[ -s $work/settings/compose.yaml ]] || fail 'The copy has no compose.yaml.'

  say 'Restoring it into a temporary database'
  unset PGPASSWORD
  export PGHOST=$work PGDATA=$work/postgres
  initdb --username techie --auth trust > "$work/log" 2>&1 || fail 'The temporary database cannot be created.'
  trap 'pg_ctl stop --silent --mode immediate || true; rm -rf "$work"' EXIT
  pg_ctl start --silent --wait --log "$work/log" --options "-c listen_addresses= -c unix_socket_directories=$work"
  createdb --maintenance-db postgres techie
  restore_database || fail 'THE REHEARSAL FAILED: the database of the copy cannot be restored.'
  found=$(what_is_in_it) || fail 'THE REHEARSAL FAILED: the database of the copy does not have the tables of Techie.'
  say "It has $found, and version $(cat "$work/settings/.version" 2> /dev/null || echo unknown)."
  [[ $found != '0 accounts,'* ]] || fail 'THE REHEARSAL FAILED: the copy has no accounts, so it would bring nobody back.'
  case $(bucket_forgets) in
    yes) ;;
    no) fail 'THE REHEARSAL FAILED: the copy is good, but the bucket does not have its rule, which deletes for good what people delete. README.md says how to give it.' ;;
    *) say 'Backblaze did not say whether the bucket has its rule. README.md says how to see it.' ;;
  esac
  # When the last good rehearsal was, because `alerts` tells when the next one is late.
  touch "$home/rehearsed" "$signs/rehearsed"
  say 'THE REHEARSAL WORKED.'
}

# Fills an empty database, never one that has something.
restore() {
  [[ $(ask "select count(*) from pg_tables where schemaname not in ('pg_catalog', 'information_schema')") == 0 ]] ||
    fail 'The database is not empty, so nothing has been restored over it.'
  bring "${1:-}"
  restore_database || fail 'The database could not be restored. It is still empty.'
  say "Restored: $(what_is_in_it)."
}

command=${1:-}
case $command in
  # What `deploy` leaves here, from its standard input. With all of it or as it was.
  keep-settings)
    rm -rf "$settings.new"
    mkdir "$settings.new"
    tar -x -C "$settings.new"
    [[ -f $settings.new/.env && -f $settings.new/compose.yaml ]] || fail 'The settings did not arrive.'
    rm -rf "$settings"
    mv "$settings.new" "$settings"
    exit
    ;;
  # For a new computer, which has no `.env` yet: the values arrive through standard input, one in each line.
  bring-settings)
    IFS= read -r RESTIC_REPOSITORY && IFS= read -r AWS_ACCESS_KEY_ID && IFS= read -r AWS_SECRET_ACCESS_KEY && IFS= read -r RESTIC_PASSWORD
    export RESTIC_REPOSITORY AWS_ACCESS_KEY_ID AWS_SECRET_ACCESS_KEY RESTIC_PASSWORD
    bring "${2:-}"
    tar -c -C "$work/settings" .
    exit
    ;;
esac

read_secrets
case $command in
  every-hour) every_hour ;;
  hour) copy; forget ;;
  now) copy --tag "$asked_for" ;;
  setup) restic init ;;
  list) repository snapshots --group-by '' ;;
  rehearse) rehearse ;;
  restore) restore "${2:-}" ;;
  *) fail 'Usage: backup now | setup | list | rehearse | restore [copy]' ;;
esac
