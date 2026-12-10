$ErrorActionPreference = "Stop"

# === Spygram · Compilar APK RELEASE (standalone, funciona sin PC) e instalar ===

$env:ANDROID_HOME = "C:\Users\pandi\AppData\Local\Android\Sdk"
$env:ANDROID_SDK_ROOT = $env:ANDROID_HOME
$env:PATH = "$env:PATH;$env:ANDROID_HOME\platform-tools"
$env:GRADLE_USER_HOME = "D:\gradle-home"

Set-Location $PSScriptRoot

# --- JDK 17 (el de Android Studio) ---
Write-Host ">>> Buscando JDK 17..." -ForegroundColor Cyan
$candidates = @(
  "C:\Program Files\Android\Android Studio\jbr",
  "C:\Program Files\Android\Android Studio1\jbr",
  "$env:LOCALAPPDATA\Programs\Android Studio\jbr"
)
$javaHome17 = $null
foreach ($c in $candidates) { if (Test-Path "$c\bin\java.exe") { $javaHome17 = $c; break } }
if (-not $javaHome17) { throw "No encuentro el JDK 17 de Android Studio." }
$env:JAVA_HOME = $javaHome17
Write-Host "    JDK 17: $javaHome17" -ForegroundColor Green

# --- Compilar release (empaqueta el JS dentro del APK) ---
Write-Host ">>> Compilando APK release (5-10 min)..." -ForegroundColor Cyan
Set-Location "$PSScriptRoot\android"
.\gradlew.bat assembleRelease --no-daemon

# --- Instalar en el telefono conectado ---
$apk = "$PSScriptRoot\android\app\build\outputs\apk\release\app-release.apk"
if (-not (Test-Path $apk)) { throw "APK release no encontrado: $apk" }

Write-Host ">>> Instalando en el telefono..." -ForegroundColor Cyan
adb install -r $apk

Write-Host ""
Write-Host "LISTO. Spygram (version standalone) instalada." -ForegroundColor Green
Write-Host "Ya puedes desconectar el USB: la app funciona sola." -ForegroundColor Green
Write-Host "APK: $apk" -ForegroundColor Yellow
