#!/usr/bin/env bash
# Looks for known flaws in what production runs: scripts/scan-images.sh [--count] <image of Techie>...
#
# With `--count` it only says how many each image has, for where anyone can read it, as in GitHub Actions.
# It counts only those that have a correction. In the images of Techie, which people reach, the high and the critical
# ones. In the others, which nobody reaches from outside, only the critical ones: the rest go away with the updates of
# each month. It ends with 10 if there are any, and with another error if something could not be looked at.
set -euo pipefail
cd "$(dirname "$0")/.."

work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
trivy=$(docker build --quiet .github/trivy)
flawed=()
count=
if [[ ${1:-} == --count ]]; then count=yes; shift; fi

# From a file, so that Trivy is given an image and not Docker itself.
scan() {
  local image=$1 severity=$2 status=0 shape=(--format table --table-mode detailed)
  [[ ! $count ]] || shape=(--format json)
  docker save --output "$work/image.tar" "$image"
  chmod a+r "$work" "$work/image.tar"
  printf '\n### %s\n\n' "${3:-$image}"
  # No service uses `gosu`: it is in the image of Postgres to start as root, and `db` and `backup` do not.
  docker run --rm --volume "$work/image.tar:/image.tar:ro" --volume "$PWD/.github/trivy/ignore.yaml:/ignore.yaml:ro" \
    --volume trivy-of-techie:/root/.cache "$trivy" image --quiet --input /image.tar --scanners vuln --ignore-unfixed \
    --severity "$severity" --ignorefile /ignore.yaml --skip-files usr/local/bin/gosu --exit-code 10 "${shape[@]}" > "$work/result" || status=$?
  if [[ ! $count ]]; then
    cat "$work/result"
  elif [[ $status == 10 ]]; then
    echo "Flaws: $(grep -o '"VulnerabilityID": *"[^"]*"' "$work/result" | sort -u | wc -l)"
  fi
  case $status in
    0) echo 'Nothing.' ;;
    10) flawed+=("$image") ;;
    *) return "$status" ;;
  esac
}

for image in "$@"; do scan "$image" HIGH,CRITICAL; done
for image in $(sed -nE 's/^ *image: ([^$ ]+)$/\1/p' production/compose.yaml); do
  docker pull --quiet "$image" > /dev/null
  scan "$image" CRITICAL
done
for service in backup alerts; do
  image=$(docker build --quiet --pull "production/$service")
  scan "$image" CRITICAL "production/$service"
done

if ((${#flawed[@]} > 0)); then exit 10; fi
