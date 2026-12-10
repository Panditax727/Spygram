$ErrorActionPreference = "Stop"

# === Spygram · Regenerar nativo (nuevo módulo de cookies) + compilar release + instalar ===

$env:ANDROID_HOME = "C:\Users\pandi\AppData\Local\Android\Sdk"
$env:ANDROID_SDK_ROOT = $env:ANDROID_HOME
$env:PATH = "$env:PATH;$env:ANDROID_HOME\platform-tools"
$env:GRADLE_USER_HOME = "D:\gradle-home"
$env:CI = "1"

$JDK = "C:\Program Files\Android\Android Studio1\jbr"
$env:JAVA_HOME = $JDK

Set-Location $PSScriptRoot

Write-Host ">>> 1/4  Regenerando proyecto nativo (autolink del CookieManager)..." -ForegroundColor Cyan
npx expo prebuild --clean --platform android

Write-Host ">>> 2/4  Recreando local.properties y fijando JDK 17..." -ForegroundColor Cyan
"sdk.dir=C:/Users/pandi/AppData/Local/Android/Sdk" | Set-Content -Path "$PSScriptRoot\android\local.properties" -NoNewline
$gp = "$PSScriptRoot\android\gradle.properties"
$props = Get-Content $gp -Raw
$jdkEsc = $JDK.Replace('\', '\\')
if ($props -notmatch "(?m)^org\.gradle\.java\.home=") {
  $props += "`norg.gradle.java.home=$jdkEsc`n"
  Set-Content -Path $gp -Value $props -NoNewline
}

Write-Host ">>> 3/4  Compilando release (--max-workers=1, ~10 min)..." -ForegroundColor Cyan
Set-Location "$PSScriptRoot\android"
.\gradlew.bat assembleRelease --max-workers=1

$apk = "$PSScriptRoot\android\app\build\outputs\apk\release\app-release.apk"
if (-not (Test-Path $apk)) { throw "APK release no encontrado: $apk" }

Write-Host ">>> 4/4  Instalando en el telefono..." -ForegroundColor Cyan
adb install -r $apk

Write-Host ""
Write-Host "LISTO. Spygram reinstalada con el login corregido." -ForegroundColor Green
Write-Host "Abrela, toca Conectar con Instagram e inicia sesion: ahora si capturara la sesion." -ForegroundColor Green
