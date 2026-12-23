#!/bin/bash
# Installs or updates Jarvis on a Mac. Paste in Terminal:
#   curl -fsSL https://acxagent.kgosimosupi305.workers.dev/jarvis/install.sh | bash
# Everything goes in ~/Jarvis and ~/Applications/Jarvis.app. Nothing needs the Mac's password. To remove: delete those two.
set -euo pipefail
main() {  # one block, so nothing in here can read the rest of the script as its input
FROM="${JARVIS_FROM:-https://acxagent.kgosimosupi305.workers.dev}"
H="$HOME/Jarvis"; APP="$H/app"; NODE_V=v22.23.5; EL=45.8.2
say() { printf '\n%s\n' "$1"; }
[ "$(uname)" = Darwin ] || { echo "This one is for a Mac. On Windows use install.ps1."; exit 1; }
case "$(uname -m)" in arm64) ARCH=arm64;; *) ARCH=x64; [ "$(sysctl -n sysctl.proc_translated 2>/dev/null || true)" = 1 ] && ARCH=arm64;; esac

say "1 of 5. Getting Jarvis"
A="$HOME/Applications/Jarvis.app"; NEW="$H/new"; rm -rf "$NEW"; mkdir -p "$APP" "$H/shell" "$NEW"
trap '[ $? = 0 ] || [ ! -d "$HOME/Applications/Jarvis.app" ] || open "$HOME/Applications/Jarvis.app"' EXIT  # whatever goes wrong, the Jarvis that is here opens again
for f in "$APP"/*.*; do [ ! -f "$f" ] || cp "$f" "$NEW/"; done  # so only what changed is fetched
# Every file is checked. For a minute after an update the internet can still hand out an old or a wrong one, so it tries again.
N=0
until curl -fsSL "$FROM/jarvis/sums.txt" -o "$NEW/sums.txt" && grep -q ' server.mjs$' "$NEW/sums.txt" && (cd "$NEW" && while read -r sum f; do
  echo "$sum  $f" | shasum -a 256 -c - >/dev/null 2>&1 && continue
  case "$f" in jarvis-words.js) d=js;; *) d=jarvis;; esac; curl -fsSL "$FROM/$d/$f" -o "$f" || true
done < sums.txt; shasum -a 256 -c sums.txt >/dev/null 2>&1); do
  N=$((N + 1)); [ "$N" -lt 24 ] || { echo "The files did not come in whole. Check the internet and paste the line again."; exit 1; }; sleep 5
done
# Everything is here and whole: only now the old one closes and makes room.
osascript -e 'if application id "com.acx.jarvis" is running then tell application id "com.acx.jarvis" to quit' >/dev/null 2>&1 || true
sleep 2; pkill -f 'Jarvis.app/Contents/MacOS/Jarvis' 2>/dev/null || true  # an old one that hangs on closing
cp "$NEW"/* "$APP/"; rm -rf "$NEW"

say "2 of 5. Getting what it runs on"
if [ "$("$H/node/bin/node" -v 2>/dev/null || true)" != "$NODE_V" ]; then
  T="$(mktemp -d)"; F="node-$NODE_V-darwin-$ARCH.tar.gz"
  curl -fsSL "https://nodejs.org/dist/$NODE_V/$F" -o "$T/$F"
  curl -fsSL "https://nodejs.org/dist/$NODE_V/SHASUMS256.txt" | grep " $F\$" | (cd "$T" && shasum -a 256 -c -) >/dev/null
  rm -rf "$H/node"; mkdir -p "$H/node"; tar -xzf "$T/$F" -C "$H/node" --strip-components 1; rm -rf "$T"
fi
export PATH="$H/node/bin:$HOME/.local/bin:$PATH"
(cd "$APP" && npm install --omit=optional --no-audit --no-fund --loglevel=error </dev/null && npm install --no-save --omit=optional --no-audit --no-fund --loglevel=error "sherpa-onnx-darwin-$ARCH@1.13.8" </dev/null)
npm install --prefix "$H/codex" --no-audit --no-fund --loglevel=error @openai/codex@0.179.0 </dev/null || echo "   ChatGPT could not come in now. Jarvis works without it. Paste the line again later for that."

say "3 of 5. His ears and his voice. 1 GB, so this one takes a while"
node "$APP/get.mjs" "$H/voice" </dev/null

say "4 of 5. Claude"
command -v claude >/dev/null || curl -fsSL https://claude.ai/install.sh | bash

say "5 of 5. Making the app"
# The app itself is only made again for a new Electron: the Mac forgets its permissions when an app changes.
if [ "$(cat "$H/shell/made" 2>/dev/null || true)" != "$EL-$ARCH-2" ] || [ ! -d "$A" ]; then
  cp "$APP/shell.cjs" "$H/shell/shell.cjs"; echo '{"name":"jarvis","productName":"Jarvis","version":"1.0.0","main":"shell.cjs"}' > "$H/shell/package.json"
  cat > "$H/shell/more.plist" <<P
<?xml version="1.0" encoding="UTF-8"?><!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd"><plist version="1.0"><dict>
<key>NSMicrophoneUsageDescription</key><string>Jarvis listens for his name. The sound stays on this Mac.</string>
<key>NSCameraUsageDescription</key><string>Jarvis sees your hands when you switch on hand control. The picture stays on this Mac.</string>
<key>NSScreenCaptureUsageDescription</key><string>Jarvis looks at your screen when you ask him to.</string>
<key>NSAppleEventsUsageDescription</key><string>Jarvis works in your apps when you ask him to.</string>
</dict></plist>
P
  T="$(mktemp -d)"
  npx -y @electron/packager@20.3.1 "$H/shell" Jarvis --platform=darwin --arch="$ARCH" --electron-version="$EL" --out="$T" --no-asar --icon="$APP/icon.icns" --app-bundle-id=com.acx.jarvis --extend-info="$H/shell/more.plist" </dev/null >/dev/null
  codesign --force --deep -s - "$T/Jarvis-darwin-$ARCH/Jarvis.app" 2>/dev/null
  mkdir -p "$HOME/Applications"; rm -rf "$A"; mv "$T/Jarvis-darwin-$ARCH/Jarvis.app" "$A"; rm -rf "$T"; echo "$EL-$ARCH-2" > "$H/shell/made"
fi
open "$A"
say "Done. Jarvis is in your apps. Close his window and he is fully off. He never opens by himself. Press Sign in to Claude first, then allow the microphone."
}
main
