#!/usr/bin/env bash
# Screenshots and measured screen sizes of the store app inside a running Android emulator.
# Run by .github/workflows/android-sim-shots.yml (inside android-emulator-runner, so an emulator is already booted).
# Args: <label> <apk> <out-dir>. The APK loads PREVIEW_URL/ar; other screens are reached through the WebView's
# DevTools port (the same way the Honor was inspected over USB). Signed-out screens only (no logins in CI).
set -uo pipefail

LABEL=${1:?label}
APK=${2:?apk}
OUT=${3:?out dir}
BASE="${PREVIEW_URL:?set PREVIEW_URL}"
PKG=ae.dhirwa.app
mkdir -p "$OUT"

# A tiny DevTools client on Node 22's built-in WebSocket: navigate, or evaluate an expression.
cat > "$OUT/cdp.mjs" << 'JS'
const [port, cmd, arg] = process.argv.slice(2);
const list = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
const page = list.find((t) => t.type === "page") ?? list[0];
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
let n = 0;
const call = (method, params = {}) =>
  new Promise((res) => {
    const id = ++n;
    const on = (m) => {
      const d = JSON.parse(m.data);
      if (d.id === id) { ws.removeEventListener("message", on); res(d.result); }
    };
    ws.addEventListener("message", on);
    ws.send(JSON.stringify({ id, method, params }));
  });
if (cmd === "navigate") await call("Page.navigate", { url: arg });
else if (cmd === "eval") console.log(JSON.stringify((await call("Runtime.evaluate", { expression: arg, returnByValue: true })).result.value));
ws.close();
JS

# PNG -> a smaller JPEG when ImageMagick is there; otherwise keep the PNG.
shot() { # <name>
  adb exec-out screencap -p > "$OUT/$LABEL-$1.png"
  if command -v convert > /dev/null 2>&1; then
    convert "$OUT/$LABEL-$1.png" -resize 'x1500>' -quality 72 "$OUT/$LABEL-$1.jpg" && rm -f "$OUT/$LABEL-$1.png"
  fi
}
METRICS='JSON.stringify({iw:innerWidth,ih:innerHeight,dpr:devicePixelRatio,sw:screen.width,sh:screen.height,app:document.documentElement.dataset.app||null,rail:(function(){var e=document.querySelector(".app-rail");return !!e&&getComputedStyle(e).display!=="none"})(),tabs:(function(){var e=document.querySelector(".app-tabs");return !!e&&getComputedStyle(e).display!=="none"})(),path:location.pathname})'
dims() { # <name>
  node "$OUT/cdp.mjs" 9333 eval "$METRICS" 2> /dev/null | sed "s/^/$1 /" >> "$OUT/$LABEL-dims.txt" || true
}

adb wait-for-device
adb shell input keyevent 82 || true
adb shell settings put system accelerometer_rotation 0 || true
adb shell settings put system user_rotation 0 || true
adb install -r "$APK" > /dev/null
{
  echo "label: $LABEL"
  echo "model: $(adb shell getprop ro.product.model | tr -d '\r')"
  echo "android: $(adb shell getprop ro.build.version.release | tr -d '\r')"
  echo "size: $(adb shell wm size | tr -d '\r' | tail -1)"
  echo "density: $(adb shell wm density | tr -d '\r' | tail -1)"
} > "$OUT/$LABEL-device.txt"

adb shell monkey -p "$PKG" -c android.intent.category.LAUNCHER 1 > /dev/null 2>&1
# First launch of a fresh install: the brand intro plays after the splash.
sleep 3
for f in 1 2 3 4 5; do
  shot "welcome-$f"
  sleep 1.2
done
sleep 6
shot "welcome-final"

# The WebView's DevTools socket is named after the app's process id.
PID=$(adb shell pidof "$PKG" | tr -d '\r' | awk '{print $1}')
adb forward tcp:9333 "localabstract:webview_devtools_remote_$PID" > /dev/null 2>&1 || true
dims welcome
for s in courses:/ar/courses signin:/ar/signin course:/ar/courses/ae-12-adv-math; do
  name=${s%%:*}
  route=${s#*:}
  node "$OUT/cdp.mjs" 9333 navigate "$BASE$route" 2> /dev/null || true
  sleep 7
  shot "$name"
  dims "$name"
done

# Landscape: the catalogue page again, rotated.
adb shell settings put system user_rotation 1 || true
sleep 4
shot "courses-landscape"
dims courses-landscape
adb shell settings put system user_rotation 0 || true

adb logcat -d -t 400 > "$OUT/$LABEL-logcat.txt" 2> /dev/null || true
rm -f "$OUT/cdp.mjs"
ls "$OUT"
