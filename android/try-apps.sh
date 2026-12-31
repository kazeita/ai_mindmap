#!/usr/bin/env bash
# Installs every APK on an emulator, opens it and takes a screenshot.
# Fails if an app won't install, crashes or doesn't stay open, or if saving a file doesn't reach Android's save dialog.
# Usage: try-apps.sh <folder with APKs> <folder for screenshots>
set -uo pipefail
apks=$1 shots=$2
mkdir -p "$shots"
sdk=${ANDROID_HOME:?}
tools=$sdk/cmdline-tools/latest/bin
image='system-images;android-34;google_apis;x86_64'
export ANDROID_AVD_HOME=${RUNNER_TEMP:-/tmp}/avd
mkdir -p "$ANDROID_AVD_HOME"

(yes || true) | "$tools/sdkmanager" emulator platform-tools "$image" >/dev/null
echo no | "$tools/avdmanager" create avd -f -n try -k "$image" -d pixel_5 >/dev/null
"$sdk/emulator/emulator" -avd try -no-window -no-audio -no-boot-anim -no-snapshot -gpu swiftshader_indirect -memory 4096 >"$shots/emulator.log" 2>&1 &
adb=$sdk/platform-tools/adb
timeout 300 "$adb" wait-for-device shell 'until [ "$(getprop sys.boot_completed)" = 1 ]; do sleep 2; done' || { echo "The emulator did not start"; exit 1; }
"$adb" shell settings put global window_animation_scale 0
"$adb" shell input keyevent 82
sleep 15

front() { "$adb" shell dumpsys activity activities | grep -m1 -E 'topResumedActivity|mResumedActivity'; }
failed=0
fail() { echo "FAILED $*"; failed=1; }

for apk in "$apks"/*.apk; do
  key=$(basename "$apk" .apk) id=app.vercel.promes.$(basename "$apk" .apk)
  "$adb" install -r "$apk" >/dev/null || { fail "$key: install"; continue; }
  "$adb" logcat -c
  "$adb" shell am start -W -n "$id/app.vercel.promes.MainActivity" >/dev/null
  sleep 12
  "$adb" exec-out screencap -p >"$shots/$key.png"
  if "$adb" logcat -d -b crash | grep -q "$id"; then fail "$key: crashed"; "$adb" logcat -d -b crash | tail -30
  elif ! front | grep -q "$id"; then fail "$key: not in front: $(front)"
  else echo "ok $key"; fi

  if [ "$key" = calendar ]; then
    "$adb" shell uiautomator dump /sdcard/ui.xml >/dev/null
    "$adb" pull /sdcard/ui.xml "$shots/calendar.xml" >/dev/null
    at=$(grep -oE 'text="PNG[^>]*bounds="\[[0-9]+,[0-9]+\]\[[0-9]+,[0-9]+\]' "$shots/calendar.xml" | head -1 | grep -oE '[0-9]+,[0-9]+\]\[[0-9]+,[0-9]+' | tr '][,' '   ')
    read -r x1 y1 x2 y2 <<<"$at"
    "$adb" shell input tap $(((x1 + x2) / 2)) $(((y1 + y2) / 2))
    sleep 8
    "$adb" exec-out screencap -p >"$shots/calendar-save.png"
    front | grep -qi documentsui && echo "ok calendar: save dialog" || fail "calendar: no save dialog: $(front)"
    "$adb" shell input keyevent 4
  fi
  "$adb" shell am force-stop "$id"
done
"$adb" emu kill >/dev/null
exit $failed
