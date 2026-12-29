#!/usr/bin/env bash
# Runs the operation tests of a previous version over the migrations of this one, because `deploy`
# may go back to it after migrating: scripts/test-previous-version.sh <commit>
set -euo pipefail
cd "$(dirname "$0")/.."

previous=$(git rev-parse --verify "$1^{commit}")

if ! git cat-file -e "$previous:migrations/meta/_journal.json" 2> /dev/null; then
  echo "$previous is from before the app: there is no previous version to test."
  exit
fi
if git diff --quiet "$previous" -- migrations; then
  echo "No migration since $previous: there is nothing to test."
  exit
fi

copy=$(mktemp -d)
trap 'git worktree remove --force "$copy"' EXIT
git worktree add --quiet --detach "$copy" "$previous"
rm -r "$copy/migrations"
cp -r migrations "$copy/migrations"

cd "$copy"
npm ci
npm run test:operations
