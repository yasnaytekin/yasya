@echo off
chcp 65001 >nul
setlocal
rem ------------------------------------------------------------
rem  Yasya: TestFlight için GitHub secret'larını bir kez kurar.
rem  GitHub CLI (gh) gerekir: https://cli.github.com  (kurulumdan sonra bir kez: gh auth login)
rem ------------------------------------------------------------
cd /d "%~dp0"
set "REPO=yasnaytekin/yasya"
set "P8=%USERPROFILE%\Downloads\AuthKey_NGVSX95WAF.p8"

where gh >nul 2>nul
if errorlevel 1 (
  echo [!] GitHub CLI yok. https://cli.github.com adresinden kur, sonra "gh auth login" yap ve bunu tekrar çalıştır.
  echo     Ya da secret'ları elle gir: github.com/%REPO%/settings/secrets/actions
  pause & exit /b 1
)
gh auth status >nul 2>nul || gh auth login

if not exist "%P8%" (
  echo [!] %P8% bulunamadı. App Store Connect API anahtarının .p8 dosyasının yolunu bu dosyada düzelt.
  pause & exit /b 1
)

gh secret set APPLE_TEAM_ID --repo %REPO% --body "TLWD4H9V88"
gh secret set ASC_KEY_ID    --repo %REPO% --body "NGVSX95WAF"
gh secret set ASC_ISSUER_ID --repo %REPO% --body "5de161c0-31b2-47fc-8751-add90e0c6b6c"
gh secret set ASC_KEY_P8    --repo %REPO% < "%P8%"

echo.
echo [+] Secret'lar kuruldu. Bundan sonra gonder.bat ile her gönderim TestFlight'a da gider.
pause
endlocal
