#!/usr/bin/env bash
# Simülatörde: uygulamayı derle, örnek sunucuya bağlı aç, her sayfanın ekran görüntüsünü al.
set -x
cd "$(dirname "$0")/.."
DEV=$(xcrun simctl list devices available | grep -E "iPhone 1[5-7]( Pro)? \(" | grep -v Max | head -1 | sed -E 's/^ *(.*) \(([0-9A-F-]+)\).*/\2/')
[ -z "$DEV" ] && DEV=$(xcrun simctl list devices available | grep -m1 "iPhone" | sed -E 's/^ *(.*) \(([0-9A-F-]+)\).*/\2/')
echo "Simülatör: $DEV"
xcrun simctl boot "$DEV" || true
xcrun simctl bootstatus "$DEV" -b
set -o pipefail
xcodebuild -project Yasya.xcodeproj -scheme Yasya -configuration Debug -sdk iphonesimulator \
  -destination "id=$DEV" -derivedDataPath build CODE_SIGNING_ALLOWED=NO build | xcbeautify || exit 1
set +o pipefail
APP=$(find build/Build/Products -name "Yasya.app" -maxdepth 3 | head -1)
xcrun simctl install "$DEV" "$APP"
BID=com.yasin.yasya
xcrun simctl privacy "$DEV" grant all $BID || true
xcrun simctl status_bar "$DEV" override --time 21:05 --batteryLevel 80 || true
TOK=$(node -e "console.log(require('../server/data/demo-tokens.json').yasin)")
mkdir -p ../shots-ios
xcrun simctl launch "$DEV" $BID -demoServer http://127.0.0.1:8080 -demoToken "$TOK" -demoMe yasin
sleep 20
xcrun simctl io "$DEV" screenshot ../shots-ios/sayfa-ana.png
for page in harita yemek adim film misir ajanda foto anilar pasaport kulup gardirop; do
  xcrun simctl terminate "$DEV" $BID || true
  xcrun simctl launch "$DEV" $BID -demoServer http://127.0.0.1:8080 -demoToken "$TOK" -demoMe yasin -demoPage $page
  sleep 12
  xcrun simctl io "$DEV" screenshot ../shots-ios/sayfa-$page.png
done
ls -la ../shots-ios
