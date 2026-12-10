#!/usr/bin/env bash
# Screenshots of the store app in real iOS Simulators (iPhone SE, a Pro Max, iPad mini, iPad Pro) on a macOS machine.
# Run by .github/workflows/ios-sim-shots.yml. The app is the real Capacitor shell, built once per screen with its
# server.url pointed at one page of the preview site, so no taps are needed. Signed-out screens only (no logins in CI).
# Output: $OUT (JPEGs plus index.html). Bash 3.2 compatible (the macOS default): no associative arrays.
set -euo pipefail

BASE="${PREVIEW_URL:?set PREVIEW_URL to the preview site origin}"
WORK="${RUNNER_TEMP:-/tmp}/simshots"
OUT="$WORK/out"
APPS="$WORK/apps"
DD="$WORK/dd"
mkdir -p "$OUT" "$APPS"
cd "$(dirname "$0")/.."

RT=$(xcrun simctl list runtimes -j | jq -r '[.runtimes[] | select(.isAvailable and (.name | startswith("iOS")))] | last | .identifier')
SUP=$(xcrun simctl list runtimes -j | jq -c --arg rt "$RT" '[.runtimes[] | select(.identifier == $rt) | .supportedDeviceTypes[].identifier]')
echo "runtime: $RT"

# The newest device type matching the first pattern that matches at all, and that this runtime supports.
pick() {
  local re id
  for re in "$@"; do
    id=$(xcrun simctl list devicetypes -j | jq -r --arg re "$re" --argjson sup "$SUP" \
      '[.devicetypes[] | select(.name | test($re)) | select(.identifier as $i | ($sup | index($i)) != null)] | last | .identifier // empty')
    if [ -n "$id" ]; then echo "$id"; return; fi
  done
}

LABELS=(se promax mini pro)
TYPES=(
  "$(pick '^iPhone SE' '^iPhone 16e')"
  "$(pick '^iPhone [0-9]+ Pro Max$')"
  "$(pick '^iPad mini')"
  "$(pick '^iPad Pro 13-inch' '^iPad Pro \(12\.9-inch\)' '^iPad Pro')"
)
UDIDS=()
for i in 0 1 2 3; do
  [ -n "${TYPES[$i]}" ] || { echo "no device type for ${LABELS[$i]}"; exit 1; }
  UDIDS+=("$(xcrun simctl create "shots-${LABELS[$i]}" "${TYPES[$i]}" "$RT")")
  echo "${LABELS[$i]}: ${TYPES[$i]} ${UDIDS[$i]}"
done

SCREENS=(welcome:/ar courses:/ar/courses signin:/ar/signin course:/ar/courses/ae-12-adv-math)
for s in "${SCREENS[@]}"; do
  name=${s%%:*}
  route=${s#*:}
  node -e 'const fs=require("fs"),f="capacitor.config.json",c=JSON.parse(fs.readFileSync(f));c.server.url=process.argv[1];fs.writeFileSync(f,JSON.stringify(c,null,2))' "$BASE$route"
  npx cap sync ios > /dev/null
  LOG="$WORK/xcodebuild-$name.log"
  set +e
  (cd ios/App && xcodebuild -project App.xcodeproj -scheme App -configuration Release -sdk iphonesimulator \
    -destination "id=${UDIDS[0]}" -derivedDataPath "$DD" \
    CODE_SIGNING_ALLOWED=NO CODE_SIGNING_REQUIRED=NO CODE_SIGN_ENTITLEMENTS="" build) > "$LOG" 2>&1
  rc=$?
  set -e
  if [ $rc -ne 0 ]; then
    MSG=$(grep -E "error:|FAILED|requires|Unable|not found|Invalid|Missing" "$LOG" | sort -u | head -12 | sed 's/%/%25/g' | paste -sd '|' -)
    echo "::error title=xcodebuild failed ($name)::$MSG"
    exit 65
  fi
  rm -rf "$APPS/$name.app"
  cp -R "$DD/Build/Products/Release-iphonesimulator/App.app" "$APPS/$name.app"
  echo "built $name -> $BASE$route"
done

shot() { # <udid> <out.jpg>
  xcrun simctl io "$1" screenshot --type=png "$WORK/raw.png" > /dev/null 2>&1
  sips -s format jpeg -s formatOptions 72 --resampleHeightWidthMax 1500 "$WORK/raw.png" --out "$2" > /dev/null
}

for i in 0 1 2 3; do
  l=${LABELS[$i]}
  u=${UDIDS[$i]}
  xcrun simctl boot "$u"
  xcrun simctl bootstatus "$u" -b > /dev/null
  xcrun simctl status_bar "$u" override --time 9:41 --batteryState charged --batteryLevel 100 --cellularBars 4 --wifiBars 3 || true
  for s in "${SCREENS[@]}"; do
    name=${s%%:*}
    xcrun simctl uninstall "$u" ae.dhirwa.app 2> /dev/null || true
    xcrun simctl install "$u" "$APPS/$name.app"
    xcrun simctl launch "$u" ae.dhirwa.app > /dev/null
    if [ "$name" = welcome ]; then
      # First launch of a fresh install: the brand intro plays after the splash. Frames every ~1.2 s, then the settled screen.
      sleep 3
      for f in 1 2 3 4 5; do
        shot "$u" "$OUT/$l-welcome-$f.jpg"
        sleep 1.2
      done
      sleep 6
      shot "$u" "$OUT/$l-welcome-final.jpg"
    else
      sleep 13
      shot "$u" "$OUT/$l-$name.jpg"
    fi
    # If the app died, say why (system log), instead of silently shipping home-screen shots.
    if ! xcrun simctl spawn "$u" launchctl list 2> /dev/null | grep -q "ae.dhirwa.app"; then
      echo "app not running on $l ($name)"
      {
        echo "== $l $name: the app was not running after its screenshots"
        xcrun simctl spawn "$u" log show --last 2m --style compact --predicate 'process == "App"' 2> /dev/null | tail -60
        ls -t "$HOME/Library/Logs/DiagnosticReports" 2> /dev/null | head -3
      } >> "$OUT/launch-problems.txt" 2>&1
    fi
    xcrun simctl terminate "$u" ae.dhirwa.app 2> /dev/null || true
  done
  xcrun simctl shutdown "$u"
done

{
  echo '<!doctype html><meta charset="utf-8"><title>Dhirwa iOS simulator shots</title>'
  echo '<style>body{margin:16px;font:14px system-ui;background:#eee}.row{display:flex;gap:10px;align-items:flex-start;margin-bottom:24px;overflow-x:auto}img{height:520px;border:1px solid #bbb;border-radius:8px;background:#fff}figure{margin:0}</style>'
  echo "<h1>Dhirwa iOS simulator shots</h1><p>$BASE, runtime $RT</p>"
  for i in 0 1 2 3; do
    l=${LABELS[$i]}
    echo "<h2>$l (${TYPES[$i]})</h2><div class=\"row\">"
    for f in "$OUT/$l"-*.jpg; do
      b=$(basename "$f")
      echo "<figure><img src=\"$b\"><figcaption>$b</figcaption></figure>"
    done
    echo "</div>"
  done
} > "$OUT/index.html"
echo "done: $(ls "$OUT" | wc -l) files"
