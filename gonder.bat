@echo off
chcp 65001 >nul
setlocal EnableExtensions
rem ------------------------------------------------------------
rem  Yasya: klasörü GitHub'a gönderir (github.com/yasnaytekin/yasya)
rem  Kullanım: çift tıkla  ya da  gonder.bat "commit mesajı"
rem  main'e gelen push, GitHub Actions'ta iOS derlemesini başlatır.
rem ------------------------------------------------------------
cd /d "%~dp0"
set "REPO=https://github.com/yasnaytekin/yasya.git"

where git >nul 2>nul
if errorlevel 1 (
  echo [!] Git bulunamadı. https://git-scm.com/download/win adresinden kur, sonra tekrar çalıştır.
  pause & exit /b 1
)

rem İlk çalıştırmada depo kurulumu
if not exist ".git" (
  echo [*] Git deposu oluşturuluyor...
  git init -b main >nul
)
git remote get-url origin >nul 2>nul
if errorlevel 1 git remote add origin "%REPO%"

rem Kimlik yoksa varsayılan ver (VS Code'daki GitHub oturumu push için yeterli)
git config user.name >nul 2>nul || git config user.name "yasnaytekin"
git config user.email >nul 2>nul || git config user.email "yasnaytekin@users.noreply.github.com"

rem iOS derleme iş akışını yerine koy (Claude bu klasöre doğrudan yazamıyor)
if exist "ios\ci\ios.yml" (
  if not exist ".github\workflows" mkdir ".github\workflows"
  copy /y "ios\ci\ios.yml" ".github\workflows\ios.yml" >nul
)
if exist "android\ci\android.yml" (
  if not exist ".github\workflows" mkdir ".github\workflows"
  copy /y "android\ci\android.yml" ".github\workflows\android.yml" >nul
)

rem Commit mesajı
set "MSG=%~1"
if "%MSG%"=="" for /f "usebackq delims=" %%t in (`powershell -NoProfile -Command "Get-Date -Format 'yyyy-MM-dd HH:mm'"`) do set "MSG=Güncelleme %%t"

echo [*] Değişiklikler ekleniyor...
git add -A
git diff --cached --quiet
if errorlevel 1 (
  git commit -m "%MSG%" >nul && echo [+] Commit: %MSG%
) else (
  echo [=] Yeni değişiklik yok, sadece gönderilecek.
)

rem Uzakta commit varsa önce al (ilk seferde README gibi dosyalar olabilir)
git ls-remote --exit-code --heads origin main >nul 2>nul
if not errorlevel 1 (
  echo [*] GitHub'daki son hali alınıyor...
  git pull --no-rebase --no-edit --allow-unrelated-histories origin main
  if errorlevel 1 (
    echo [!] Birleştirmede çakışma var. VS Code'da çakışan dosyaları düzeltip bu dosyayı tekrar çalıştır.
    pause & exit /b 1
  )
)

echo [*] GitHub'a gönderiliyor...
git push -u origin main
if errorlevel 1 (
  echo [!] Gönderilemedi. VS Code'da GitHub hesabının bağlı olduğundan emin ol, sonra tekrar dene.
  pause & exit /b 1
)

echo.
echo [+] Gönderildi. Derleme durumu tarayıcıda açılıyor...
start "" "https://github.com/yasnaytekin/yasya/actions"
timeout /t 4 >nul
endlocal
