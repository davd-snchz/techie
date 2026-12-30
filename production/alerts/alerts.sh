#!/bin/sh
# Tells an outside service how Techie is, and the service writes to David. README.md says what each alert means.
#
# It says that each thing goes well, or that it does not. What it sends are the sentences written here and nothing
# else: no names, no numbers of Techie and no errors. The service also notices when nobody says anything.
set -eu

# The empty files that `app`, `jobs` and `backup` leave: only how old they are matters.
signs=/signs
# What was last said about each thing, and when.
said=/tmp/said

minutes_down=5
days_between_rehearsals=92
gigabytes=${DISK_FREE_GB:-10}

say() { printf '%s\n' "$*" >&2; }
fail() { say "$@"; exit 1; }

read_url() {
  [ -s /run/secrets/alerts_url ] || fail 'ALERTS_URL is missing in .env: README.md says how to have it.'
  url=$(cat /run/secrets/alerts_url)
  url=${url%/}
}

# What the service answers is not shown, because its errors repeat the address, which is a secret.
send() { wget -q -T 10 -O /dev/null --post-data "$2" "$url/$1" 2> /dev/null; }

# Says that something goes well or not: `tell <check> good|bad <sentence>`. Only when it changes, and once an hour.
tell() {
  if [ "$(cat "$said/$1" 2> /dev/null)" = "$2" ] && [ -n "$(find "$said/$1" -mmin -60)" ]; then return; fi
  path=$1
  [ "$2" = good ] || path=$1/fail
  if send "$path" "$3"; then
    echo "$2" > "$said/$1"
    [ "$2" = good ] || say "$(date -u +%FT%TZ) Told: $3"
  else
    say "$(date -u +%FT%TZ) The outside service did not take what was said about: $1"
  fi
}

# Whether a sign is there and is less than these minutes old.
recent() { [ -n "$(find "$signs/$1" -mmin "-$2" 2> /dev/null)" ]; }

answers() { wget -q -T 10 -O /dev/null "$1/health" 2> /dev/null; }

# First inside, and then at its address, which also needs the way in. A deploy takes less than these minutes.
look_at_app() {
  if ! answers http://app:3000; then
    problem='Techie does not answer. Look at: docker compose ps, docker compose logs app'
  elif ! answers "$PUBLIC_URL"; then
    problem='Techie works, but nobody reaches it at its address. Look at the tunnel, or whatever stands in front.'
  else
    failed=0
    tell app good 'Techie answers.'
    return
  fi
  failed=$((failed + 1))
  [ "$failed" -lt "$minutes_down" ] || tell app bad "$problem"
}

look_at_disk() {
  free=$(df -Pk "$signs" | awk 'NR == 2 { print int($4 / 1048576) }')
  if [ "$free" -lt "$gigabytes" ]; then
    tell disk bad 'There is little room left in the disk of Techie. Look at: df -h, docker system df'
  # Between both nothing changes, so that a disk at the limit does not write all the time.
  elif [ "$free" -ge "$((gigabytes + 2))" ]; then
    tell disk good 'There is room in the disk.'
  fi
}

# With the first error it says so, and nothing more until a whole day has passed without any.
look_at_errors() {
  if recent error 1440; then
    tell errors bad 'Something failed in Techie. Look at: docker compose logs --since 24h app jobs'
  else
    tell errors good 'A whole day without errors.'
  fi
}

# An old copy says nothing, because the computer may have been off: the service counts the 3 days.
look_at_backups() {
  # Also if none has ever worked, when there is no `copied` to compare.
  if [ -e "$signs/copy-failed" ] && ! [ "$signs/copied" -nt "$signs/copy-failed" ]; then
    tell backup bad 'A backup failed, and it is tried again every 10 minutes. Look at: docker compose logs backup'
  elif recent copied 130; then
    tell backup good 'There is a new backup.'
  fi
  if recent rehearsed "$((days_between_rehearsals * 1440))"; then
    tell rehearsal good 'A backup was restored in the last three months.'
  else
    tell rehearsal bad 'It is time to rehearse a restore: docker compose run --rm backup rehearse'
  fi
}

watch() {
  mkdir -p "$said"
  failed=0
  while :; do
    look_at_app
    look_at_disk
    look_at_errors
    [ -z "${BACKUPS:-}" ] || look_at_backups
    touch /tmp/alive
    sleep 60 & wait $!
  done
}

# Every check: its address, after how many days without news it alerts, and its name.
#
# `app` and `security` also alert when nobody says anything, which is a computer that is off for a week, or a scan
# that GitHub does not run. `backup` does after 3 days. The others are only for when something is said.
list='app 7 Techie answers
backup 3 Backups of Techie
rehearsal 365 Rehearsal of a restore
disk 365 Room in the disk
errors 365 Errors of Techie
security 8 Security updates of Techie'
checks=$(echo "$list" | cut -d ' ' -f 1)

# Leaves the checks in the service as the list says, also when they already exist.
setup() {
  say 'The API key of the project, read-write. It is not kept, and it is not shown.'
  stty -echo 2> /dev/null || true
  read -r key
  stty echo 2> /dev/null || true
  day=86400
  while read -r slug timeout name; do
    wget -q -T 20 -O /dev/null --header "X-Api-Key: $key" --header 'Content-Type: application/json' --post-data "$(
      printf '{"name":"%s","slug":"%s","timeout":%s,"grace":3600,"unique":["slug"],"channels":"*"}' "$name" "$slug" "$((timeout * day))"
    )" https://healthchecks.io/api/v3/checks/ 2> /dev/null || fail "The check $slug could not be prepared."
    say "$slug is ready."
  done << END
$list
END
}

# Whether the service has every check, without changing how any of them is.
reach() {
  for check in $checks; do
    send "$check/log" 'A deploy.' || fail "The outside service does not take what is said about: $check"
  done
}

# Sets off every alert, and then says that all goes well, also of one that was on before.
try() {
  for check in $checks; do
    send "$check/fail" 'This is only a test: nothing is wrong.' || fail "The outside service does not take what is said about: $check"
  done
  say "$(echo "$checks" | wc -l) emails have to arrive, or one less for each alert that was already on. Then press Enter to say that all is well."
  read -r _ || true
  for check in $checks; do send "$check" 'The test is over.' || fail "$check stays as in the test. Try again."; done
}

case ${1:-} in
  watch) read_url; watch ;;
  setup) setup ;;
  reach) read_url; reach ;;
  try) read_url; try ;;
  *) fail 'Usage: alerts watch | setup | reach | try' ;;
esac
