@echo off
chcp 65001 >nul
setlocal
rem ------------------------------------------------------------
rem  Yasya Android: APK derlemesi için GitHub secret'larını bir kez kurar.
rem  android-config klasöründeki imza anahtarını ve Firebase dosyasını yükler.
rem ------------------------------------------------------------
cd /d "%~dp0"
set "REPO=yasnaytekin/yasya"
where gh >nul 2>nul
if errorlevel 1 (
  echo [!] GitHub CLI yok. https://cli.github.com adresinden kur, "gh auth login" yap ve tekrar çalıştır.
  pause & exit /b 1
)
gh auth status >nul 2>nul || gh auth login

if not exist "android-config\yasya.jks.b64" ( echo [!] android-config\yasya.jks.b64 yok & pause & exit /b 1 )
if not exist "android-config\keystore-sifre.txt" ( echo [!] android-config\keystore-sifre.txt yok & pause & exit /b 1 )
if not exist "android-config\google-services.json" ( echo [!] android-config\google-services.json yok & pause & exit /b 1 )

gh secret set ANDROID_KEYSTORE_B64      --repo %REPO% < "android-config\yasya.jks.b64"
gh secret set ANDROID_KEYSTORE_PASSWORD --repo %REPO% < "android-config\keystore-sifre.txt"
gh secret set GOOGLE_SERVICES_JSON      --repo %REPO% < "android-config\google-services.json"

echo.
echo [+] Android secret'ları kuruldu. Şimdi gonder.bat'ı çalıştırabilirsin.
pause
