#!/usr/bin/env bash
# Runs the whole suite. Needs Node, Playwright and Chromium. Serves the app on port 8765.
set -u
cd "$(dirname "$0")/../.."
node tests/unit.js | grep -E "FAIL|PASSED" ; [ "${PIPESTATUS[0]}" = 0 ] || exit 1
python3 -m http.server 8765 >/dev/null 2>&1 &
SERVER=$!
python3 -m http.server 8766 --directory .. >/dev/null 2>&1 &
SERVER2=$!
trap 'kill $SERVER $SERVER2 2>/dev/null' EXIT
sleep 1
status=0
for t in phase1 phase2 phase3 phase4 phase5 phase6 phase7 phase8 phase10 phase11 qa-pages; do
  echo "== $t"; node tests/e2e/$t.js 2>&1 | grep -E "FAIL|ALL PASSED|FAILED|QA CLEAN|^##|^  - " || status=1
done
echo "== qa-environment (offline, keyboard, odd data, time zones) - takes a few minutes"
node tests/e2e/qa-environment.js 2>&1 | grep -E "FAIL|ALL PASSED|FAILED" || status=1
exit $status
