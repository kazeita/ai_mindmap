#!/usr/bin/env bash
# Installs every APK on an emulator, opens it and takes a screenshot.
# Fails if an app won't install, crashes or doesn't stay open, or if saving a file doesn't reach Android's save dialog.
# If the emulator itself freezes (WebGL is drawn in software there), it is started again and the app gets one more
# try; after that the app is reported as not checked, which is a warning and not a failure.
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
# Half the pixels each way, same layout: easier on the software graphics.
printf 'hw.lcd.width=540\nhw.lcd.height=1170\nhw.lcd.density=220\n' >>"$ANDROID_AVD_HOME/try.avd/config.ini"
# Every call has a time limit: adb waits forever for an emulator that is gone.
adb() { timeout "${limit:-60}" "$sdk/platform-tools/adb" "$@"; }
alive() { limit=15 adb shell true 2>/dev/null; }
start() {
  if [ -n "${emulator:-}" ]; then
    pkill -9 -f 'qemu-system.*-avd try'
    kill -9 "$emulator" 2>/dev/null
    sleep 3
    rm -f "$ANDROID_AVD_HOME"/try.avd/*.lock
  fi
  "$sdk/emulator/emulator" -avd try -no-window -no-audio -no-boot-anim -no-snapshot -gpu "$gpu" -memory 4096 >>"$shots/emulator.log" 2>&1 &
  emulator=$!
  limit=240 adb wait-for-device shell 'until [ "$(getprop sys.boot_completed)" = 1 ]; do sleep 2; done' || { echo "The emulator did not start"; tail -20 "$shots/emulator.log"; exit 1; }
  adb shell settings put global window_animation_scale 0
  adb shell settings put secure immersive_mode_confirmations confirmed
  adb shell input keyevent 82
  sleep 15
}
gpu=swangle # plain swiftshader freezes on Square Cup and YOASOBI
start

front() { adb shell dumpsys activity activities | grep -m1 -E 'topResumedActivity|mResumedActivity'; }
failed=0
fail() { echo "FAILED $*"; failed=1; }
why() {
  adb logcat -d -b all >"$shots/$key.log"
  grep -E "$id|am_(crash|kill|proc_died|finish|anr)|wm_(finish|pause|destroy|resume)|ActivityTaskManager|ActivityManager: (Killing|Process|Force)|lowmemorykiller|chromium|Render|DEBUG  *:|AndroidRuntime" "$shots/$key.log" | cut -c1-260 | tail -60
}

open_app() {
  adb install -r "$1" >/dev/null || return 1
  adb logcat -c
  adb shell am start -W -n "$id/app.vercel.promes.MainActivity" >/dev/null
  sleep 12
  adb exec-out screencap -p >"$shots/$key.png"
}

for apk in "$apks"/*.apk; do
  key=$(basename "$apk" .apk) id=app.vercel.promes.$(basename "$apk" .apk)
  open_app "$apk"; opened=$?
  if ! alive; then
    echo "The emulator froze while $key was open, starting it again"; tail -5 "$shots/emulator.log"
    start
    open_app "$apk"; opened=$?
    if ! alive; then
      echo "::warning::$key was not checked: the emulator froze twice"
      start
      continue
    fi
  fi
  # Google Play services restarts itself a minute after the first boot, and Android then closes the app that was using
  # its fonts. That is the emulator's doing, so open the app again, but only when the log gives exactly that reason.
  if adb logcat -d -b events | grep -qE "am_kill.*$id,.*depends on provider com\.google\.android\.gms"; then
    echo "Play services restarted while $key was open, opening it again"
    open_app "$apk"; opened=$?
  fi
  [ $opened = 0 ] || { fail "$key: install or screenshot"; continue; }
  if adb logcat -d -b crash | grep -q "$id"; then fail "$key: crashed"; why
  elif ! front | grep -q "$id"; then fail "$key: not in front: $(front)"; why
  else echo "ok $key"; fi

  if [ "$key" = calendar ]; then
    # The first look often sees only the empty frame: the page lists its buttons once something has asked for them.
    at=
    for look in 1 2 3 4 5 6; do
      adb shell uiautomator dump /sdcard/ui.xml >/dev/null
      adb pull /sdcard/ui.xml "$shots/calendar.xml" >/dev/null
      at=$(grep -oE 'text="PNG[^>]*bounds="\[[0-9]+,[0-9]+\]\[[0-9]+,[0-9]+\]' "$shots/calendar.xml" | head -1 | grep -oE '[0-9]+,[0-9]+\]\[[0-9]+,[0-9]+' | tr '][,' '   ')
      [ -n "$at" ] && break
      sleep 3
    done
    [ -n "$at" ] || { fail "calendar: its PNG button never showed up"; continue; }
    read -r x1 y1 x2 y2 <<<"$at"
    adb shell input tap $(((x1 + x2) / 2)) $(((y1 + y2) / 2))
    sleep 8
    adb exec-out screencap -p >"$shots/calendar-save.png"
    front | grep -qi documentsui && echo "ok calendar: save dialog" || fail "calendar: no save dialog: $(front)"
    adb shell input keyevent 4
  fi
  adb shell am force-stop "$id"
done
adb emu kill >/dev/null
kill -9 "$emulator" 2>/dev/null
exit $failed
