#!/bin/bash
# Läuft auf dem Android-Emulator von GitHub: android/test.sh <neu.apk> <alt.apk> <Update testen: 1>
set -u
NEU=$1 ALT=$2 UPDATE=$3 APP=app.kugelwerk
say() { echo "::notice title=$1::$2"; }
version() { adb shell dumpsys package $APP | grep -m1 -o 'versionCode=[0-9]*' | cut -d= -f2; }
first() { adb shell dumpsys package $APP | grep -m1 -o 'firstInstallTime=.*' | tr -d '\r'; }
start() { adb shell am start -W -n $APP/.MainActivity >/dev/null; sleep "$1"; }
alive() {
  if [ -z "$(adb shell pidof $APP)" ] || adb logcat -d -b crash | grep -q "$APP"; then
    echo "::error title=Absturz::$(adb logcat -d -b crash | tail -25 | tr '\n' ' ')"; exit 1
  fi
}
adb root; adb wait-for-device; adb logcat -c; adb logcat -c -b crash
adb install "$ALT"; start 20; alive
T=$(first)
if [ "$UPDATE" = 1 ]; then
  VON=$(version)
  adb shell appops set $APP REQUEST_INSTALL_PACKAGES allow
  for i in 1 2 3; do
    adb shell am force-stop $APP; start 40
    echo "Im Zwischenspeicher: $(adb shell ls /data/data/$APP/cache | tr '\n' ' ')"
    adb shell input keyevent KEYCODE_HOME
    for n in $(seq 1 12); do sleep 5; [ "$(version)" != "$VON" ] && break 2; done
  done
  NACH=$(version)
  if [ "$NACH" != "$VON" ]; then say "Selbst-Update" "ging ohne Nachfrage von Version $VON auf $NACH"
  else echo "::warning title=Selbst-Update::blieb auf $VON, Dateien: $(adb shell ls /data/data/$APP/cache | tr '\n' ' ') $(adb logcat -d | grep -iE 'PackageInstaller|kugelwerk' | tail -12 | tr '\n' ' ')"; fi
fi
adb shell am force-stop $APP; adb logcat -c -b crash
adb install -r "$NEU" || { echo "::error::Update über die alte Version ging nicht"; exit 1; }
start 25; alive
[ "$T" = "$(first)" ] || { echo "::error::Die Daten wären nach dem Update weg"; exit 1; }
adb shell grep -rlq kugelwerk.v1 /data/data/$APP/app_webview && D=ja || D=nein
say "Start" "Version $(version) läuft auf Android $(adb shell getprop ro.build.version.release | tr -d '\r'), Speicher noch da: $D"
