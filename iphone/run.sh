#!/bin/bash
# run.sh <runtime prefix, e.g. "iOS 27"> <device name> <out dir>
set -x
limit() { perl -e 'alarm shift; exec @ARGV' "$@"; }
OUT="$PWD/out/$3"; mkdir -p "$OUT"
RUNTIME=$(xcrun simctl list runtimes available | grep "^$1" | tail -1 | grep -o 'com.apple.CoreSimulator.SimRuntime[^ ]*')
[ -z "$RUNTIME" ] && { echo "no $1" > "$OUT/missing.txt"; RUNTIME=$(xcrun simctl list runtimes available | grep "^iOS" | tail -1 | grep -o 'com.apple.CoreSimulator.SimRuntime[^ ]*'); }
for D in "$2" "iPhone 17" "iPhone 16"; do TYPE=$(xcrun simctl list devicetypes | grep "^$D (" | head -1 | sed 's/.*(\(com[^)]*\)).*/\1/'); [ -n "$TYPE" ] && break; done
xcodebuild build-for-testing -project Screens.xcodeproj -scheme UITests -destination "generic/platform=iOS Simulator" -derivedDataPath dd CODE_SIGNING_ALLOWED=NO 2>&1 | tail -15 > "$OUT/build.txt" &
ID=$(xcrun simctl create video "$TYPE" "$RUNTIME")
date > "$OUT/times.txt"
limit 480 xcrun simctl bootstatus "$ID" -b | tail -3
date >> "$OUT/times.txt"
xcrun simctl status_bar "$ID" override --time 9:41 --dataNetwork wifi --wifiMode active --wifiBars 3 --cellularMode active --cellularBars 4 --batteryState discharging --batteryLevel 100
xcrun simctl ui "$ID" appearance "${4:-light}"
# The moving board on the login page is heavy work for a simulator. The page holds it still when asked to.
xcrun simctl spawn "$ID" defaults write com.apple.Accessibility ReduceMotionEnabled -bool true
limit 60 xcrun simctl openurl "$ID" "https://repcheck-web-gamma.vercel.app/"
sleep 30; limit 30 xcrun simctl io "$ID" screenshot "$OUT/00-first.png"
curl -s -o /dev/null -m 20 -w "host: %{http_code} in %{time_total}s\n" https://repcheck-web-gamma.vercel.app/ >> "$OUT/times.txt" 2>&1
wait
date >> "$OUT/times.txt"
# Pictures only: a film of this is too big to send. They go out as they are made.
(while sleep 100; do ../iphone/keep.sh "$3"; done) > /dev/null 2>&1 &
KEEP=$!
TEST_RUNNER_OUT="$OUT" limit 900 xcodebuild test-without-building -project Screens.xcodeproj -scheme UITests -destination "id=$ID" -derivedDataPath dd CODE_SIGNING_ALLOWED=NO > "$OUT/xcodebuild.log" 2>&1
kill $KEEP
# The home screen as a person has it, without the helper that did the tapping.
for A in $(xcrun simctl listapps "$ID" | grep -o '"app.repcheck.video[^"]*"' | tr -d '"' | sort -u); do xcrun simctl uninstall "$ID" "$A"; done
limit 30 xcrun simctl launch "$ID" com.apple.springboard; sleep 6
limit 30 xcrun simctl io "$ID" screenshot "$OUT/90-home-clean.png"
date >> "$OUT/times.txt"
grep -E "STEP|error|Executed|Test Case" "$OUT/xcodebuild.log" | tail -60 > "$OUT/log.txt"; tail -c 20000 "$OUT/xcodebuild.log" > "$OUT/log-end.txt"; rm "$OUT/xcodebuild.log"; ls -la "$OUT"
