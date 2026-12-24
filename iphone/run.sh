#!/bin/bash
# run.sh <runtime prefix, e.g. "iOS 27"> <device name> <out dir>
set -x
OUT="$PWD/out/$3"; mkdir -p "$OUT"
RUNTIME=$(xcrun simctl list runtimes available | grep "^$1" | tail -1 | grep -o 'com.apple.CoreSimulator.SimRuntime[^ ]*')
[ -z "$RUNTIME" ] && { echo "no $1" > "$OUT/missing.txt"; exit 0; }
TYPE=$(xcrun simctl list devicetypes | grep "^$2 (" | head -1 | sed 's/.*(\(com[^)]*\)).*/\1/')
ID=$(xcrun simctl create video "$TYPE" "$RUNTIME")
xcrun simctl boot "$ID"; xcrun simctl bootstatus "$ID" -b | tail -2
xcrun simctl status_bar "$ID" override --time 9:41 --dataNetwork wifi --wifiMode active --wifiBars 3 --cellularMode active --cellularBars 4 --batteryState charged --batteryLevel 100
[ "$4" = dark ] && xcrun simctl ui "$ID" appearance dark
xcrun simctl openurl "$ID" "https://repcheck-web-gamma.vercel.app/"
sleep 25
date +%s.%N > "$OUT/video-start.txt"
xcrun simctl io "$ID" recordVideo --codec h264 --force "$OUT/screen.mp4" &
REC=$!
sleep 2
TEST_RUNNER_OUT="$OUT" xcodebuild test -project Screens.xcodeproj -scheme UITests -destination "id=$ID" -derivedDataPath dd CODE_SIGNING_ALLOWED=NO > "$OUT/xcodebuild.log" 2>&1
grep -E "STEP|error:|Executed|TEST" "$OUT/xcodebuild.log" | tail -60
sleep 2; kill -INT $REC; wait $REC
xcrun simctl shutdown "$ID"; tail -c 60000 "$OUT/xcodebuild.log" > "$OUT/log.txt"; rm "$OUT/xcodebuild.log"; ls -la "$OUT"
