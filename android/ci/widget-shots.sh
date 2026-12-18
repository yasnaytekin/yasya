#!/usr/bin/env bash
# Emülatörde: uygulamayı kur, örnek sunucuya bağla, widget galerisinin ve ana ekranın ekran görüntülerini al.
set -x
PKG=com.yasin.yasya
adb wait-for-device
adb install -r Yasya.apk
# yavaş emülatörde çıkan "... yanıt vermiyor" pencereleri görüntüleri kapatmasın
adb shell settings put global hide_error_dialogs 1
# donan Pixel Launcher'ın "yanıt vermiyor" penceresi kareleri kapatıyordu: launcher'ı devre dışı bırak
adb shell pm disable-user --user 0 com.google.android.apps.nexuslauncher || true
adb shell am broadcast -a android.intent.action.CLOSE_SYSTEM_DIALOGS || true
adb shell settings put global anr_show_background 0 || true
adb shell appwidget grantbind --package $PKG --user 0
for p in ACCESS_FINE_LOCATION ACCESS_COARSE_LOCATION ACTIVITY_RECOGNITION POST_NOTIFICATIONS CAMERA; do adb shell pm grant $PKG android.permission.$p || true; done
TOK=$(node -e "console.log(require('./server/data/demo-tokens.json').yasin)")
mkdir -p shots
ARGS="--es base http://10.0.2.2:8080 --es token $TOK --es me yasin"
# widget galerisi: sayfa başına 3 widget, iPhone boyutlarında
for p in 0 1 2 3 4; do
  adb shell am start -S -W -n $PKG/.WidgetGalleryActivity $ARGS --ei page $p --ei per 3
  sleep 24
  adb shell am broadcast -a android.intent.action.CLOSE_SYSTEM_DIALOGS >/dev/null 2>&1; sleep 1; adb exec-out screencap -p > shots/widgets-$((p+1)).png
done
# uygulamanın sayfaları (aynı örnek veriyle): her sayfanın üstü ve kaydırılmış hali
adb shell am start -S -W -n $PKG/.MainActivity
sleep 16
for page in ana harita yemek adim film misir ajanda foto anilar pasaport kulup gardirop; do
  adb shell am start -W -a android.intent.action.VIEW -d "yasya://$page" $PKG
  sleep 7
  adb shell am broadcast -a android.intent.action.CLOSE_SYSTEM_DIALOGS >/dev/null 2>&1; sleep 1; adb exec-out screencap -p > shots/sayfa-$page.png
  adb shell input swipe 540 1700 540 500 450
  sleep 3
  adb shell am broadcast -a android.intent.action.CLOSE_SYSTEM_DIALOGS >/dev/null 2>&1; sleep 1; adb exec-out screencap -p > shots/sayfa-$page-2.png
  adb shell input keyevent KEYCODE_BACK
  sleep 1
done
ls -la shots
