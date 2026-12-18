#!/usr/bin/env bash
# Emülatörde: uygulamayı kur, örnek sunucuya bağla, widget galerisinin ve ana ekranın ekran görüntülerini al.
set -x
PKG=com.yasin.yasya
adb wait-for-device
adb install -r Yasya.apk
adb shell appwidget grantbind --package $PKG --user 0
for p in ACCESS_FINE_LOCATION ACCESS_COARSE_LOCATION ACTIVITY_RECOGNITION POST_NOTIFICATIONS CAMERA; do adb shell pm grant $PKG android.permission.$p || true; done
TOK=$(node -e "console.log(require('./server/data/demo-tokens.json').yasin)")
mkdir -p shots
ARGS="--es base http://10.0.2.2:8080 --es token $TOK --es me yasin"
# widget galerisi: sayfa başına 3 widget, iPhone boyutlarında
for p in 0 1 2 3 4; do
  adb shell am start -S -W -n $PKG/.WidgetGalleryActivity $ARGS --ei page $p --ei per 3
  sleep 16
  adb exec-out screencap -p > shots/widgets-$((p+1)).png
done
# uygulamanın ana ekranı (aynı örnek veriyle)
adb shell am start -S -W -n $PKG/.MainActivity
sleep 18
adb exec-out screencap -p > shots/ana-ekran.png
adb shell input swipe 540 1800 540 700 400
sleep 3
adb exec-out screencap -p > shots/ana-ekran-2.png
ls -la shots
